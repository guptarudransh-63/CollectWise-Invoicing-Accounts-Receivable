import { Schema, model } from 'mongoose';

const paymentSchema = new Schema(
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
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Invoice',
      required: true,
      index: true
    },
    paymentNumber: {
      type: String,
      required: true,
      trim: true
    },
    amountInPaisa: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [1, 'Payment amount must be greater than zero']
    },
    currency: {
      type: String,
      default: 'INR',
      trim: true,
      uppercase: true
    },
    paymentDate: {
      type: Date,
      default: Date.now,
      required: true
    },
    paymentMethod: {
      type: String,
      enum: ['BANK_TRANSFER', 'CASH', 'UPI', 'CHEQUE', 'CARD', 'OTHER'],
      default: 'BANK_TRANSFER'
    },
    referenceNumber: {
      type: String,
      trim: true,
      maxlength: 100
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000
    },
    status: {
      type: String,
      enum: ['CONFIRMED', 'REVERSED'],
      default: 'CONFIRMED',
      index: true
    },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true
    },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

paymentSchema.index({ businessId: 1, paymentNumber: 1 }, { unique: true });
paymentSchema.index({ businessId: 1, idempotencyKey: 1 }, { unique: true });
paymentSchema.index({ businessId: 1, invoiceId: 1, status: 1 });
paymentSchema.index({ businessId: 1, paymentDate: 1 });

export const Payment = model('Payment', paymentSchema);
