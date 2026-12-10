import { AuditLog } from '../models/index.js';

export const logAuditEvent = async ({
  businessId,
  actorId,
  actorName,
  action,
  resourceType,
  resourceId,
  metadata = {}
}) => {
  try {
    await AuditLog.create({
      businessId,
      actorId,
      actorName: actorName || 'System',
      action,
      resourceType,
      resourceId,
      metadata
    });
  } catch (error) {
    // Non-blocking audit logger error
    console.error(`[AuditLogger Error] Failed to write audit log: ${error.message}`);
  }
};
