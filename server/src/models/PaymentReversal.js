import { Schema, model } from 'mongoose';

const paymentReversalSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true
    },
    paymentId: {
      type: Schema.Types.ObjectId,
      ref: 'Payment',
      required: true,
      index: true
    },
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Invoice',
      required: true,
      index: true
    },
    amountInPaisa: {
      type: Number,
      required: true,
      min: 1
    },
    reason: {
      type: String,
      required: [true, 'Reason for payment reversal is required'],
      trim: true,
      maxlength: 500
    },
    reversedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

paymentReversalSchema.index({ businessId: 1, paymentId: 1 }, { unique: true });

export const PaymentReversal = model('PaymentReversal', paymentReversalSchema);
