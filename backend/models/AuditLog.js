const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
    actor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    actorName: {
        type: String,
        trim: true
    },
    action: {
        type: String,
        required: true,
        trim: true
    },
    target: {
        type: String,
        trim: true
    },
    targetId: {
        type: mongoose.Schema.Types.ObjectId
    },
    details: {
        type: mongoose.Schema.Types.Mixed
    },
    ip: {
        type: String,
        trim: true
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
}, { timestamps: true });

// Immutable: no delete/update operations allowed via API
auditLogSchema.index({ actor: 1 });
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ target: 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
