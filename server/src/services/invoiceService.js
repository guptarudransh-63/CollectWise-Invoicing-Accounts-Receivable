import { Business, Invoice, Customer, Payment } from '../models/index.js';
import { calculateInvoiceTotals } from '../utils/financial.js';
import { logAuditEvent } from '../utils/auditLogger.js';

/**
 * Atomically generates the next consecutive invoice number for a business
 */
export const getNextInvoiceNumber = async (businessId) => {
  const business = await Business.findByIdAndUpdate(
    businessId,
    { $inc: { nextInvoiceNumber: 1 } },
    { new: true, upsert: false }
  );

  if (!business) {
    throw new Error('Business not found for sequence generation');
  }

  const prefix = business.invoicePrefix || 'INV-';
  const seq = business.nextInvoiceNumber - 1; // Current allocated sequence
  return `${prefix}${seq}`;
};

export const createInvoice = async (businessId, invoiceData, user) => {
  const { customerId, dueDate, issueDate, lineItems, paymentTerms, notes } = invoiceData;

  // Verify customer exists in business
  const customer = await Customer.findOne({ _id: customerId, businessId, isActive: true });
  if (!customer) {
    const error = new Error('Customer not found or is inactive');
    error.statusCode = 400;
    error.code = 'INVALID_CUSTOMER';
    throw error;
  }

  // Calculate totals strictly in integer minor units
  const calculation = calculateInvoiceTotals(lineItems);

  const invoice = await Invoice.create({
    businessId,
    customerId,
    status: 'DRAFT',
    issueDate: issueDate ? new Date(issueDate) : new Date(),
    dueDate: new Date(dueDate),
    paymentTerms: paymentTerms || 'Due upon receipt',
    notes,
    lineItems: calculation.lineItems,
    subtotalInPaisa: calculation.subtotalInPaisa,
    discountTotalInPaisa: calculation.discountTotalInPaisa,
    taxTotalInPaisa: calculation.taxTotalInPaisa,
    totalAmountInPaisa: calculation.totalAmountInPaisa,
    amountPaidInPaisa: 0,
    outstandingBalanceInPaisa: calculation.totalAmountInPaisa,
    createdBy: user._id
  });

  await logAuditEvent({
    businessId,
    actorId: user._id,
    actorName: user.name,
    action: 'INVOICE_CREATED',
    resourceType: 'INVOICE',
    resourceId: invoice._id,
    metadata: { totalAmountInPaisa: invoice.totalAmountInPaisa }
  });

  return invoice;
};

export const updateInvoiceDraft = async (businessId, invoiceId, updateData, user) => {
  const invoice = await Invoice.findOne({ _id: invoiceId, businessId });
  if (!invoice) {
    const error = new Error('Invoice not found');
    error.statusCode = 404;
    throw error;
  }

  if (invoice.status !== 'DRAFT') {
    const error = new Error('Only draft invoices can be edited');
    error.statusCode = 400;
    error.code = 'INVOICE_NOT_EDITABLE';
    throw error;
  }

  if (updateData.customerId) {
    const customer = await Customer.findOne({ _id: updateData.customerId, businessId, isActive: true });
    if (!customer) {
      const error = new Error('Selected customer is invalid or inactive');
      error.statusCode = 400;
      throw error;
    }
    invoice.customerId = updateData.customerId;
  }

  if (updateData.dueDate) invoice.dueDate = new Date(updateData.dueDate);
  if (updateData.issueDate) invoice.issueDate = new Date(updateData.issueDate);
  if (updateData.paymentTerms !== undefined) invoice.paymentTerms = updateData.paymentTerms;
  if (updateData.notes !== undefined) invoice.notes = updateData.notes;

  if (updateData.lineItems && updateData.lineItems.length > 0) {
    const calculation = calculateInvoiceTotals(updateData.lineItems);
    invoice.lineItems = calculation.lineItems;
    invoice.subtotalInPaisa = calculation.subtotalInPaisa;
    invoice.discountTotalInPaisa = calculation.discountTotalInPaisa;
    invoice.taxTotalInPaisa = calculation.taxTotalInPaisa;
    invoice.totalAmountInPaisa = calculation.totalAmountInPaisa;
    invoice.outstandingBalanceInPaisa = calculation.totalAmountInPaisa;
  }

  await invoice.save();

  await logAuditEvent({
    businessId,
    actorId: user._id,
    actorName: user.name,
    action: 'INVOICE_UPDATED',
    resourceType: 'INVOICE',
    resourceId: invoice._id,
    metadata: { totalAmountInPaisa: invoice.totalAmountInPaisa }
  });

  return invoice;
};

