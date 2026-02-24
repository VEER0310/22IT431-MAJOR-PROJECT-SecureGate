// Visitor service — manages visitor lifecycle, OTP, overstay detection
// Inspired by enterprise access control systems

const Visit = require('../models/Visit');
const Visitor = require('../models/Visitor');
const { createNotification } = require('./notificationService');

// Generate a 6-digit OTP
const generateOTP = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

// Generate a simulated QR code string
const generateQRCode = (visitId) => {
    return `SECUREGATE-QR-${visitId}-${Date.now()}`;
};

// Check for overstayed visitors and create alerts
const checkOverstayedVisitors = async (io) => {
    try {
        const now = new Date();
        const overstayedVisits = await Visit.find({
            status: { $in: ['checked-in', 'approved'] },
            scheduledOut: { $lt: now }
        }).populate('visitor host');

        for (const visit of overstayedVisits) {
            if (visit.status !== 'overstayed') {
                visit.status = 'overstayed';
                visit.auditTrail.push({
                    action: 'overstay_detected',
                    timestamp: now,
                    details: `Visitor ${visit.visitor.name} has overstayed. Scheduled out: ${visit.scheduledOut}`
                });
                await visit.save();

                // Notify host and security
                await createNotification({
                    recipient: visit.host._id,
                    type: 'overstay',
                    message: `Visitor ${visit.visitor.name} has overstayed their scheduled time`,
                    relatedId: visit._id,
                    relatedModel: 'Visit'
                });

                // Emit WebSocket event
                if (io) {
                    io.emit('visitor_overstay', {
                        visitId: visit._id,
                        visitorName: visit.visitor.name,
                        hostName: visit.host.name,
                        scheduledOut: visit.scheduledOut
                    });
                }
            }
        }

        return overstayedVisits;
    } catch (error) {
        console.error('Overstay check error:', error.message);
        return [];
    }
};

// Check if visitor is blacklisted
const isBlacklisted = async (visitorId) => {
    const visitor = await Visitor.findById(visitorId);
    return visitor ? visitor.isBlacklisted : false;
};

module.exports = { generateOTP, generateQRCode, checkOverstayedVisitors, isBlacklisted };
