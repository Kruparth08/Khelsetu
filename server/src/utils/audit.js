import prisma from '../config/prisma.js';
import logger from './logger.js';

/**
 * Persists security/admin audit entries to audit_logs without crashing callers on transient log errors.
 */
export async function recordAuditLog({
  actorId = null,
  action,
  entityType,
  entityId = null,
  details = null,
  ipAddress = null,
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: actorId !== null && actorId !== undefined ? BigInt(actorId) : null,
        action,
        entityType,
        entityId: entityId !== null && entityId !== undefined ? String(entityId) : null,
        details: details ?? undefined,
        ipAddress: ipAddress ? String(ipAddress).slice(0, 64) : null,
      },
    });
  } catch (error) {
    logger.warn('Failed to write audit log entry', {
      action,
      entityType,
      error: error.message,
    });
  }
}
