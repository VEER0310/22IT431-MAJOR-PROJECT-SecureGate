const Visitor = require('../models/Visitor');
const Visit = require('../models/Visit');
const { createAuditLog } = require('../utils/auditLogger');
const { generateOTP, generateQRCode, isBlacklisted } = require('../services/visitorService');
const { createNotification } = require('../services/notificationService');
const { getScopeFilter } = require('../utils/scopeFilter');

// ========== VISITORS ==========

// @desc    Get all visitors
// @route   GET /api/visitors
const getVisitors = async (req, res, next) => {
    try {
        const { search, isBlacklisted: blacklisted, page = 1, limit = 20 } = req.query;
        const filter = {};
        if (blacklisted !== undefined) filter.isBlacklisted = blacklisted === 'true';
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: 'i' } },
                { phone: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
                { company: { $regex: search, $options: 'i' } }
            ];
        }

        const scopeFilter = getScopeFilter(req.user, 'visitors');
        Object.assign(filter, scopeFilter);

        const total = await Visitor.countDocuments(filter);
        const visitors = await Visitor.find(filter)
            .skip((page - 1) * limit)
            .limit(parseInt(limit))
            .sort({ createdAt: -1 });

        res.json({ visitors, pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } });
    } catch (error) {
        next(error);
    }
};

// @desc    Get single visitor
// @route   GET /api/visitors/:id
const getVisitor = async (req, res, next) => {
    try {
        const visitor = await Visitor.findById(req.params.id).populate('visitHistory');
        if (!visitor) return res.status(404).json({ message: 'Visitor not found' });
        res.json(visitor);
    } catch (error) {
        next(error);
    }
};

// @desc    Create visitor
// @route   POST /api/visitors
const createVisitor = async (req, res, next) => {
    try {
        const { name, phone, email, company, idType, idNumber } = req.body;
        if (!name || !phone) return res.status(400).json({ message: 'Name and phone are required' });

        const visitor = await Visitor.create({ name, phone, email, company, idType, idNumber });

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'create_visitor', target: 'Visitor', targetId: visitor._id,
            details: { name, phone }, ip: req.ip
        });

        res.status(201).json(visitor);
    } catch (error) {
        next(error);
    }
};

// @desc    Update visitor
// @route   PUT /api/visitors/:id
const updateVisitor = async (req, res, next) => {
    try {
        const visitor = await Visitor.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!visitor) return res.status(404).json({ message: 'Visitor not found' });

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'update_visitor', target: 'Visitor', targetId: visitor._id,
            details: { updatedFields: Object.keys(req.body) }, ip: req.ip
        });

        res.json(visitor);
    } catch (error) {
        next(error);
    }
};

// @desc    Blacklist/unblacklist visitor
// @route   PUT /api/visitors/:id/blacklist
const toggleBlacklist = async (req, res, next) => {
    try {
        const visitor = await Visitor.findById(req.params.id);
        if (!visitor) return res.status(404).json({ message: 'Visitor not found' });

        visitor.isBlacklisted = !visitor.isBlacklisted;
        visitor.blacklistReason = req.body.reason || '';
        await visitor.save();

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: visitor.isBlacklisted ? 'blacklist_visitor' : 'unblacklist_visitor',
            target: 'Visitor', targetId: visitor._id,
            details: { name: visitor.name, reason: req.body.reason }, ip: req.ip
        });

        res.json(visitor);
    } catch (error) {
        next(error);
    }
};

// ========== VISITS ==========

// @desc    Get all visits
// @route   GET /api/visits
const getVisits = async (req, res, next) => {
    try {
        const { status, hostId, date, page = 1, limit = 20 } = req.query;
        const filter = {};
        if (status) filter.status = status;
        if (hostId) filter.host = hostId;
        if (date) {
            const dateStart = new Date(date);
            const dateEnd = new Date(date);
            dateEnd.setDate(dateEnd.getDate() + 1);
            filter.scheduledIn = { $gte: dateStart, $lt: dateEnd };
        }

        const scopeFilter = getScopeFilter(req.user, 'visits');
        Object.assign(filter, scopeFilter);

        const total = await Visit.countDocuments(filter);
        const visits = await Visit.find(filter)
            .populate('visitor')
            .populate({ path: 'host', select: 'name email' })
            .populate('zones')
            .populate({ path: 'escort', select: 'name email' })
            .skip((page - 1) * limit)
            .limit(parseInt(limit))
            .sort({ createdAt: -1 });

        res.json({ visits, pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } });
    } catch (error) {
        next(error);
    }
};

