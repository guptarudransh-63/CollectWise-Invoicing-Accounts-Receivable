import { Schema, model } from 'mongoose';

const idempotencyRecordSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true
    },
    key: {
      type: String,
      required: true,
      trim: true
    },
    operation: {
      type: String,
      required: true,
      trim: true
    },
    requestHash: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: ['PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'PROCESSING',
      index: true
    },
    statusCode: {
      type: Number
    },
    responseBody: {
      type: Schema.Types.Mixed
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 } // MongoDB TTL index to auto-expire old keys after expiry timestamp
    }
  },
  {
    timestamps: true
  }
);

idempotencyRecordSchema.index({ businessId: 1, key: 1, operation: 1 }, { unique: true });

export const IdempotencyRecord = model('IdempotencyRecord', idempotencyRecordSchema);
