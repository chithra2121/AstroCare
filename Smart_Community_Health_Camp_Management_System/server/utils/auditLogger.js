const { AuditLog } = require('../models');

async function logAudit({
  userId = null,
  userRole = null,
  action,
  entityType,
  entityId = null,
  details = null,
  ipAddress = null,
}) {
  try {
    await AuditLog.create({
      user_id: userId || null,
      user_role: userRole,
      action,
      entity_type: entityType,
      entity_id: entityId || null,
      details,
      ip_address: ipAddress,
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}

module.exports = {
  logAudit,
};
