import { Router } from 'express';
import { Reminder } from '../models/index.js';
import { processAutomatedReminders } from '../services/reminderService.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const reminders = await Reminder.find({ businessId: req.businessId })
      .populate('customerId', 'name email companyName')
      .populate('invoiceId', 'invoiceNumber totalAmountInPaisa outstandingBalanceInPaisa status')
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({ success: true, data: reminders });
  } catch (error) {
    next(error);
  }
});

// Trigger sweep on demand (Owner only - ideal for testing & demonstration)
router.post('/trigger-sweep', authorize('OWNER'), async (req, res, next) => {
  try {
    const stats = await processAutomatedReminders(req.businessId);
    res.status(200).json({ success: true, data: stats, message: 'Automated reminder sweep completed' });
  } catch (error) {
    next(error);
  }
});

export default router;
