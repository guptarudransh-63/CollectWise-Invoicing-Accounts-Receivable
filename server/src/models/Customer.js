import { Schema, model } from 'mongoose';

const customerSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true
    },
    name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      maxlength: 150
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: 150
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 25
    },
    billingAddress: {
      line1: { type: String, trim: true },
      line2: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      postalCode: { type: String, trim: true },
      country: { type: String, trim: true, default: 'India' }
    },
    taxId: {
      type: String,
      trim: true,
      maxlength: 50
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    }
  },
  {
    timestamps: true
  }
);

// Compound index to ensure uniqueness of customer email per business
customerSchema.index({ businessId: 1, email: 1 }, { unique: true });
customerSchema.index({ businessId: 1, name: 1 });

export const Customer = model('Customer', customerSchema);
