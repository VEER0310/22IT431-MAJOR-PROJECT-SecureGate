// Visitor Portal Controller — handles visitor-specific operations
// Dashboard, visit requests, badge, self check-in/out, profile, history

const Visitor = require('../models/Visitor');
const Visit = require('../models/Visit');
const User = require('../models/User');
const Employee = require('../models/Employee');
const AccessZone = require('../models/AccessZone');
const Notification = require('../models/Notification');
const DeviceEvent = require('../models/DeviceEvent');
const { createAuditLog } = require('../utils/auditLogger');
const { generateOTP, generateQRCode } = require('../services/visitorService');
const { createNotification } = require('../services/notificationService');

// =========== DASHBOARD ===========

// @desc    Get visitor dashboard data
// @route   GET /api/visitor/dashboard
const getVisitorDashboard = async (req, res, next) => {
    try {
        const visitor = await Visitor.findOne({ linkedUserId: req.user._id });
        if (!visitor) return res.status(404).json({ message: 'Visitor profile not found' });

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        const [upcoming, pending, active, pastCount, unreadNotifs] = await Promise.all([
            Visit.find({ visitor: visitor._id, status: 'scheduled', scheduledIn: { $gte: today } })
                .populate({ path: 'host', select: 'name email' }).populate('zones').sort({ scheduledIn: 1 }).limit(5),
            Visit.find({ visitor: visitor._id, status: { $in: ['scheduled'] } })
                .populate({ path: 'host', select: 'name email' }).populate('zones').sort({ scheduledIn: 1 }),
            Visit.findOne({ visitor: visitor._id, status: { $in: ['checked-in', 'approved'] } })
                .populate({ path: 'host', select: 'name email' }).populate('zones'),
            Visit.countDocuments({ visitor: visitor._id, status: 'completed' }),
            Notification.countDocuments({ recipient: req.user._id, isRead: false })
        ]);

        const totalVisits = await Visit.countDocuments({ visitor: visitor._id });
        const overstayCount = await Visit.countDocuments({ visitor: visitor._id, status: 'overstayed' });
        const rejectedCount = await Visit.countDocuments({ visitor: visitor._id, status: 'rejected' });

        res.json({
            visitor: {
                _id: visitor._id, name: visitor.name, email: visitor.email,
                phone: visitor.phone, company: visitor.company, designation: visitor.designation,
                reputationScore: visitor.reputationScore,
                isBlacklisted: visitor.isBlacklisted, blacklistReason: visitor.blacklistReason,
                isWatchlisted: visitor.isWatchlisted, watchlistReason: visitor.watchlistReason
            },
            upcoming, pending, active,
            stats: { totalVisits, completedVisits: pastCount, overstayCount, rejectedCount, unreadNotifs },
            reputationBreakdown: {
                base: 100,
                overstayPenalty: overstayCount * -10,
                rejectionPenalty: rejectedCount * -5,
                completionBonus: Math.min(pastCount * 2, 20),
                current: visitor.reputationScore
            }
        });
    } catch (error) { next(error); }
};

// =========== VISIT REQUESTS ===========

// @desc    Request a new visit (by visitor)
// @route   POST /api/visitor/visits
const requestVisit = async (req, res, next) => {
    try {
        const { hostId, purpose, scheduledIn, scheduledOut, zoneId, zones, notes, idProofFile } = req.body;

        const visitor = await Visitor.findOne({ linkedUserId: req.user._id });
        if (!visitor) return res.status(404).json({ message: 'Visitor profile not found' });
        if (visitor.isBlacklisted) return res.status(403).json({ message: 'Your account is blacklisted', reason: visitor.blacklistReason });

        if (!hostId || !purpose || !scheduledIn || !scheduledOut) {
            return res.status(400).json({ message: 'Host, purpose, scheduled dates are required' });
        }

        const host = await User.findById(hostId).populate('role');
        if (!host) return res.status(404).json({ message: 'Host not found' });

        const otp = generateOTP();
        const qrCode = generateQRCode(Date.now().toString());

        const visit = await Visit.create({
            visitor: visitor._id,
            host: hostId,
            purpose,
            scheduledIn: new Date(scheduledIn),
            scheduledOut: new Date(scheduledOut),
            zones: Array.isArray(zones) ? zones : (zoneId ? [zoneId] : []),
            otp, qrCode,
            status: 'scheduled',
            remarks: notes || '',
            auditTrail: [{
                action: 'visit_requested_by_visitor',
                performedBy: req.user._id,
                details: `Visit self-requested by visitor ${visitor.name}`
            }]
        });

        visitor.visitHistory.push(visit._id);
        await visitor.save();

        // Notify host
        await createNotification({
            recipient: hostId,
            type: 'host_approval',
            message: `Visitor ${visitor.name} (${visitor.company || 'Individual'}) has requested a visit. Purpose: ${purpose}`,
            relatedId: visit._id, relatedModel: 'Visit'
        });

        const populated = await Visit.findById(visit._id)
            .populate('visitor').populate({ path: 'host', select: 'name email' }).populate('zones');

        if (req.app.get('io')) {
            req.app.get('io').emit('new_visit_request', populated);
        }

        await createAuditLog({
            actor: req.user._id, actorName: visitor.name,
            action: 'visitor_request_visit', target: 'Visit', targetId: visit._id,
            details: { hostName: host.name, purpose }, ip: req.ip
        });

        res.status(201).json({
            visit: populated,
            otp, qrCode,
            message: 'Visit request submitted. Your host will be notified.',
            otpNote: 'DEMO: Keep this OTP for check-in verification.'
        });
    } catch (error) { next(error); }
};

