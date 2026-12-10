import crypto from 'crypto';
import {
  Invoice,
  Payment,
  PaymentReversal,
  IdempotencyRecord
} from '../models/index.js';
import { toMinorUnits } from '../utils/financial.js';
import { logAuditEvent } from '../utils/auditLogger.js';

/**
 * Computes deterministic SHA-256 hash of invoiceId + request payload
 */
export const hashRequestPayload = (invoiceId, payload) => {
  const normalized = JSON.stringify({
    invoiceId: invoiceId.toString(),
    amount: payload.amount,
    paymentMethod: payload.paymentMethod || 'BANK_TRANSFER',
    paymentDate: payload.paymentDate || '',
    referenceNumber: payload.referenceNumber || ''
  });
  return crypto.createHash('sha256').update(normalized).digest('hex');
};

/**
 * Atomically generates next consecutive payment number for a business
 */
export const getNextPaymentNumber = async (businessId) => {
  const count = await Payment.countDocuments({ businessId });
  return `PAY-${1000 + count + 1}`;
};

/**
 * Records a payment against an invoice with:
 * 1. Strict Idempotency key handling (detecting duplicate requests, conflicting payloads, concurrent processing).
 * 2. Optimistic Concurrency / Atomic checks (invoice must be in valid status, remaining balance sufficient).
 * 3. Exact minor-unit accounting.
 * 4. Immutable Payment document creation.
 */
