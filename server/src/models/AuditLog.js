import { Schema, model } from 'mongoose';

const auditLogSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User'
    },
    actorName: {
      type: String,
      default: 'System'
    },
    action: {
      type: String,
      required: true,
      enum: [
        'INVOICE_CREATED',
        'INVOICE_UPDATED',
        'INVOICE_ISSUED',
        'INVOICE_VOIDED',
        'PAYMENT_RECORDED',
        'PAYMENT_REVERSED',
        'CUSTOMER_CREATED',
        'CUSTOMER_UPDATED',
        'CUSTOMER_DEACTIVATED',
        'REMINDER_SENT',
        'SETTINGS_UPDATED'
      ]
    },
    resourceType: {
      type: String,
      required: true,
      enum: ['INVOICE', 'PAYMENT', 'CUSTOMER', 'REMINDER', 'SETTINGS']
    },
    resourceId: {
      type: Schema.Types.ObjectId,
      required: true
    },
    metadata: {
      type: Schema.Types.Mixed
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false } // Immutable logs
  }
);

auditLogSchema.index({ businessId: 1, createdAt: -1 });
auditLogSchema.index({ businessId: 1, resourceType: 1, resourceId: 1 });

export const AuditLog = model('AuditLog', auditLogSchema);
