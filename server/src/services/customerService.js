import { Customer, Invoice, Payment } from '../models/index.js';
import { logAuditEvent } from '../utils/auditLogger.js';

export const createCustomer = async (businessId, customerData, user) => {
  const customer = await Customer.create({
    ...customerData,
    businessId
  });

  await logAuditEvent({
    businessId,
    actorId: user._id,
    actorName: user.name,
    action: 'CUSTOMER_CREATED',
    resourceType: 'CUSTOMER',
    resourceId: customer._id,
    metadata: { name: customer.name, email: customer.email }
  });

  return customer;
};

export const listCustomers = async (businessId, query = {}) => {
  const { search, isActive, page = 1, limit = 20 } = query;
  const filter = { businessId };

  if (isActive !== undefined) {
    filter.isActive = isActive === 'true' || isActive === true;
  }

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { companyName: { $regex: search, $options: 'i' } }
    ];
  }

  const skip = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));
  const take = Math.min(100, Math.max(1, Number(limit)));

  const [customers, total] = await Promise.all([
    Customer.find(filter).sort({ name: 1 }).skip(skip).limit(take),
    Customer.countDocuments(filter)
  ]);

  return {
    customers,
    pagination: {
      total,
      page: Number(page),
      limit: take,
      pages: Math.ceil(total / take)
    }
  };
};

export const getCustomerById = async (businessId, customerId) => {
  const customer = await Customer.findOne({ _id: customerId, businessId });
  if (!customer) {
    const error = new Error('Customer not found');
    error.statusCode = 404;
    error.code = 'CUSTOMER_NOT_FOUND';
    throw error;
  }
  return customer;
};

export const updateCustomer = async (businessId, customerId, updateData, user) => {
  const customer = await Customer.findOneAndUpdate(
    { _id: customerId, businessId },
    { $set: updateData },
    { new: true, runValidators: true }
  );

  if (!customer) {
    const error = new Error('Customer not found');
    error.statusCode = 404;
    error.code = 'CUSTOMER_NOT_FOUND';
    throw error;
  }

  await logAuditEvent({
    businessId,
    actorId: user._id,
    actorName: user.name,
    action: 'CUSTOMER_UPDATED',
    resourceType: 'CUSTOMER',
    resourceId: customer._id,
    metadata: { updatedFields: Object.keys(updateData) }
  });

  return customer;
};

export const deactivateCustomer = async (businessId, customerId, user) => {
  // Check if active invoices with balance exist
  const activeInvoicesWithBalance = await Invoice.countDocuments({
    businessId,
    customerId,
    status: { $in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
    outstandingBalanceInPaisa: { $gt: 0 }
  });

  const customer = await Customer.findOneAndUpdate(
    { _id: customerId, businessId },
    { $set: { isActive: false } },
    { new: true }
  );

  if (!customer) {
    const error = new Error('Customer not found');
    error.statusCode = 404;
    error.code = 'CUSTOMER_NOT_FOUND';
    throw error;
  }

  await logAuditEvent({
    businessId,
    actorId: user._id,
    actorName: user.name,
    action: 'CUSTOMER_DEACTIVATED',
    resourceType: 'CUSTOMER',
    resourceId: customer._id,
    metadata: { hasOpenBalance: activeInvoicesWithBalance > 0 }
  });

  return {
    customer,
    warning: activeInvoicesWithBalance > 0 
      ? `Customer has ${activeInvoicesWithBalance} invoice(s) with an outstanding balance.`
      : null
  };
};

/**
 * Calculates authoritative financial summary for a customer directly from invoices and payments
 */
export const getCustomerSummary = async (businessId, customerId) => {
  const customer = await Customer.findOne({ _id: customerId, businessId });
  if (!customer) {
    const error = new Error('Customer not found');
    error.statusCode = 404;
    error.code = 'CUSTOMER_NOT_FOUND';
    throw error;
  }

  // Aggregate invoice metrics
  const invoiceAggregation = await Invoice.aggregate([
    {
      $match: {
        businessId,
        customerId: customer._id,
        status: { $ne: 'VOID' }
      }
    },
    {
      $group: {
        _id: null,
        totalInvoicedInPaisa: {
          $sum: {
            $cond: [{ $eq: ['$status', 'DRAFT'] }, 0, '$totalAmountInPaisa']
          }
        },
        outstandingBalanceInPaisa: {
          $sum: {
            $cond: [{ $eq: ['$status', 'DRAFT'] }, 0, '$outstandingBalanceInPaisa']
          }
        },
        totalInvoices: { $sum: 1 },
        overdueCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $in: ['$status', ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE']] },
                  { $lt: ['$dueDate', new Date()] },
                  { $gt: ['$outstandingBalanceInPaisa', 0] }
                ]
              },
              1,
              0
            ]
          }
        }
      }
    }
  ]);

  // Aggregate confirmed payments
  const paymentAggregation = await Payment.aggregate([
    {
      $match: {
        businessId,
        customerId: customer._id,
        status: 'CONFIRMED'
      }
    },
    {
      $group: {
        _id: null,
        totalPaidInPaisa: { $sum: '$amountInPaisa' },
        totalPayments: { $sum: 1 }
      }
    }
  ]);

  const invoiceStats = invoiceAggregation[0] || {
    totalInvoicedInPaisa: 0,
    outstandingBalanceInPaisa: 0,
    totalInvoices: 0,
    overdueCount: 0
  };

  const paymentStats = paymentAggregation[0] || {
    totalPaidInPaisa: 0,
    totalPayments: 0
  };

  return {
    customer,
    totalInvoicedInPaisa: invoiceStats.totalInvoicedInPaisa,
    totalPaidInPaisa: paymentStats.totalPaidInPaisa,
    outstandingBalanceInPaisa: invoiceStats.outstandingBalanceInPaisa,
    totalInvoices: invoiceStats.totalInvoices,
    overdueInvoiceCount: invoiceStats.overdueCount,
    totalPayments: paymentStats.totalPayments
  };
};
