import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {
  Business,
  User,
  Customer,
  Invoice,
  Payment,
  BusinessSettings,
  AuditLog
} from '../models/index.js';
import { calculateInvoiceTotals, toMinorUnits } from '../utils/financial.js';

const seedDatabase = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/collectwise_dev';
    console.log(`Connecting to MongoDB at: ${mongoUri}...`);
    await mongoose.connect(mongoUri);

    console.log('Clearing existing database collections...');
    await Promise.all([
      Business.deleteMany({}),
      User.deleteMany({}),
      Customer.deleteMany({}),
      Invoice.deleteMany({}),
      Payment.deleteMany({}),
      BusinessSettings.deleteMany({}),
      AuditLog.deleteMany({})
    ]);

    console.log('Creating demo Business workspace...');
    const business = await Business.create({
      name: 'Apex Digital Solutions Pvt Ltd',
      currency: 'INR',
      taxId: 'GSTIN27AABCU9603R1ZM',
      address: {
        line1: 'Level 4, Cyber City',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560100',
        country: 'India'
      },
      invoicePrefix: 'INV-',
      nextInvoiceNumber: 1005
    });

    console.log('Creating Owner and Staff accounts...');
    const salt = await bcrypt.genSalt(10);
    const ownerHash = await bcrypt.hash('Admin@123', salt);
    const staffHash = await bcrypt.hash('Staff@123', salt);

    const owner = await User.create({
      businessId: business._id,
      name: 'Vikram Malhotra',
      email: 'owner@collectwise.local',
      passwordHash: ownerHash,
      role: 'OWNER'
    });

    const staff = await User.create({
      businessId: business._id,
      name: 'Priya Sharma',
      email: 'accountant@collectwise.local',
      passwordHash: staffHash,
      role: 'STAFF'
    });

    await BusinessSettings.create({
      businessId: business._id,
      reminderSchedule: [
        { stage: 'BEFORE_DUE_3D', enabled: true, daysOffset: -3, subjectTemplate: 'Upcoming Due: Invoice {{invoiceNumber}}' },
        { stage: 'ON_DUE_DATE', enabled: true, daysOffset: 0, subjectTemplate: 'Due Today: Invoice {{invoiceNumber}}' },
        { stage: 'AFTER_DUE_3D', enabled: true, daysOffset: 3, subjectTemplate: 'Overdue Reminder: Invoice {{invoiceNumber}}' },
        { stage: 'AFTER_DUE_7D', enabled: true, daysOffset: 7, subjectTemplate: 'Urgent: Invoice {{invoiceNumber}} Overdue' },
        { stage: 'AFTER_DUE_14D', enabled: true, daysOffset: 14, subjectTemplate: 'Final Notice: Invoice {{invoiceNumber}}' }
      ]
    });

    console.log('Creating demo customers...');
    const [c1, c2, c3, c4] = await Promise.all([
      Customer.create({
        businessId: business._id,
        name: 'Rahul Verma',
        companyName: 'Nova Retail Tech',
        email: 'rahul@novaretail.io',
        phone: '+91 98765 43210',
        billingAddress: { line1: 'MG Road', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001' },
        taxId: '29ABCDE1234F1Z5'
      }),
      Customer.create({
        businessId: business._id,
        name: 'Ananya Deshmukh',
        companyName: 'CloudScale Logistics',
        email: 'ananya@cloudscale.in',
        phone: '+91 98220 11223',
        billingAddress: { line1: 'Bandra-Kurla Complex', city: 'Mumbai', state: 'Maharashtra', postalCode: '400051' },
        taxId: '27AABCT3524E1ZS'
      }),
      Customer.create({
        businessId: business._id,
        name: 'Suresh Patel',
        companyName: 'Heritage Textiles',
        email: 'suresh@heritagetextiles.com',
        phone: '+91 94260 77889',
        billingAddress: { line1: 'Navrangpura', city: 'Ahmedabad', state: 'Gujarat', postalCode: '380009' }
      }),
      Customer.create({
        businessId: business._id,
        name: 'Neha Kapoor',
        companyName: 'Kapoor Media Lab',
        email: 'neha@kapoormedia.in',
        phone: '+91 99100 44556',
        billingAddress: { line1: 'Connaught Place', city: 'New Delhi', state: 'Delhi', postalCode: '110001' }
      })
    ]);

    console.log('Creating demo invoices and payments across lifecycle states...');

    // Invoice 1: Fully Paid (INV-1001)
    const inv1Calc = calculateInvoiceTotals([
      { description: 'Cloud Architecture & Microservices Consulting', quantity: 1, unitPrice: 50000, taxPercent: 18 }
    ]);
    const inv1 = await Invoice.create({
      businessId: business._id,
      customerId: c1._id,
      invoiceNumber: 'INV-1001',
      status: 'PAID',
      issueDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
      dueDate: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
      ...inv1Calc,
      amountPaidInPaisa: inv1Calc.totalAmountInPaisa,
      outstandingBalanceInPaisa: 0,
      createdBy: owner._id,
      issuedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000)
    });

    await Payment.create({
      businessId: business._id,
      customerId: c1._id,
      invoiceId: inv1._id,
      paymentNumber: 'PAY-1001',
      amountInPaisa: inv1Calc.totalAmountInPaisa,
      paymentDate: new Date(Date.now() - 26 * 24 * 60 * 60 * 1000),
      paymentMethod: 'BANK_TRANSFER',
      referenceNumber: 'NEFT-88934102',
      idempotencyKey: 'demo-seed-pay-1',
      status: 'CONFIRMED',
      recordedBy: owner._id
    });

    // Invoice 2: Partially Paid (INV-1002, ₹1,18,000 total, paid ₹50,000, outstanding ₹68,000)
    const inv2Calc = calculateInvoiceTotals([
      { description: 'React SaaS Web Application Development', quantity: 1, unitPrice: 100000, taxPercent: 18 }
    ]);
    const pay2Amount = toMinorUnits(50000);
    const inv2 = await Invoice.create({
      businessId: business._id,
      customerId: c2._id,
      invoiceNumber: 'INV-1002',
      status: 'PARTIALLY_PAID',
      issueDate: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
      dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      ...inv2Calc,
      amountPaidInPaisa: pay2Amount,
      outstandingBalanceInPaisa: inv2Calc.totalAmountInPaisa - pay2Amount,
      createdBy: staff._id,
      issuedAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000)
    });

    await Payment.create({
      businessId: business._id,
      customerId: c2._id,
      invoiceId: inv2._id,
      paymentNumber: 'PAY-1002',
      amountInPaisa: pay2Amount,
      paymentDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
      paymentMethod: 'UPI',
      referenceNumber: 'UPI-CLOUD-99214',
      idempotencyKey: 'demo-seed-pay-2',
      status: 'CONFIRMED',
      recordedBy: staff._id
    });

    // Invoice 3: Overdue (INV-1003, Due 18 days ago, ₹35,400 unpaid)
    const inv3Calc = calculateInvoiceTotals([
      { description: 'Database Tuning & Performance Auditing', quantity: 1, unitPrice: 30000, taxPercent: 18 }
    ]);
    const inv3 = await Invoice.create({
      businessId: business._id,
      customerId: c3._id,
      invoiceNumber: 'INV-1003',
      status: 'OVERDUE',
      issueDate: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000),
      dueDate: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
      ...inv3Calc,
      amountPaidInPaisa: 0,
      outstandingBalanceInPaisa: inv3Calc.totalAmountInPaisa,
      createdBy: owner._id,
      issuedAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000)
    });

    // Invoice 4: Issued (INV-1004, Due in 5 days, ₹23,600)
    const inv4Calc = calculateInvoiceTotals([
      { description: 'UI/UX Interactive Prototyping', quantity: 1, unitPrice: 20000, taxPercent: 18 }
    ]);
    await Invoice.create({
      businessId: business._id,
      customerId: c4._id,
      invoiceNumber: 'INV-1004',
      status: 'ISSUED',
      issueDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      ...inv4Calc,
      amountPaidInPaisa: 0,
      outstandingBalanceInPaisa: inv4Calc.totalAmountInPaisa,
      createdBy: staff._id,
      issuedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000)
    });

    // Invoice 5: Draft
    const inv5Calc = calculateInvoiceTotals([
      { description: 'Ongoing Monthly Maintenance Retainer', quantity: 1, unitPrice: 15000, taxPercent: 18 }
    ]);
    await Invoice.create({
      businessId: business._id,
      customerId: c1._id,
      status: 'DRAFT',
      issueDate: new Date(),
      dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      ...inv5Calc,
      amountPaidInPaisa: 0,
      outstandingBalanceInPaisa: inv5Calc.totalAmountInPaisa,
      createdBy: staff._id
    });

    console.log('✅ Database seeded successfully!');
    console.log('----------------------------------------------------');
    console.log('Credentials for Testing / Viva:');
    console.log('Business Owner : owner@collectwise.local / Admin@123');
    console.log('Staff Member   : accountant@collectwise.local / Staff@123');
    console.log('----------------------------------------------------');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Seed script error:', error);
    process.exit(1);
  }
};

seedDatabase();