// @desc    Get visitor's own visits
// @route   GET /api/visitor/visits
const getMyVisits = async (req, res, next) => {
    try {
        const { status, page = 1, limit = 20 } = req.query;
        const visitor = await Visitor.findOne({ linkedUserId: req.user._id });
        if (!visitor) return res.status(404).json({ message: 'Visitor profile not found' });

        const filter = { visitor: visitor._id };
        if (status) filter.status = status;

        const total = await Visit.countDocuments(filter);
        const visits = await Visit.find(filter)
            .populate({ path: 'host', select: 'name email' })
            .populate('zones')
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit).limit(parseInt(limit));

        res.json({ visits, pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } });
    } catch (error) { next(error); }
};

// @desc    Get single visit details with badge info
// @route   GET /api/visitor/visits/:id
const getMyVisitDetail = async (req, res, next) => {
    try {
        const visitor = await Visitor.findOne({ linkedUserId: req.user._id });
        if (!visitor) return res.status(404).json({ message: 'Visitor profile not found' });

        const visit = await Visit.findOne({ _id: req.params.id, visitor: visitor._id })
            .populate('visitor')
            .populate({ path: 'host', select: 'name email', populate: { path: 'role' } })
            .populate('zones')
            .populate({ path: 'escort', select: 'name email' })
            .populate({ path: 'auditTrail.performedBy', select: 'name email' });

        if (!visit) return res.status(404).json({ message: 'Visit not found' });

        // Get host's employee details for badge
        const hostEmployee = await Employee.findOne({ userId: visit.host._id });

        // Build badge data for approved/checked-in visits
        let badge = null;
        if (['approved', 'checked-in', 'overstayed'].includes(visit.status)) {
            badge = {
                visitorName: visitor.name,
                company: visitor.company || 'Individual',
                hostName: visit.host.name,
                hostDepartment: hostEmployee?.department || 'N/A',
                visitId: visit._id.toString().slice(-8).toUpperCase(),
                qrCode: visit.qrCode,
                otp: visit.otp,
                validFrom: visit.scheduledIn,
                validUntil: visit.scheduledOut,
                allowedZones: visit.zones && visit.zones.length > 0 ? visit.zones.map(z => z.name) : ['Reception Area'],
                category: visitor.reputationScore >= 80 ? 'Regular' : visitor.reputationScore >= 50 ? 'Monitored' : 'Restricted',
                status: visit.status
            };
        }

        // Movement trail (scoped to visit schedule/actual times)
        let movements = [];
        if (visit.actualIn || visit.scheduledIn) {
            const query = { 
                visitorId: visitor._id, 
                timestamp: { $gte: visit.actualIn || visit.scheduledIn } 
            };
            if (visit.actualOut) {
                query.timestamp.$lte = visit.actualOut;
            } else if (visit.scheduledOut) {
                // Generous 24h buffer if they haven't checked out yet
                query.timestamp.$lte = new Date(visit.scheduledOut.getTime() + 24 * 60 * 60 * 1000);
            }
            movements = await DeviceEvent.find(query)
                .populate('zone').sort({ timestamp: -1 }).limit(100);
        }

        res.json({ visit, badge, movements });
    } catch (error) { next(error); }
};

// =========== SELF CHECK-IN / CHECK-OUT ===========