// @desc    Get single visit
// @route   GET /api/visits/:id
const getVisit = async (req, res, next) => {
    try {
        const visit = await Visit.findById(req.params.id)
            .populate('visitor')
            .populate({ path: 'host', select: 'name email', populate: { path: 'role' } })
            .populate('zones')
            .populate({ path: 'escort', select: 'name email' })
            .populate({ path: 'auditTrail.performedBy', select: 'name email' });
        if (!visit) return res.status(404).json({ message: 'Visit not found' });

        // Movement trail scope
        let movements = [];
        if (visit.actualIn || visit.scheduledIn) {
            const query = { 
                visitorId: visit.visitor._id, 
                timestamp: { $gte: visit.actualIn || visit.scheduledIn } 
            };
            if (visit.actualOut) {
                query.timestamp.$lte = visit.actualOut;
            } else if (visit.scheduledOut) {
                query.timestamp.$lte = new Date(visit.scheduledOut.getTime() + 24 * 60 * 60 * 1000); // 24h buffer
            }
            // Require DeviceEvent model inside function or at top level if defined
            const DeviceEvent = require('../models/DeviceEvent');
            movements = await DeviceEvent.find(query)
                .populate('zone').sort({ timestamp: -1 }).limit(100);
        }

        res.json({ ...visit.toObject(), movements });
    } catch (error) {
        next(error);
    }
};

// @desc    Pre-register visit (by host)
// @route   POST /api/visits
const createVisit = async (req, res, next) => {
    try {
        const { visitorId, visitorData, purpose, scheduledIn, scheduledOut, zones, escort } = req.body;

        let visitor;
        if (visitorId) {
            visitor = await Visitor.findById(visitorId);
            if (!visitor) return res.status(404).json({ message: 'Visitor not found' });
        } else if (visitorData) {
            if (!visitorData.name || !visitorData.phone) {
                return res.status(400).json({ message: 'Visitor name and phone are required' });
            }
            // Check existing visitor by phone
            visitor = await Visitor.findOne({ phone: visitorData.phone });
            if (!visitor) {
                visitor = await Visitor.create(visitorData);
            }
        } else {
            return res.status(400).json({ message: 'Visitor ID or visitor data is required' });
        }

        // Check blacklist
        if (visitor.isBlacklisted) {
            return res.status(403).json({
                message: 'Visitor is blacklisted and cannot be registered',
                reason: visitor.blacklistReason
            });
        }

        const visit = await Visit.create({
            visitor: visitor._id,
            host: req.user._id,
            purpose,
            scheduledIn: new Date(scheduledIn),
            scheduledOut: new Date(scheduledOut),
            zones: Array.isArray(zones) ? zones : (zones ? [zones] : []),
            escort,
            otp: generateOTP(),
            qrCode: generateQRCode(Date.now().toString()),
            status: 'scheduled',
            auditTrail: [{
                action: 'visit_created',
                performedBy: req.user._id,
                details: `Visit pre-registered by ${req.user.name}`
            }]
        });

        // Add visit to visitor's history
        visitor.visitHistory.push(visit._id);
        await visitor.save();

        const populated = await Visit.findById(visit._id)
            .populate('visitor')
            .populate({ path: 'host', select: 'name email' })
            .populate('zones');

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'create_visit', target: 'Visit', targetId: visit._id,
            details: { visitorName: visitor.name, purpose }, ip: req.ip
        });

        // Emit socket event
        if (req.app.get('io')) {
            req.app.get('io').emit('new_visit', populated);
        }

        res.status(201).json(populated);
    } catch (error) {
        next(error);
    }
};

