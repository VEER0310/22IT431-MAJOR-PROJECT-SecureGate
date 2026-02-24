const AuditLog = require('../models/AuditLog');

const createAuditLog = async ({ actor, actorName, action, target, targetId, details, ip }) => {
    try {
        await AuditLog.create({
            actor,
            actorName: actorName || 'System',
            action,
            target,
            targetId,
            details,
            ip: ip || 'unknown',
            timestamp: new Date()
        });
    } catch (error) {
        console.error('Failed to create audit log:', error.message);
    }
};

module.exports = { createAuditLog };
