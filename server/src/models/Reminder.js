import { Schema, model } from 'mongoose';

const reminderSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true
    },
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Invoice',
      required: true,
      index: true
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true
    },
    stage: {
      type: String,
      enum: ['BEFORE_DUE_3D', 'ON_DUE_DATE', 'AFTER_DUE_3D', 'AFTER_DUE_7D', 'AFTER_DUE_14D', 'MANUAL'],
      required: true
    },
    recipientEmail: {
      type: String,
      required: true,
      trim: true
    },
    status: {
      type: String,
      enum: ['SENT', 'SIMULATED', 'FAILED'],
      default: 'SIMULATED',
      index: true
    },
    channel: {
      type: String,
      enum: ['EMAIL', 'IN_APP'],
      default: 'EMAIL'
    },
    subject: {
      type: String,
      required: true
    },
    messageBody: {
      type: String,
      required: true
    },
    sentAt: {
      type: Date,
      default: Date.now
    },
    errorMessage: {
      type: String
    }
  },
  {
    timestamps: true
  }
);

// Prevent duplicate automated reminders for the exact same invoice and stage
reminderSchema.index({ businessId: 1, invoiceId: 1, stage: 1 }, { unique: true });

export const Reminder = model('Reminder', reminderSchema);