// @desc    Check in visitor (at reception)
// @route   PUT /api/visits/:id/checkin
const checkInVisitor = async (req, res, next) => {
    try {
        const visit = await Visit.findById(req.params.id).populate('visitor').populate({ path: 'host', select: 'name email' });
        if (!visit) return res.status(404).json({ message: 'Visit not found' });

        // Check blacklist
        if (visit.visitor.isBlacklisted) {
            return res.status(403).json({
                message: 'Cannot check in: Visitor is blacklisted',
                reason: visit.visitor.blacklistReason
            });
        }

        if (visit.status !== 'scheduled' && visit.status !== 'approved') {
            return res.status(400).json({ message: `Cannot check in visit with status: ${visit.status}` });
        }

        visit.actualIn = new Date();
        visit.status = 'checked-in';
        visit.auditTrail.push({
            action: 'visitor_checked_in',
            performedBy: req.user._id,
            details: `Visitor checked in by ${req.user.name}`
        });
        await visit.save();

        // Notify host
        await createNotification({
            recipient: visit.host._id,
            type: 'visitor_arrival',
            message: `Visitor ${visit.visitor.name} has arrived and checked in`,
            relatedId: visit._id,
            relatedModel: 'Visit'
        });

        // Notify visitor if they have a portal account
        if (visit.visitor.linkedUserId) {
            await createNotification({
                recipient: visit.visitor.linkedUserId,
                type: 'info',
                message: `You have successfully checked in at the reception. Welcome!`,
                relatedId: visit._id,
                relatedModel: 'Visit'
            });
        }
        // Additional notification for visitor upon check-in
        if (visit.visitor.linkedUserId) {
            await createNotification({
                recipient: visit.visitor.linkedUserId,
                type: 'info',
                message: `Your visit with ${visit.host.name} has been successfully checked in.`,
                relatedId: visit._id,
                relatedModel: 'Visit'
            });
        }

        const populated = await Visit.findById(visit._id)
            .populate('visitor')
            .populate({ path: 'host', select: 'name email' })
            .populate('zones');

        if (req.app.get('io')) {
            req.app.get('io').emit('visitor_checkin', populated);
        }

        res.json(populated);
    } catch (error) {
        next(error);
    }
};

// @desc    Approve/Reject visit (by host)
// @route   PUT /api/visits/:id/approve
const approveVisit = async (req, res, next) => {
    try {
        const { approved, remarks, zones } = req.body;
        const visit = await Visit.findById(req.params.id).populate('visitor');
        if (!visit) return res.status(404).json({ message: 'Visit not found' });

        if (visit.host.toString() !== req.user._id.toString() && visit.delegatedTo?.toString() !== req.user._id.toString() && !['Super Admin', 'Admin', 'HR', 'Receptionist', 'Security'].includes(req.user.role?.name)) {
            return res.status(403).json({ message: 'Only the assigned host, delegated host, or assigned administrative roles can approve this visit' });
        }

        if (visit.status !== 'checked-in' && visit.status !== 'scheduled') {
            return res.status(400).json({ message: `Cannot approve/reject visit with status: ${visit.status}` });
        }

        visit.status = approved ? 'approved' : 'rejected';
        if (remarks) visit.remarks = remarks;
        if (approved && zones) visit.zones = Array.isArray(zones) ? zones : [zones]; // Assign specific zones upon approval
        visit.auditTrail.push({
            action: approved ? 'visit_approved' : 'visit_rejected',
            performedBy: req.user._id,
            details: `Visit ${approved ? 'approved' : 'rejected'} by ${req.user.name}${remarks ? ': ' + remarks : ''}`
        });
        await visit.save();

        // Notify receptionist
        await createNotification({
            recipient: null, // Will be sent to role
            type: approved ? 'host_approval' : 'host_rejection',
            message: `Host ${req.user.name} has ${approved ? 'approved' : 'rejected'} visitor ${visit.visitor.name}`,
            relatedId: visit._id,
            relatedModel: 'Visit'
        });

        // Notify visitor directly in their portal context
        if (visit.visitor.linkedUserId) {
            await createNotification({
                recipient: visit.visitor.linkedUserId,
                type: approved ? 'info' : 'unauthorized_access',
                message: `Your visit with ${req.user.name} has been ${approved ? 'approved' : 'rejected'}.${remarks ? ' Remark: ' + remarks : ''}`,
                relatedId: visit._id,
                relatedModel: 'Visit'
            });
        }

        const populated = await Visit.findById(visit._id)
            .populate('visitor')
            .populate({ path: 'host', select: 'name email' })
            .populate('zones');

        if (req.app.get('io')) {
            req.app.get('io').emit('visit_approval', populated);
        }

        res.json(populated);
    } catch (error) {
        next(error);
    }
};

