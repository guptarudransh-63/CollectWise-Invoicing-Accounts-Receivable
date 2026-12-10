import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    businessName: z.string().min(2, 'Business name must have at least 2 characters'),
    name: z.string().min(2, 'Name must have at least 2 characters'),
    email: z.string().email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    currency: z.string().length(3).default('INR')
  })
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required')
  })
});

export const customerSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    companyName: z.string().optional(),
    email: z.string().email('Invalid customer email address'),
    phone: z.string().optional(),
    billingAddress: z.object({
      line1: z.string().optional(),
      line2: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      postalCode: z.string().optional(),
      country: z.string().optional().default('India')
    }).optional(),
    taxId: z.string().optional(),
    notes: z.string().optional()
  })
});

export const lineItemInputSchema = z.object({
  description: z.string().min(1, 'Description is required'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1').default(1),
  unitPrice: z.number().min(0, 'Unit price cannot be negative'), // Provided in major units (e.g. ₹500.00)
  discountPercent: z.number().min(0).max(100).default(0),
  taxPercent: z.number().min(0).max(100).default(0)
});

export const invoiceCreateSchema = z.object({
  body: z.object({
    customerId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid customer ID'),
    issueDate: z.string().optional(),
    dueDate: z.string().min(1, 'Due date is required'),
    lineItems: z.array(lineItemInputSchema).min(1, 'At least one line item is required'),
    paymentTerms: z.string().optional().default('Net 15'),
    notes: z.string().optional()
  })
});

export const invoiceUpdateSchema = z.object({
  body: z.object({
    customerId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid customer ID').optional(),
    issueDate: z.string().optional(),
    dueDate: z.string().optional(),
    lineItems: z.array(lineItemInputSchema).min(1).optional(),
    paymentTerms: z.string().optional(),
    notes: z.string().optional()
  })
});

export const paymentRecordSchema = z.object({
  body: z.object({
    amount: z.number().positive('Payment amount must be greater than zero'), // In major units (e.g. 2500)
    paymentDate: z.string().optional(),
    paymentMethod: z.enum(['BANK_TRANSFER', 'CASH', 'UPI', 'CHEQUE', 'CARD', 'OTHER']).default('BANK_TRANSFER'),
    referenceNumber: z.string().optional(),
    notes: z.string().optional()
  })
});

export const paymentReverseSchema = z.object({
  body: z.object({
    reason: z.string().min(3, 'Reversal reason must be provided (minimum 3 characters)')
  })
});
