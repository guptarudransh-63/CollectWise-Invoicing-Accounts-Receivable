import { Router } from 'express';
import {
  createCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer,
  deactivateCustomer,
  getCustomerSummary,
  getCustomerInvoices,
  getCustomerPayments
} from '../controllers/customerController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { customerSchema } from '../utils/validationSchemas.js';

const router = Router();

router.use(authenticate);

router.post('/', authorize('OWNER', 'STAFF'), validate(customerSchema), createCustomer);
router.get('/', getCustomers);
router.get('/:id', getCustomerById);
router.patch('/:id', authorize('OWNER', 'STAFF'), updateCustomer);
router.delete('/:id', authorize('OWNER'), deactivateCustomer); // Safe deactivation
router.get('/:id/summary', getCustomerSummary);
router.get('/:id/invoices', getCustomerInvoices);
router.get('/:id/payments', getCustomerPayments);

export default router;