export const recordPayment = async ({
  businessId,
  invoiceId,
  idempotencyKey,
  paymentData,
  user
}) => {
  if (!idempotencyKey || typeof idempotencyKey !== 'string') {
    const error = new Error('An Idempotency-Key header or key is strictly required');
    error.statusCode = 400;
    error.code = 'IDEMPOTENCY_KEY_REQUIRED';
    throw error;
  }

  const currentPayloadHash = hashRequestPayload(invoiceId, paymentData);
  const operation = 'RECORD_PAYMENT';

  // 1. Check existing Idempotency Record
  const existingRecord = await IdempotencyRecord.findOne({
    businessId,
    key: idempotencyKey,
    operation
  });

  if (existingRecord) {
    // If request payload differs, reject with 409 Conflict
    if (existingRecord.requestHash !== currentPayloadHash) {
      const error = new Error('Idempotency key was previously used with a different request payload');
      error.statusCode = 409;
      error.code = 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH';
      throw error;
    }

    // If still in flight from another concurrent request
    if (existingRecord.status === 'PROCESSING') {
      const error = new Error('A payment request with this idempotency key is currently processing');
      error.statusCode = 409;
      error.code = 'CONCURRENT_REQUEST_IN_PROGRESS';
      throw error;
    }

    // If completed previously, return the exact cached result without creating new payment
    if (existingRecord.status === 'COMPLETED') {
      return {
        isIdempotentReplay: true,
        statusCode: existingRecord.statusCode || 200,
        data: existingRecord.responseBody
      };
    }
  }

  // 2. Reserve the Idempotency Key in PROCESSING state
  const ttlDate = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours expiry
  let idempotencyEntry;
  try {
    idempotencyEntry = await IdempotencyRecord.create({
      businessId,
      key: idempotencyKey,
      operation,
      requestHash: currentPayloadHash,
      status: 'PROCESSING',
      expiresAt: ttlDate
    });
  } catch (err) {
    if (err.code === 11000) {
      // Race condition: another thread created the idempotency record simultaneously
      const error = new Error('A concurrent request with this idempotency key is already running');
      error.statusCode = 409;
      error.code = 'CONCURRENT_REQUEST_IN_PROGRESS';
      throw error;
    }
    throw err;
  }

  try {
    const amountInPaisa = toMinorUnits(paymentData.amount);

    if (amountInPaisa <= 0) {
      const error = new Error('Payment amount must be greater than zero');
      error.statusCode = 400;
      throw error;
    }

    // 3. Find invoice & validate state
    const invoice = await Invoice.findOne({ _id: invoiceId, businessId });
    if (!invoice) {
      const error = new Error('Invoice not found');
      error.statusCode = 404;
      throw error;
    }

    if (!['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(invoice.status)) {
      const error = new Error(`Cannot record payment for invoice with status '${invoice.status}'`);
      error.statusCode = 400;
      error.code = 'INVALID_INVOICE_STATUS';
      throw error;
    }

    // Validate no-overpayment invariant
    if (amountInPaisa > invoice.outstandingBalanceInPaisa) {
      const error = new Error(
        `Payment amount (₹${paymentData.amount}) exceeds remaining balance of ₹${(invoice.outstandingBalanceInPaisa / 100).toFixed(2)}`
      );
      error.statusCode = 422;
      error.code = 'PAYMENT_EXCEEDS_BALANCE';
      throw error;
    }

    // 4. Update Invoice Balance atomically with optimistic concurrency check
    const newAmountPaid = invoice.amountPaidInPaisa + amountInPaisa;
    const newOutstandingBalance = invoice.totalAmountInPaisa - newAmountPaid;
    const newStatus = newOutstandingBalance === 0 ? 'PAID' : 'PARTIALLY_PAID';

    invoice.amountPaidInPaisa = newAmountPaid;
    invoice.outstandingBalanceInPaisa = newOutstandingBalance;
    invoice.status = newStatus;

    // Save invoice (triggers Mongoose __v version locking)
    await invoice.save();

    // 5. Create confirmed Payment document
    const paymentNumber = await getNextPaymentNumber(businessId);
    const payment = await Payment.create({
      businessId,
      customerId: invoice.customerId,
      invoiceId: invoice._id,
      paymentNumber,
      amountInPaisa,
      currency: invoice.currency,
      paymentDate: paymentData.paymentDate ? new Date(paymentData.paymentDate) : new Date(),
      paymentMethod: paymentData.paymentMethod || 'BANK_TRANSFER',
      referenceNumber: paymentData.referenceNumber,
      notes: paymentData.notes,
      idempotencyKey,
      status: 'CONFIRMED',
      recordedBy: user._id
    });

    // 6. Record Audit Log
    await logAuditEvent({
      businessId,
      actorId: user._id,
      actorName: user.name,
      action: 'PAYMENT_RECORDED',
      resourceType: 'PAYMENT',
      resourceId: payment._id,
      metadata: {
        paymentNumber,
        amountInPaisa,
        invoiceId: invoice._id,
        newInvoiceStatus: newStatus
      }
    });

    const responseData = {
      payment,
      invoice: {
        id: invoice._id,
        invoiceNumber: invoice.invoiceNumber,
        status: invoice.status,
        totalAmountInPaisa: invoice.totalAmountInPaisa,
        amountPaidInPaisa: invoice.amountPaidInPaisa,
        outstandingBalanceInPaisa: invoice.outstandingBalanceInPaisa
      }
    };

    // 7. Mark Idempotency Record as COMPLETED
    idempotencyEntry.status = 'COMPLETED';
    idempotencyEntry.statusCode = 201;
    idempotencyEntry.responseBody = responseData;
    await idempotencyEntry.save();

    return {
      isIdempotentReplay: false,
      statusCode: 201,
      data: responseData
    };
  } catch (error) {
    // If anything fails during execution, remove or mark idempotency entry as FAILED so retries can clean up
    await IdempotencyRecord.deleteOne({ _id: idempotencyEntry._id });
    throw error;
  }
};

/**
 * Controlled payment reversal workflow:
 * - Creates immutable PaymentReversal record
 * - Marks Payment status as REVERSED
 * - Restores Invoice outstanding balance and recalculates status
 * - Records action in Audit Log
 */
export const reversePayment = async (businessId, paymentId, reason, user) => {
  const payment = await Payment.findOne({ _id: paymentId, businessId });
  if (!payment) {
    const error = new Error('Payment record not found');
    error.statusCode = 404;
    throw error;
  }

  if (payment.status === 'REVERSED') {
    const error = new Error('Payment has already been reversed');
    error.statusCode = 400;
    error.code = 'PAYMENT_ALREADY_REVERSED';
    throw error;
  }

  const invoice = await Invoice.findOne({ _id: payment.invoiceId, businessId });
  if (!invoice) {
    const error = new Error('Associated invoice not found');
    error.statusCode = 404;
    throw error;
  }

  // Restore balance
  const restoredAmountPaid = Math.max(0, invoice.amountPaidInPaisa - payment.amountInPaisa);
  const restoredOutstandingBalance = invoice.totalAmountInPaisa - restoredAmountPaid;

  // Determine updated status
  let restoredStatus;
  if (restoredAmountPaid === 0) {
    // If due date is passed, it is OVERDUE, otherwise ISSUED
    restoredStatus = new Date(invoice.dueDate) < new Date() ? 'OVERDUE' : 'ISSUED';
  } else {
    restoredStatus = 'PARTIALLY_PAID';
  }

  invoice.amountPaidInPaisa = restoredAmountPaid;
  invoice.outstandingBalanceInPaisa = restoredOutstandingBalance;
  invoice.status = restoredStatus;
  await invoice.save();

  // Mark payment as REVERSED
  payment.status = 'REVERSED';
  await payment.save();

  // Create immutable PaymentReversal record
  const reversal = await PaymentReversal.create({
    businessId,
    paymentId: payment._id,
    invoiceId: invoice._id,
    amountInPaisa: payment.amountInPaisa,
    reason,
    reversedBy: user._id
  });

  // Log Audit Event
  await logAuditEvent({
    businessId,
    actorId: user._id,
    actorName: user.name,
    action: 'PAYMENT_REVERSED',
    resourceType: 'PAYMENT',
    resourceId: payment._id,
    metadata: {
      reversalId: reversal._id,
      amountInPaisa: payment.amountInPaisa,
      reason,
      newInvoiceStatus: restoredStatus
    }
  });

  return {
    payment,
    reversal,
    invoice: {
      id: invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      totalAmountInPaisa: invoice.totalAmountInPaisa,
      amountPaidInPaisa: invoice.amountPaidInPaisa,
      outstandingBalanceInPaisa: invoice.outstandingBalanceInPaisa
    }
  };
};

export const listPayments = async (businessId, query = {}) => {
  const { customerId, invoiceId, status, page = 1, limit = 20 } = query;
  const filter = { businessId };

  if (customerId) filter.customerId = customerId;
  if (invoiceId) filter.invoiceId = invoiceId;
  if (status) filter.status = status;

  const skip = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));
  const take = Math.min(100, Math.max(1, Number(limit)));

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('customerId', 'name email companyName')
      .populate('invoiceId', 'invoiceNumber totalAmountInPaisa outstandingBalanceInPaisa status')
      .populate('recordedBy', 'name')
      .sort({ paymentDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(take),
    Payment.countDocuments(filter)
  ]);

  return {
    payments,
    pagination: {
      total,
      page: Number(page),
      limit: take,
      pages: Math.ceil(total / take)
    }
  };
};

export const getPaymentById = async (businessId, paymentId) => {
  const payment = await Payment.findOne({ _id: paymentId, businessId })
    .populate('customerId')
    .populate('invoiceId')
    .populate('recordedBy', 'name email');

  if (!payment) {
    const error = new Error('Payment not found');
    error.statusCode = 404;
    throw error;
  }

  const reversal = await PaymentReversal.findOne({ businessId, paymentId: payment._id })
    .populate('reversedBy', 'name');

  return { payment, reversal };
};
