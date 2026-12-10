import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { Business, User, Customer, Invoice, Payment } from '../src/models/index.js';

describe('Payment & Idempotency Integration Tests', () => {
  let ownerToken;
  let testBusiness;
  let testCustomer;
  let testInvoice;

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/collectwise_dev');

    // Login as seeded owner
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'owner@collectwise.local', password: 'Admin@123' });

    ownerToken = loginRes.body.data.token;
    testBusiness = await Business.findOne({ name: 'Apex Digital Solutions Pvt Ltd' });
    testCustomer = await Customer.findOne({ businessId: testBusiness._id });

    // Create a fresh test invoice for payment tests
    const invoiceRes = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        customerId: testCustomer._id.toString(),
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        lineItems: [
          { description: 'Testing Payment Flows', quantity: 1, unitPrice: 10000, taxPercent: 0 }
        ]
      });

    // Issue it to make it eligible for payments
    const issueRes = await request(app)
      .post(`/api/v1/invoices/${invoiceRes.body.data._id}/issue`)
      .set('Authorization', `Bearer ${ownerToken}`);

    testInvoice = issueRes.body.data;
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('Rejects recording payment without Idempotency-Key header', async () => {
    const res = await request(app)
      .post(`/api/v1/invoices/${testInvoice._id}/payments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amount: 3000, paymentMethod: 'BANK_TRANSFER' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });

  test('Successfully records first partial payment of ₹3,000 against ₹10,000 invoice', async () => {
    const idempotencyKey = `test-key-p1-${Date.now()}`;

    const res = await request(app)
      .post(`/api/v1/invoices/${testInvoice._id}/payments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({
        amount: 3000,
        paymentMethod: 'BANK_TRANSFER',
        referenceNumber: 'REF-001'
      });

    expect(res.status).toBe(201);
    expect(res.body.isIdempotentReplay).toBe(false);
    expect(res.body.data.payment.amountInPaisa).toBe(300000);
    expect(res.body.data.invoice.amountPaidInPaisa).toBe(300000);
    expect(res.body.data.invoice.outstandingBalanceInPaisa).toBe(700000);
    expect(res.body.data.invoice.status).toBe('PARTIALLY_PAID');
  });

  test('Idempotency Replay: Exact repeated request returns identical response without duplicating payment', async () => {
    const idempotencyKey = `test-key-replay-${Date.now()}`;

    // First request
    const firstRes = await request(app)
      .post(`/api/v1/invoices/${testInvoice._id}/payments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({
        amount: 2000,
        paymentMethod: 'UPI',
        referenceNumber: 'UPI-REPLAY-1'
      });

    expect(firstRes.status).toBe(201);
    expect(firstRes.body.data.invoice.amountPaidInPaisa).toBe(500000); // 3000 + 2000

    // Second request with exact same key and payload
    const secondRes = await request(app)
      .post(`/api/v1/invoices/${testInvoice._id}/payments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({
        amount: 2000,
        paymentMethod: 'UPI',
        referenceNumber: 'UPI-REPLAY-1'
      });

    expect(secondRes.status).toBe(201);
    expect(secondRes.body.isIdempotentReplay).toBe(true);
    // Crucial: Total paid must remain 500000, NOT increment to 700000
    expect(secondRes.body.data.invoice.amountPaidInPaisa).toBe(500000);
    expect(secondRes.body.data.invoice.outstandingBalanceInPaisa).toBe(500000);
  });

  test('Idempotency Key Conflict: Reusing key with different payload returns 409 Conflict', async () => {
    const idempotencyKey = `test-key-mismatch-${Date.now()}`;

    // First request
    await request(app)
      .post(`/api/v1/invoices/${testInvoice._id}/payments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({ amount: 1000, paymentMethod: 'CASH' });

    // Request with same key but different amount
    const conflictRes = await request(app)
      .post(`/api/v1/invoices/${testInvoice._id}/payments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({ amount: 2500, paymentMethod: 'CASH' });

    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('IDEMPOTENCY_KEY_PAYLOAD_MISMATCH');
  });

  test('Rejects overpayment exceeding remaining invoice balance', async () => {
    const idempotencyKey = `test-key-overpay-${Date.now()}`;

    // Invoice has 4000 left
    const res = await request(app)
      .post(`/api/v1/invoices/${testInvoice._id}/payments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({ amount: 99999, paymentMethod: 'BANK_TRANSFER' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PAYMENT_EXCEEDS_BALANCE');
  });

  test('Controlled Payment Reversal preserves record and restores invoice balance', async () => {
    // Record a fresh payment to reverse
    const payKey = `test-reversal-key-${Date.now()}`;
    const payRes = await request(app)
      .post(`/api/v1/invoices/${testInvoice._id}/payments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', payKey)
      .send({ amount: 1000, paymentMethod: 'BANK_TRANSFER' });

    const paymentId = payRes.body.data.payment._id;

    // Execute reversal
    const revRes = await request(app)
      .post(`/api/v1/payments/${paymentId}/reverse`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ reason: 'Client transferred from wrong account' });

    expect(revRes.status).toBe(200);
    expect(revRes.body.data.payment.status).toBe('REVERSED');
    expect(revRes.body.data.reversal.reason).toBe('Client transferred from wrong account');
    // Balance restored back
    expect(revRes.body.data.invoice.outstandingBalanceInPaisa).toBe(400000);
  });
});
