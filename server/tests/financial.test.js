import {
  toMinorUnits,
  toMajorUnits,
  formatCurrency,
  calculateLineItem,
  calculateInvoiceTotals,
  calculateDaysOverdue,
  getAgingBucket
} from '../src/utils/financial.js';

describe('Financial Utility & Minor Units Arithmetic', () => {
  test('toMinorUnits accurately converts Rupees to integer Paisa without float drift', () => {
    expect(toMinorUnits(100)).toBe(10000);
    expect(toMinorUnits(10.55)).toBe(1055);
    expect(toMinorUnits(0.1 + 0.2)).toBe(30); // Eliminates standard JS float bug
  });

  test('toMajorUnits converts minor units to 2 decimal places', () => {
    expect(toMajorUnits(10000)).toBe(100.00);
    expect(toMajorUnits(1055)).toBe(10.55);
  });

  test('formatCurrency formats into INR format', () => {
    const formatted = formatCurrency(10000000); // ₹1,00,000.00
    expect(formatted).toContain('1,00,000.00');
  });

  test('calculateLineItem computes tax, discount and line total in minor units', () => {
    const result = calculateLineItem({
      quantity: 2,
      unitPriceInPaisa: 50000, // ₹500
      discountPercent: 10,     // 10% discount
      taxPercent: 18          // 18% GST
    });

    // 2 * 500 = 1000 subtotal (100000 paisa)
    // 10% discount = 100 (10000 paisa)
    // taxable = 900 (90000 paisa)
    // 18% tax on 900 = 162 (16200 paisa)
    // total = 900 + 162 = 1062 (106200 paisa)
    expect(result.lineSubtotalInPaisa).toBe(100000);
    expect(result.discountInPaisa).toBe(10000);
    expect(result.taxInPaisa).toBe(16200);
    expect(result.lineTotalInPaisa).toBe(106200);
  });

  test('calculateInvoiceTotals aggregates line items correctly', () => {
    const totals = calculateInvoiceTotals([
      { description: 'Dev Work', quantity: 1, unitPrice: 1000, discountPercent: 0, taxPercent: 18 },
      { description: 'Hosting', quantity: 2, unitPrice: 500, discountPercent: 10, taxPercent: 18 }
    ]);

    expect(totals.lineItems.length).toBe(2);
    expect(totals.totalAmountInPaisa).toBeGreaterThan(0);
    expect(totals.outstandingBalanceInPaisa).toBe(totals.totalAmountInPaisa);
  });

  test('calculateDaysOverdue and getAgingBucket classify aging correctly', () => {
    const today = new Date('2026-10-15');
    
    // Future due date
    const futureDue = new Date('2026-10-25');
    expect(calculateDaysOverdue(futureDue, today)).toBe(0);
    expect(getAgingBucket(0, 50000)).toBe('CURRENT');

    // 15 days overdue
    const past15 = new Date('2026-09-30');
    expect(calculateDaysOverdue(past15, today)).toBe(15);
    expect(getAgingBucket(15, 50000)).toBe('1_30');

    // 45 days overdue
    const past45 = new Date('2026-08-31');
    expect(calculateDaysOverdue(past45, today)).toBe(45);
    expect(getAgingBucket(45, 50000)).toBe('31_60');

    // 95 days overdue
    const past95 = new Date('2026-07-12');
    expect(calculateDaysOverdue(past95, today)).toBe(95);
    expect(getAgingBucket(95, 50000)).toBe('OVER_90');
  });
});
