import { Invoice, Reminder, BusinessSettings, Customer } from '../models/index.js';
import { calculateDaysOverdue, formatCurrency } from '../utils/financial.js';
import { logAuditEvent } from '../utils/auditLogger.js';

/**
 * Maps days difference to reminder stage
 */
const getMatchingStage = (daysDifference) => {
  if (daysDifference === -3) return 'BEFORE_DUE_3D';
  if (daysDifference === 0) return 'ON_DUE_DATE';
  if (daysDifference === 3) return 'AFTER_DUE_3D';
  if (daysDifference === 7) return 'AFTER_DUE_7D';
  if (daysDifference === 14) return 'AFTER_DUE_14D';
  return null;
};

/**
 * Scans open invoices across businesses, detects overdue and reminder stages,
 * and creates persistent reminder records idempotently.
 */
export const processAutomatedReminders = async (forcedBusinessId = null) => {
  const query = {
    status: { $in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
    outstandingBalanceInPaisa: { $gt: 0 }
  };

  if (forcedBusinessId) {
    query.businessId = forcedBusinessId;
  }

  const openInvoices = await Invoice.find(query).populate('customerId');
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  let remindersCreated = 0;
  let statusUpdated = 0;

  for (const inv of openInvoices) {
    const dueDate = new Date(inv.dueDate);
    dueDate.setHours(0, 0, 0, 0);

    const diffDays = Math.round((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

    // Update status to OVERDUE if dueDate is passed and status is still ISSUED
    if (diffDays > 0 && inv.status === 'ISSUED') {
      inv.status = 'OVERDUE';
      await inv.save();
      statusUpdated++;
    }

    const stage = getMatchingStage(diffDays);
    if (!stage) continue; // Not a scheduled trigger day

    // Check if reminder already created for this invoice and stage
    const existing = await Reminder.findOne({
      businessId: inv.businessId,
      invoiceId: inv._id,
      stage
    });

    if (existing) continue; // Already processed, guarantee idempotency

    // Get customer info
    const customer = inv.customerId;
    if (!customer || !customer.email) continue;

    const outstandingFormatted = formatCurrency(inv.outstandingBalanceInPaisa, inv.currency);
    const subject = `Payment Reminder: Invoice ${inv.invoiceNumber} (${stage.replace(/_/g, ' ')})`;
    const messageBody = `Dear ${customer.name},\n\nThis is a friendly notification regarding Invoice ${inv.invoiceNumber}. The outstanding balance is ${outstandingFormatted}. Please remit payment at your earliest convenience.\n\nThank you,\nFinance Department`;

    try {
      const reminder = await Reminder.create({
        businessId: inv.businessId,
        invoiceId: inv._id,
        customerId: customer._id,
        stage,
        recipientEmail: customer.email,
        status: 'SIMULATED', // Simulated for non-SMTP local test environments
        channel: 'EMAIL',
        subject,
        messageBody,
        sentAt: new Date()
      });

      remindersCreated++;

      await logAuditEvent({
        businessId: inv.businessId,
        actorName: 'Cron Engine',
        action: 'REMINDER_SENT',
        resourceType: 'REMINDER',
        resourceId: reminder._id,
        metadata: { invoiceNumber: inv.invoiceNumber, stage, recipient: customer.email }
      });
    } catch (err) {
      if (err.code === 11000) {
        // Race condition: another job worker created this stage
        continue;
      }
      console.error(`Failed to process reminder for invoice ${inv._id}:`, err);
    }
  }

  return {
    invoicesChecked: openInvoices.length,
    remindersCreated,
    statusUpdated
  };
};

/**
 * Initializes cron scheduler to run every day at midnight (00:00)
 */
export const initReminderCron = () => {
  if (process.env.CRON_REMINDERS_ENABLED === 'false') {
    console.log('[Reminder Engine] Automated cron disabled via config');
    return null;
  }

  // Import node-cron dynamically or top level
  import('node-cron').then((cron) => {
    // Run daily at midnight
    cron.default.schedule('0 0 * * *', async () => {
      console.log('[Reminder Engine] Running automated overdue & reminder sweep...');
      try {
        const stats = await processAutomatedReminders();
        console.log(`[Reminder Engine] Sweep complete: ${JSON.stringify(stats)}`);
      } catch (err) {
        console.error('[Reminder Engine] Sweep failed:', err);
      }
    });
    console.log('[Reminder Engine] Daily cron job scheduled at 00:00');
  });
};