// @desc    Visitor self check-in
// @route   POST /api/visitor/visits/:id/checkin
const selfCheckIn = async (req, res, next) => {
    try {
        const visitor = await Visitor.findOne({ linkedUserId: req.user._id });
        if (!visitor) return res.status(404).json({ message: 'Visitor profile not found' });
        if (visitor.isBlacklisted) return res.status(403).json({ message: 'Cannot check in: your account is blacklisted', reason: visitor.blacklistReason });

        const visit = await Visit.findOne({ _id: req.params.id, visitor: visitor._id }).populate('visitor').populate({ path: 'host', select: 'name email' });
        if (!visit) return res.status(404).json({ message: 'Visit not found' });

        if (visit.status !== 'approved' && visit.status !== 'scheduled') {
            return res.status(400).json({ message: `Cannot check in with visit status: ${visit.status}` });
        }

        // Time window validation
        const now = new Date();
        const earlyWindow = new Date(visit.scheduledIn.getTime() - 30 * 60 * 1000); // 30 min early allowed
        if (now < earlyWindow) {
            return res.status(400).json({ message: 'Too early to check in. You can check in starting 30 minutes before your scheduled time.' });
        }

        visit.actualIn = now;
        visit.status = 'checked-in';
        visit.auditTrail.push({
            action: 'visitor_self_checkin',
            performedBy: req.user._id,
            details: `Visitor ${visitor.name} self-checked-in`
        });
        await visit.save();

        // Create device event for audit
        if (visit.zones && visit.zones.length > 0) {
            await DeviceEvent.create({
                deviceType: 'qr', deviceId: 'VISITOR-SELF-SERVICE',
                visitorId: visitor._id, zone: visit.zones[0]._id, // First assigned zone
                eventType: 'entry', timestamp: now,
                rawPayload: { selfService: true, visitId: visit._id },
                reason: 'Visitor self check-in'
            });
        }

        // Notify host
        await createNotification({
            recipient: visit.host._id,
            type: 'visitor_arrival',
            message: `Visitor ${visitor.name} has self-checked-in for your scheduled visit`,
            relatedId: visit._id, relatedModel: 'Visit'
        });

        await createAuditLog({
            actor: req.user._id, actorName: visitor.name,
            action: 'visitor_self_checkin', target: 'Visit', targetId: visit._id,
            details: { zones: visit.zones?.map(z => z._id).join(', ') }, ip: req.ip
        });

        if (req.app.get('io')) {
            req.app.get('io').emit('visitor_checkin', { visitId: visit._id, visitorName: visitor.name });
        }

        const populated = await Visit.findById(visit._id)
            .populate('visitor').populate({ path: 'host', select: 'name email' }).populate('zones');

        res.json({ visit: populated, message: 'Checked in successfully' });
    } catch (error) { next(error); }
};

// @desc    Visitor self check-out
// @route   POST /api/visitor/visits/:id/checkout
const selfCheckOut = async (req, res, next) => {
    try {
        const visitor = await Visitor.findOne({ linkedUserId: req.user._id });
        if (!visitor) return res.status(404).json({ message: 'Visitor profile not found' });

        const visit = await Visit.findOne({ _id: req.params.id, visitor: visitor._id }).populate('visitor').populate({ path: 'host', select: 'name email' }).populate('zones');
        if (!visit) return res.status(404).json({ message: 'Visit not found' });

        if (!['checked-in', 'approved', 'overstayed'].includes(visit.status)) {
            return res.status(400).json({ message: `Cannot check out with visit status: ${visit.status}` });
        }

        const now = new Date();
        visit.actualOut = now;
        visit.status = 'completed';
        visit.auditTrail.push({
            action: 'visitor_self_checkout',
            performedBy: req.user._id,
            details: `Visitor ${visitor.name} self-checked-out`
        });
        await visit.save();

        // Create device event
        if (visit.zones && visit.zones.length > 0) {
            await DeviceEvent.create({
                deviceType: 'qr', deviceId: 'VISITOR-SELF-SERVICE',
                visitorId: visitor._id, zone: visit.zones[0]._id,
                eventType: 'exit', timestamp: now,
                rawPayload: { selfService: true, visitId: visit._id },
                reason: 'Visitor self check-out'
            });
        }

        // Calculate duration
        const durationMs = visit.actualIn ? now - visit.actualIn : 0;
        const durationHours = Math.floor(durationMs / 3600000);
        const durationMins = Math.floor((durationMs % 3600000) / 60000);

        await createAuditLog({
            actor: req.user._id, actorName: visitor.name,
            action: 'visitor_self_checkout', target: 'Visit', targetId: visit._id,
            details: { duration: `${durationHours}h ${durationMins}m` }, ip: req.ip
        });

        if (req.app.get('io')) {
            req.app.get('io').emit('visitor_checkout', { visitId: visit._id, visitorName: visitor.name });
        }

        res.json({
            visit, message: 'Checked out successfully',
            summary: {
                totalTime: `${durationHours}h ${durationMins}m`,
                checkIn: visit.actualIn, checkOut: now,
                zone: visit.zones?.[0]?.name || 'N/A',
                host: visit.host?.name
            }
        });
    } catch (error) { next(error); }
};

