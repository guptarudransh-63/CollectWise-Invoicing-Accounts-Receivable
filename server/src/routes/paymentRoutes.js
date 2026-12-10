import { Router } from 'express';
import {
  recordPayment,
  reversePayment,
  getPayments,
  getPaymentById
} from '../controllers/paymentController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { paymentRecordSchema, paymentReverseSchema } from '../utils/validationSchemas.js';

const router = Router();

router.use(authenticate);

// Payment list and detail routes
router.get('/', getPayments);
router.get('/:id', getPaymentById);
router.post('/:id/reverse', authorize('OWNER'), validate(paymentReverseSchema), reversePayment);

// Note: Payment creation route is scoped under invoices: /api/v1/invoices/:id/payments
export default router;