// @desc    Check out visitor
// @route   PUT /api/visits/:id/checkout
const checkOutVisitor = async (req, res, next) => {
    try {
        const visit = await Visit.findById(req.params.id).populate('visitor');
        if (!visit) return res.status(404).json({ message: 'Visit not found' });

        if (!['checked-in', 'approved', 'overstayed'].includes(visit.status)) {
            return res.status(400).json({ message: `Cannot check out visit with status: ${visit.status}` });
        }

        visit.actualOut = new Date();
        visit.status = 'completed';
        visit.auditTrail.push({
            action: 'visitor_checked_out',
            performedBy: req.user._id,
            details: `Visitor checked out by ${req.user.name}`
        });
        await visit.save();

        const populated = await Visit.findById(visit._id)
            .populate('visitor')
            .populate({ path: 'host', select: 'name email' })
            .populate('zones');

        if (req.app.get('io')) {
            req.app.get('io').emit('visitor_checkout', populated);
        }

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'visitor_checkout', target: 'Visit', targetId: visit._id,
            details: { visitorName: visit.visitor.name }, ip: req.ip
        });

        res.json(populated);
    } catch (error) {
        next(error);
    }
};

// @desc    Get currently inside visitors
// @route   GET /api/visits/inside
const getVisitorsInside = async (req, res, next) => {
    try {
        const visits = await Visit.find({
            status: { $in: ['checked-in', 'approved', 'overstayed'] }
        })
            .populate('visitor')
            .populate({ path: 'host', select: 'name email' })
            .populate('zones')
            .sort({ actualIn: -1 });

        res.json(visits);
    } catch (error) {
        next(error);
    }
};

// @desc    Delegate visit host
// @route   PUT /api/visits/:id/delegate
const delegateVisit = async (req, res, next) => {
    try {
        const { delegateToId } = req.body;
        if (!delegateToId) return res.status(400).json({ message: 'Delegate user ID is required' });

        const visit = await Visit.findById(req.params.id)
            .populate('visitor')
            .populate({ path: 'host', select: 'name email' });
        
        if (!visit) return res.status(404).json({ message: 'Visit not found' });

        // Ensure only the current host or an Admin can delegate
        if (visit.host._id.toString() !== req.user._id.toString() && !['Super Admin', 'Admin', 'HR'].includes(req.user.role?.name)) {
            return res.status(403).json({ message: 'Only the current host or an Admin can delegate this visit' });
        }

        const newHost = await require('../models/User').findById(delegateToId).populate('role');
        if (!newHost) return res.status(404).json({ message: 'Target delegate user not found' });

        visit.delegatedTo = delegateToId; // Keep a record of delegation
        const oldHostName = visit.host.name;
        visit.host = delegateToId; // Switch physical host to the new user

        visit.auditTrail.push({
            action: 'visit_delegated',
            performedBy: req.user._id,
            details: `Visit delegated from ${oldHostName} to ${newHost.name} by ${req.user.name}`
        });

        await visit.save();

        // Notify new host
        await require('../services/notificationService').createNotification({
            recipient: newHost._id,
            type: 'info',
            message: `You have been delegated as the host for visitor ${visit.visitor.name} by ${req.user.name}`,
            relatedId: visit._id,
            relatedModel: 'Visit'
        });

        // Notify visitor if they have a portal account
        if (visit.visitor.linkedUserId) {
            await require('../services/notificationService').createNotification({
                recipient: visit.visitor.linkedUserId,
                type: 'info',
                message: `Your visit host has been updated to ${newHost.name} (${newHost.email}).`,
                relatedId: visit._id,
                relatedModel: 'Visit'
            });
        }

        const populated = await Visit.findById(visit._id)
            .populate('visitor')
            .populate({ path: 'host', select: 'name email' })
            .populate('zones');

        if (req.app.get('io')) {
            req.app.get('io').emit('visit_updated', populated);
        }

        res.json(populated);
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getVisitors, getVisitor, createVisitor, updateVisitor, toggleBlacklist,
    getVisits, getVisit, createVisit, checkInVisitor, approveVisit, checkOutVisitor, getVisitorsInside, delegateVisit
};
