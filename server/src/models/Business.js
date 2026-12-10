import mongoose from 'express';
import { Schema, model } from 'mongoose';

const businessSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Business name is required'],
      trim: true,
      maxlength: 120
    },
    currency: {
      type: String,
      default: 'INR',
      trim: true,
      uppercase: true,
      maxlength: 3
    },
    taxId: {
      type: String,
      trim: true,
      maxlength: 50
    },
    address: {
      line1: { type: String, trim: true },
      line2: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      postalCode: { type: String, trim: true },
      country: { type: String, trim: true, default: 'India' }
    },
    invoicePrefix: {
      type: String,
      default: 'INV-',
      trim: true
    },
    nextInvoiceNumber: {
      type: Number,
      default: 1001
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

export const Business = model('Business', businessSchema);
