import { Router } from 'express';
import { getOverview, getAging, getCollections, exportInvoices } from '../controllers/reportController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/overview', getOverview);
router.get('/aging', getAging);
router.get('/collections', getCollections);
router.get('/export', exportInvoices);

export default router;
