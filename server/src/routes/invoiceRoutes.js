import { Router } from 'express';
import {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  issueInvoice,
  voidInvoice,
  getInvoiceHistory
} from '../controllers/invoiceController.js';
import { recordPayment } from '../controllers/paymentController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { invoiceCreateSchema, invoiceUpdateSchema, paymentRecordSchema } from '../utils/validationSchemas.js';

const router = Router();

router.use(authenticate);

router.post('/', authorize('OWNER', 'STAFF'), validate(invoiceCreateSchema), createInvoice);
router.get('/', getInvoices);
router.get('/:id', getInvoiceById);
router.patch('/:id', authorize('OWNER', 'STAFF'), validate(invoiceUpdateSchema), updateInvoice);
router.post('/:id/issue', authorize('OWNER', 'STAFF'), issueInvoice);
router.post('/:id/void', authorize('OWNER'), voidInvoice);
router.get('/:id/history', getInvoiceHistory);

// Record payment against this invoice (Idempotent)
router.post('/:id/payments', authorize('OWNER', 'STAFF'), validate(paymentRecordSchema), recordPayment);

export default router;
