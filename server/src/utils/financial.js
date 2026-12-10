/**
 * Financial Calculation Utilities
 * 
 * Strict minor integer unit math (Paisa for INR)
 * Guaranteed no floating point IEEE-754 errors (e.g. 0.1 + 0.2 === 0.30000000000000004)
 */

/**
 * Converts a major currency unit (e.g. Rupees 1500.50) to integer minor currency unit (Paisa: 150050).
 * Rounds to nearest integer minor unit to avoid float bleed.
 */
export const toMinorUnits = (amountInMajor) => {
  if (amountInMajor === null || amountInMajor === undefined) return 0;
  const num = Number(amountInMajor);
  if (isNaN(num)) throw new Error('Invalid financial amount');
  return Math.round(num * 100);
};

/**
 * Converts minor integer units (Paisa) to major currency unit (Rupees) for display/serialization.
 */
export const toMajorUnits = (amountInMinor) => {
  if (amountInMinor === null || amountInMinor === undefined) return 0;
  return Number((Number(amountInMinor) / 100).toFixed(2));
};

/**
 * Formats minor currency units into human-readable INR format.
 * e.g. 150050 -> "₹1,500.50"
 */
export const formatCurrency = (amountInMinor, currency = 'INR') => {
  const major = toMajorUnits(amountInMinor);
  if (currency === 'INR') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(major);
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2
  }).format(major);
};

/**
 * Calculates line item totals:
 * lineSubtotal = quantity * unitPriceInPaisa
 * discountAmount = round(lineSubtotal * (discountPercent / 100))
 * taxableAmount = lineSubtotal - discountAmount
 * taxAmount = round(taxableAmount * (taxPercent / 100))
 * lineTotal = taxableAmount + taxAmount
 */
export const calculateLineItem = ({
  quantity = 1,
  unitPriceInPaisa = 0,
  discountPercent = 0,
  taxPercent = 0
}) => {
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));
  const unitPrice = Math.max(0, Math.floor(Number(unitPriceInPaisa) || 0));
  const discountPct = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const taxPct = Math.max(0, Number(taxPercent) || 0);

  const lineSubtotalInPaisa = qty * unitPrice;
  const discountInPaisa = Math.round(lineSubtotalInPaisa * (discountPct / 100));
  const taxableInPaisa = lineSubtotalInPaisa - discountInPaisa;
  const taxInPaisa = Math.round(taxableInPaisa * (taxPct / 100));
  const lineTotalInPaisa = taxableInPaisa + taxInPaisa;

  return {
    quantity: qty,
    unitPriceInPaisa: unitPrice,
    discountPercent: discountPct,
    taxPercent: taxPct,
    lineSubtotalInPaisa,
    discountInPaisa,
    taxInPaisa,
    lineTotalInPaisa
  };
};

/**
 * Computes full invoice totals from an array of raw line items.
 */
export const calculateInvoiceTotals = (lineItems = []) => {
  let subtotalInPaisa = 0;
  let taxTotalInPaisa = 0;
  let discountTotalInPaisa = 0;
  let totalAmountInPaisa = 0;

  const processedLineItems = lineItems.map(item => {
    const calculated = calculateLineItem({
      quantity: item.quantity,
      unitPriceInPaisa: item.unitPriceInPaisa !== undefined 
        ? item.unitPriceInPaisa 
        : toMinorUnits(item.unitPrice),
      discountPercent: item.discountPercent,
      taxPercent: item.taxPercent
    });

    subtotalInPaisa += calculated.lineSubtotalInPaisa;
    discountTotalInPaisa += calculated.discountInPaisa;
    taxTotalInPaisa += calculated.taxInPaisa;
    totalAmountInPaisa += calculated.lineTotalInPaisa;

    return {
      description: item.description?.trim() || 'Item',
      ...calculated
    };
  });

  return {
    lineItems: processedLineItems,
    subtotalInPaisa,
    discountTotalInPaisa,
    taxTotalInPaisa,
    totalAmountInPaisa,
    outstandingBalanceInPaisa: totalAmountInPaisa
  };
};

/**
 * Calculates days overdue relative to a reference date (defaults to current time).
 * Returns 0 if due date is today or in the future.
 */
export const calculateDaysOverdue = (dueDate, referenceDate = new Date()) => {
  const due = new Date(dueDate);
  const ref = new Date(referenceDate);
  // Strip hours/mins for date-only comparison
  due.setHours(0, 0, 0, 0);
  ref.setHours(0, 0, 0, 0);

  const diffMs = ref.getTime() - due.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
};

/**
 * Categorizes an invoice into an aging bucket based on days overdue and outstanding balance.
 */
export const getAgingBucket = (daysOverdue, outstandingBalanceInPaisa) => {
  if (outstandingBalanceInPaisa <= 0) return 'PAID';
  if (daysOverdue <= 0) return 'CURRENT'; // Not yet due
  if (daysOverdue <= 30) return '1_30';
  if (daysOverdue <= 60) return '31_60';
  if (daysOverdue <= 90) return '61_90';
  return 'OVER_90';
};