// @desc    Cancel a visit request
// @route   POST /api/visitor/visits/:id/cancel
const cancelVisit = async (req, res, next) => {
    try {
        const visitor = await Visitor.findOne({ linkedUserId: req.user._id });
        if (!visitor) return res.status(404).json({ message: 'Visitor profile not found' });

        const visit = await Visit.findOne({ _id: req.params.id, visitor: visitor._id });
        if (!visit) return res.status(404).json({ message: 'Visit not found' });

        if (!['scheduled', 'approved'].includes(visit.status)) {
            return res.status(400).json({ message: `Cannot cancel visit with status: ${visit.status}` });
        }

        visit.status = 'cancelled';
        visit.auditTrail.push({ action: 'visit_cancelled_by_visitor', performedBy: req.user._id, details: `Cancelled by visitor ${visitor.name}` });
        await visit.save();

        res.json({ message: 'Visit cancelled', visit });
    } catch (error) { next(error); }
};

// =========== PROFILE ===========

// @desc    Get visitor profile
// @route   GET /api/visitor/profile
const getVisitorProfile = async (req, res, next) => {
    try {
        const visitor = await Visitor.findOne({ linkedUserId: req.user._id }).populate('visitHistory');
        if (!visitor) return res.status(404).json({ message: 'Visitor profile not found' });

        const user = await User.findById(req.user._id).populate('role').select('-passwordHash -refreshTokens');

        res.json({ user, visitor });
    } catch (error) { next(error); }
};

// @desc    Update visitor profile
// @route   PUT /api/visitor/profile
const updateVisitorProfile = async (req, res, next) => {
    try {
        const { phone, company, designation, emergencyContact } = req.body;
        const visitor = await Visitor.findOne({ linkedUserId: req.user._id });
        if (!visitor) return res.status(404).json({ message: 'Visitor profile not found' });

        if (phone) visitor.phone = phone;
        if (company !== undefined) visitor.company = company;
        if (designation !== undefined) visitor.designation = designation;
        if (emergencyContact !== undefined) visitor.emergencyContact = emergencyContact;
        await visitor.save();

        await createAuditLog({
            actor: req.user._id, actorName: visitor.name,
            action: 'visitor_update_profile', target: 'Visitor', targetId: visitor._id,
            details: { updatedFields: Object.keys(req.body) }, ip: req.ip
        });

        res.json({ visitor, message: 'Profile updated' });
    } catch (error) { next(error); }
};

// @desc    Change password
// @route   PUT /api/visitor/profile/password
const changeVisitorPassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Current and new password required' });

        const user = await User.findById(req.user._id);
        const isMatch = await require('bcryptjs').compare(currentPassword, user.passwordHash);
        if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect' });

        const salt = await require('bcryptjs').genSalt(12);
        user.passwordHash = await require('bcryptjs').hash(newPassword, salt);
        await user.save();

        res.json({ message: 'Password changed successfully' });
    } catch (error) { next(error); }
};

// @desc    Get searchable hosts for visit request
// @route   GET /api/visitor/hosts
const searchHosts = async (req, res, next) => {
    try {
        const { search } = req.query;
        const filter = { isActive: true };

        const employees = await Employee.find()
            .populate({ path: 'userId', match: filter, select: 'name email isActive', populate: { path: 'role' } });

        let results = employees
            .filter(e => e.userId && e.userId.isActive)
            .map(e => ({
                userId: e.userId._id,
                name: e.userId.name,
                email: e.userId.email,
                department: e.department,
                designation: e.designation,
                role: e.userId.role?.name
            }));

        if (search) {
            const s = search.toLowerCase();
            results = results.filter(r =>
                r.name.toLowerCase().includes(s) ||
                r.department.toLowerCase().includes(s) ||
                r.email.toLowerCase().includes(s)
            );
        }

        res.json(results);
    } catch (error) { next(error); }
};

// @desc    Get visitor notifications
// @route   GET /api/visitor/notifications
const getVisitorNotifications = async (req, res, next) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        const filter = { recipient: req.user._id };
        const total = await Notification.countDocuments(filter);
        const notifications = await Notification.find(filter)
            .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(parseInt(limit));
        const unreadCount = await Notification.countDocuments({ ...filter, isRead: false });
        res.json({ notifications, unreadCount, pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } });
    } catch (error) { next(error); }
};

// @desc    Get available zones for visit request
// @route   GET /api/visitor/zones
const getAvailableZones = async (req, res, next) => {
    try {
        const zones = await AccessZone.find({ isActive: true }).select('name description maxCapacity currentOccupancy');
        res.json(zones);
    } catch (error) { next(error); }
};

module.exports = {
    getVisitorDashboard, requestVisit, getMyVisits, getMyVisitDetail,
    selfCheckIn, selfCheckOut, cancelVisit,
    getVisitorProfile, updateVisitorProfile, changeVisitorPassword,
    searchHosts, getVisitorNotifications, getAvailableZones
};
