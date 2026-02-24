const mongoose = require('mongoose');

const deviceEventSchema = new mongoose.Schema({
    deviceType: {
        type: String,
        required: true,
        enum: ['biometric', 'rfid', 'qr', 'door_controller']
    },
    deviceId: {
        type: String,
        required: true,
        trim: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    visitorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Visitor'
    },
    zone: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AccessZone',
        required: true
    },
    eventType: {
        type: String,
        required: true,
        enum: ['entry', 'exit', 'denied']
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    rawPayload: {
        type: mongoose.Schema.Types.Mixed
    },
    reason: {
        type: String,
        trim: true
    },
    isAntiPassbackViolation: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

deviceEventSchema.index({ userId: 1, timestamp: -1 });
deviceEventSchema.index({ visitorId: 1, timestamp: -1 });
deviceEventSchema.index({ zone: 1, timestamp: -1 });
deviceEventSchema.index({ eventType: 1 });
deviceEventSchema.index({ deviceType: 1 });
deviceEventSchema.index({ timestamp: -1 });

module.exports = mongoose.model('DeviceEvent', deviceEventSchema);
