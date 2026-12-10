import { Router } from 'express';
import { AuditLog, Business, BusinessSettings } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

// List immutable audit logs (Owner only)
router.get('/audit-logs', authorize('OWNER'), async (req, res, next) => {
  try {
    const { resourceType, limit = 50, page = 1 } = req.query;
    const filter = { businessId: req.businessId };
    if (resourceType) filter.resourceType = resourceType;

    const skip = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));
    const take = Math.min(100, Math.max(1, Number(limit)));

    const [logs, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(take),
      AuditLog.countDocuments(filter)
    ]);

    res.status(200).json({
      success: true,
      data: logs,
      pagination: { total, page: Number(page), limit: take, pages: Math.ceil(total / take) }
    });
  } catch (error) {
    next(error);
  }
});

// Get business settings
router.get('/settings', async (req, res, next) => {
  try {
    const [business, settings] = await Promise.all([
      Business.findById(req.businessId),
      BusinessSettings.findOne({ businessId: req.businessId })
    ]);
    res.status(200).json({ success: true, data: { business, settings } });
  } catch (error) {
    next(error);
  }
});

// Update settings (Owner only)
router.patch('/settings', authorize('OWNER'), async (req, res, next) => {
  try {
    const { businessName, invoicePrefix, reminderSchedule, defaultPaymentTerms, defaultNotes } = req.body;

    if (businessName || invoicePrefix) {
      await Business.findByIdAndUpdate(req.businessId, {
        ...(businessName && { name: businessName }),
        ...(invoicePrefix && { invoicePrefix })
      });
    }

    const settings = await BusinessSettings.findOneAndUpdate(
      { businessId: req.businessId },
      {
        ...(reminderSchedule && { reminderSchedule }),
        ...(defaultPaymentTerms && { defaultPaymentTerms }),
        ...(defaultNotes && { defaultNotes })
      },
      { new: true, upsert: true }
    );

    const business = await Business.findById(req.businessId);

    res.status(200).json({ success: true, data: { business, settings } });
  } catch (error) {
    next(error);
  }
});

export default router;
