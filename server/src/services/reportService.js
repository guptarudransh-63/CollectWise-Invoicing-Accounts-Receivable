import { Invoice, Payment, Customer } from '../models/index.js';
import { calculateDaysOverdue } from '../utils/financial.js';

export const getOverviewMetrics = async (businessId, query = {}) => {
  const { startDate, endDate } = query;
  const matchFilter = {
    businessId,
    status: { $ne: 'VOID' }
  };

  if (startDate || endDate) {
    matchFilter.issueDate = {};
    if (startDate) matchFilter.issueDate.$gte = new Date(startDate);
    if (endDate) matchFilter.issueDate.$lte = new Date(endDate);
  }

  const now = new Date();

  // Invoice KPIs aggregation
  const invoiceAgg = await Invoice.aggregate([
    { $match: matchFilter },
    {
      $group: {
        _id: null,
        totalInvoicedInPaisa: {
          $sum: { $cond: [{ $eq: ['$status', 'DRAFT'] }, 0, '$totalAmountInPaisa'] }
        },
        totalOutstandingReceivablesInPaisa: {
          $sum: { $cond: [{ $eq: ['$status', 'DRAFT'] }, 0, '$outstandingBalanceInPaisa'] }
        },
        overdueReceivablesInPaisa: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $in: ['$status', ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE']] },
                  { $lt: ['$dueDate', now] },
                  { $gt: ['$outstandingBalanceInPaisa', 0] }
                ]
              },
              '$outstandingBalanceInPaisa',
              0
            ]
          }
        },
        totalInvoicesIssued: {
          $sum: { $cond: [{ $eq: ['$status', 'DRAFT'] }, 0, 1] }
        },
        paidInvoicesCount: {
          $sum: { $cond: [{ $eq: ['$status', 'PAID'] }, 1, 0] }
        },
        partiallyPaidInvoicesCount: {
          $sum: { $cond: [{ $eq: ['$status', 'PARTIALLY_PAID'] }, 1, 0] }
        },
        overdueInvoicesCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $in: ['$status', ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE']] },
                  { $lt: ['$dueDate', now] },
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

  // Payment KPIs aggregation
  const paymentMatch = { businessId, status: 'CONFIRMED' };
  if (startDate || endDate) {
    paymentMatch.paymentDate = {};
    if (startDate) paymentMatch.paymentDate.$gte = new Date(startDate);
    if (endDate) paymentMatch.paymentDate.$lte = new Date(endDate);
  }

  const paymentAgg = await Payment.aggregate([
    { $match: paymentMatch },
    {
      $group: {
        _id: null,
        totalCollectedInPaisa: { $sum: '$amountInPaisa' },
        totalPaymentTransactions: { $sum: 1 }
      }
    }
  ]);

  const invStats = invoiceAgg[0] || {
    totalInvoicedInPaisa: 0,
    totalOutstandingReceivablesInPaisa: 0,
    overdueReceivablesInPaisa: 0,
    totalInvoicesIssued: 0,
    paidInvoicesCount: 0,
    partiallyPaidInvoicesCount: 0,
    overdueInvoicesCount: 0
  };

  const payStats = paymentAgg[0] || {
    totalCollectedInPaisa: 0,
    totalPaymentTransactions: 0
  };

  // Top 5 customers by outstanding balance
  const topDebtors = await Invoice.aggregate([
    {
      $match: {
        businessId,
        status: { $in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
        outstandingBalanceInPaisa: { $gt: 0 }
      }
    },
    {
      $group: {
        _id: '$customerId',
        outstandingInPaisa: { $sum: '$outstandingBalanceInPaisa' },
        invoiceCount: { $sum: 1 }
      }
    },
    { $sort: { outstandingInPaisa: -1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: 'customers',
        localField: '_id',
        foreignField: '_id',
        as: 'customer'
      }
    },
    { $unwind: '$customer' },
    {
      $project: {
        customerId: '$_id',
        name: '$customer.name',
        companyName: '$customer.companyName',
        email: '$customer.email',
        outstandingInPaisa: 1,
        invoiceCount: 1
      }
    }
  ]);

  return {
    ...invStats,
    ...payStats,
    topDebtors
  };
};

/**
 * Categorizes all issued, unpaid receivables into non-overlapping aging buckets:
 * - Current (Not yet due)
 * - 1-30 days overdue
 * - 31-60 days overdue
 * - 61-90 days overdue
 * - >90 days overdue
 */
export const getAgingReport = async (businessId, query = {}) => {
  const { customerId } = query;
  const matchFilter = {
    businessId,
    status: { $in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
    outstandingBalanceInPaisa: { $gt: 0 }
  };

  if (customerId) matchFilter.customerId = customerId;

  const invoices = await Invoice.find(matchFilter)
    .populate('customerId', 'name companyName email')
    .sort({ dueDate: 1 });

  const buckets = {
    current: { label: 'Current (Not Due)', count: 0, balanceInPaisa: 0, percentage: 0 },
    days1_30: { label: '1 - 30 Days', count: 0, balanceInPaisa: 0, percentage: 0 },
    days31_60: { label: '31 - 60 Days', count: 0, balanceInPaisa: 0, percentage: 0 },
    days61_90: { label: '61 - 90 Days', count: 0, balanceInPaisa: 0, percentage: 0 },
    over90: { label: '> 90 Days', count: 0, balanceInPaisa: 0, percentage: 0 }
  };

  let totalOutstandingInPaisa = 0;
  const categorizedInvoices = [];

  const now = new Date();

  for (const inv of invoices) {
    const daysOverdue = calculateDaysOverdue(inv.dueDate, now);
    totalOutstandingInPaisa += inv.outstandingBalanceInPaisa;

    let bucketKey = 'current';
    if (daysOverdue > 90) bucketKey = 'over90';
    else if (daysOverdue > 60) bucketKey = 'days61_90';
    else if (daysOverdue > 30) bucketKey = 'days31_60';
    else if (daysOverdue > 0) bucketKey = 'days1_30';

    buckets[bucketKey].count += 1;
    buckets[bucketKey].balanceInPaisa += inv.outstandingBalanceInPaisa;

    categorizedInvoices.push({
      id: inv._id,
      invoiceNumber: inv.invoiceNumber,
      customer: inv.customerId,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      totalAmountInPaisa: inv.totalAmountInPaisa,
      outstandingBalanceInPaisa: inv.outstandingBalanceInPaisa,
      daysOverdue,
      agingBucket: bucketKey
    });
  }

  // Calculate percentages
  if (totalOutstandingInPaisa > 0) {
    for (const key of Object.keys(buckets)) {
      buckets[key].percentage = Number(
        ((buckets[key].balanceInPaisa / totalOutstandingInPaisa) * 100).toFixed(1)
      );
    }
  }

  return {
    totalOutstandingInPaisa,
    buckets,
    invoices: categorizedInvoices
  };
};

/**
 * Monthly collections and billings timeline (last 6 months)
 */
export const getCollectionsTrend = async (businessId) => {
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);

  // Invoiced monthly totals
  const invoiceMonthly = await Invoice.aggregate([
    {
      $match: {
        businessId,
        status: { $ne: 'VOID', $ne: 'DRAFT' },
        issueDate: { $gte: sixMonthsAgo }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$issueDate' },
          month: { $month: '$issueDate' }
        },
        invoicedInPaisa: { $sum: '$totalAmountInPaisa' }
      }
    }
  ]);

  // Collected monthly totals
  const paymentMonthly = await Payment.aggregate([
    {
      $match: {
        businessId,
        status: 'CONFIRMED',
        paymentDate: { $gte: sixMonthsAgo }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$paymentDate' },
          month: { $month: '$paymentDate' }
        },
        collectedInPaisa: { $sum: '$amountInPaisa' }
      }
    }
  ]);

  // Combine into timeline
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const monthLabel = d.toLocaleString('default', { month: 'short' });

    const inv = invoiceMonthly.find(m => m._id.year === year && m._id.month === month);
    const pay = paymentMonthly.find(m => m._id.year === year && m._id.month === month);

    months.push({
      year,
      month,
      label: `${monthLabel} ${year}`,
      invoicedInPaisa: inv ? inv.invoicedInPaisa : 0,
      collectedInPaisa: pay ? pay.collectedInPaisa : 0
    });
  }

  return months;
};

/**
 * Generates CSV string for invoice export
 */
export const exportInvoicesCSV = async (businessId) => {
  const invoices = await Invoice.find({ businessId, status: { $ne: 'VOID' } })
    .populate('customerId', 'name email companyName')
    .sort({ createdAt: -1 });

  const headers = [
    'Invoice Number',
    'Customer Name',
    'Company',
    'Email',
    'Status',
    'Issue Date',
    'Due Date',
    'Total Amount (INR)',
    'Amount Paid (INR)',
    'Outstanding Balance (INR)'
  ];

  const rows = invoices.map(inv => [
    `"${inv.invoiceNumber || 'DRAFT'}"`,
    `"${inv.customerId?.name || ''}"`,
    `"${inv.customerId?.companyName || ''}"`,
    `"${inv.customerId?.email || ''}"`,
    `"${inv.status}"`,
    `"${inv.issueDate?.toISOString().split('T')[0]}"`,
    `"${inv.dueDate?.toISOString().split('T')[0]}"`,
    (inv.totalAmountInPaisa / 100).toFixed(2),
    (inv.amountPaidInPaisa / 100).toFixed(2),
    (inv.outstandingBalanceInPaisa / 100).toFixed(2)
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
};
