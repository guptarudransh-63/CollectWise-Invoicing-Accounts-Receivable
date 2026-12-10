import { Schema, model } from 'mongoose';

const lineItemSchema = new Schema(
  {
    description: {
      type: String,
      required: [true, 'Line item description is required'],
      trim: true,
      maxlength: 300
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      default: 1
    },
    unitPriceInPaisa: {
      type: Number,
      required: true,
      min: [0, 'Unit price cannot be negative']
    },
    discountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    taxPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    lineSubtotalInPaisa: {
      type: Number,
      required: true
    },
    discountInPaisa: {
      type: Number,
      default: 0
    },
    taxInPaisa: {
      type: Number,
      default: 0
    },
    lineTotalInPaisa: {
      type: Number,
      required: true
    }
  },
  { _id: true }
);

const invoiceSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true
    },
    invoiceNumber: {
      type: String,
      trim: true,
      sparse: true // Allows null/empty while in DRAFT
    },
    status: {
      type: String,
      enum: ['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'VOID'],
      default: 'DRAFT',
      index: true
    },
    issueDate: {
      type: Date,
      default: Date.now
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
      index: true
    },
    currency: {
      type: String,
      default: 'INR',
      trim: true,
      uppercase: true
    },
    lineItems: {
      type: [lineItemSchema],
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'Invoice must contain at least one line item'
      }
    },
    subtotalInPaisa: {
      type: Number,
      required: true,
      min: 0
    },
    discountTotalInPaisa: {
      type: Number,
      default: 0,
      min: 0
    },
    taxTotalInPaisa: {
      type: Number,
      default: 0,
      min: 0
    },
    totalAmountInPaisa: {
      type: Number,
      required: true,
      min: 0
    },
    amountPaidInPaisa: {
      type: Number,
      default: 0,
      min: 0
    },
    outstandingBalanceInPaisa: {
      type: Number,
      required: true,
      min: 0
    },
    paymentTerms: {
      type: String,
      trim: true,
      default: 'Due upon receipt'
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000
    },
    issuedAt: {
      type: Date
    },
    voidedAt: {
      type: Date
    },
    voidReason: {
      type: String,
      trim: true
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true,
    optimisticConcurrency: true // Enforces Mongoose __v version locking to prevent race conditions
  }
);

// Compound indexes
invoiceSchema.index(
  { businessId: 1, invoiceNumber: 1 },
  { unique: true, partialFilterExpression: { invoiceNumber: { $type: 'string' } } }
);
invoiceSchema.index({ businessId: 1, status: 1, dueDate: 1 });
invoiceSchema.index({ businessId: 1, customerId: 1, status: 1 });

export const Invoice = model('Invoice', invoiceSchema);