export const issueInvoice = async (businessId, invoiceId, user) => {
  const invoice = await Invoice.findOne({ _id: invoiceId, businessId });
  if (!invoice) {
    const error = new Error('Invoice not found');
    error.statusCode = 404;
    throw error;
  }

  if (invoice.status !== 'DRAFT') {
    const error = new Error(`Cannot issue invoice in status: ${invoice.status}`);
    error.statusCode = 400;
    error.code = 'INVALID_INVOICE_STATUS';
    throw error;
  }

  const invoiceNumber = await getNextInvoiceNumber(businessId);

  invoice.invoiceNumber = invoiceNumber;
  invoice.status = 'ISSUED';
  invoice.issuedAt = new Date();

  await invoice.save();

  await logAuditEvent({
    businessId,
    actorId: user._id,
    actorName: user.name,
    action: 'INVOICE_ISSUED',
    resourceType: 'INVOICE',
    resourceId: invoice._id,
    metadata: { invoiceNumber, totalAmountInPaisa: invoice.totalAmountInPaisa }
  });

  return invoice;
};

export const voidInvoice = async (businessId, invoiceId, reason, user) => {
  const invoice = await Invoice.findOne({ _id: invoiceId, businessId });
  if (!invoice) {
    const error = new Error('Invoice not found');
    error.statusCode = 404;
    throw error;
  }

  if (invoice.status === 'PAID') {
    const error = new Error('Paid invoices cannot be voided.');
    error.statusCode = 400;
    error.code = 'CANNOT_VOID_PAID_INVOICE';
    throw error;
  }

  if (invoice.status === 'VOID') {
    const error = new Error('Invoice is already voided');
    error.statusCode = 400;
    throw error;
  }

  // Check if any active confirmed payments exist on this invoice
  const confirmedPayments = await Payment.countDocuments({
    businessId,
    invoiceId,
    status: 'CONFIRMED'
  });

  if (confirmedPayments > 0) {
    const error = new Error('Cannot void invoice with confirmed payments. Reverse existing payments first.');
    error.statusCode = 400;
    error.code = 'INVOICE_HAS_CONFIRMED_PAYMENTS';
    throw error;
  }

  invoice.status = 'VOID';
  invoice.voidedAt = new Date();
  invoice.voidReason = reason || 'Cancelled by administrator';

  await invoice.save();

  await logAuditEvent({
    businessId,
    actorId: user._id,
    actorName: user.name,
    action: 'INVOICE_VOIDED',
    resourceType: 'INVOICE',
    resourceId: invoice._id,
    metadata: { reason }
  });

  return invoice;
};

export const listInvoices = async (businessId, query = {}) => {
  const { customerId, status, search, startDate, endDate, page = 1, limit = 20 } = query;
  const filter = { businessId };

  if (customerId) filter.customerId = customerId;
  if (status) filter.status = status;

  if (startDate || endDate) {
    filter.issueDate = {};
    if (startDate) filter.issueDate.$gte = new Date(startDate);
    if (endDate) filter.issueDate.$lte = new Date(endDate);
  }

  if (search) {
    filter.$or = [
      { invoiceNumber: { $regex: search, $options: 'i' } },
      { notes: { $regex: search, $options: 'i' } }
    ];
  }

  const skip = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));
  const take = Math.min(100, Math.max(1, Number(limit)));

  const [invoices, total] = await Promise.all([
    Invoice.find(filter)
      .populate('customerId', 'name companyName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(take),
    Invoice.countDocuments(filter)
  ]);

  return {
    invoices,
    pagination: {
      total,
      page: Number(page),
      limit: take,
      pages: Math.ceil(total / take)
    }
  };
};

export const getInvoiceById = async (businessId, invoiceId) => {
  const invoice = await Invoice.findOne({ _id: invoiceId, businessId })
    .populate('customerId')
    .populate('createdBy', 'name email');

  if (!invoice) {
    const error = new Error('Invoice not found');
    error.statusCode = 404;
    throw error;
  }

  return invoice;
};
