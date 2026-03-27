const mongoose = require('mongoose');

const visitSchema = new mongoose.Schema({
    visitor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Visitor',
        required: true
    },
    host: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    delegatedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    purpose: {
        type: String,
        required: [true, 'Purpose of visit is required'],
        trim: true
    },
    scheduledIn: {
        type: Date,
        required: true
    },
    scheduledOut: {
        type: Date,
        required: true
    },
    actualIn: {
        type: Date
    },
    actualOut: {
        type: Date
    },
    status: {
        type: String,
        enum: ['scheduled', 'checked-in', 'approved', 'rejected', 'completed', 'overstayed', 'cancelled'],
        default: 'scheduled'
    },
    otp: {
        type: String
    },
    qrCode: {
        type: String
    },
    zones: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AccessZone'
    }],
    escort: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    remarks: {
        type: String,
        trim: true
    },
    auditTrail: [{
        action: String,
        performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        timestamp: { type: Date, default: Date.now },
        details: String
    }]
}, { timestamps: true });

visitSchema.index({ visitor: 1 });
visitSchema.index({ host: 1 });
visitSchema.index({ status: 1 });
visitSchema.index({ scheduledIn: 1 });
visitSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Visit', visitSchema);
