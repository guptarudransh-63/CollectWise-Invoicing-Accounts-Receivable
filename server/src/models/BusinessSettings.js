import { Schema, model } from 'mongoose';

const businessSettingsSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      unique: true,
      index: true
    },
    reminderSchedule: [
      {
        stage: {
          type: String,
          enum: ['BEFORE_DUE_3D', 'ON_DUE_DATE', 'AFTER_DUE_3D', 'AFTER_DUE_7D', 'AFTER_DUE_14D']
        },
        enabled: { type: Boolean, default: true },
        daysOffset: { type: Number, required: true }, // Negative for before due date, positive for after
        subjectTemplate: { type: String, default: 'Payment Reminder: Invoice {{invoiceNumber}}' },
        bodyTemplate: { type: String }
      }
    ],
    defaultPaymentTerms: {
      type: String,
      default: 'Due upon receipt'
    },
    defaultNotes: {
      type: String,
      default: 'Thank you for your business!'
    },
    emailDeliveryEnabled: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

export const BusinessSettings = model('BusinessSettings', businessSettingsSchema);
