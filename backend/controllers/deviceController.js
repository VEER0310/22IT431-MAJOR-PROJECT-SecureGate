const DeviceEvent = require('../models/DeviceEvent');
const { validateAccess, validateVisitorAccess, checkAntiPassback, checkVisitorAntiPassback } = require('../services/accessControl');
const { processAttendanceEvent } = require('../services/attendanceService');
const { createNotification } = require('../services/notificationService');
const { createAuditLog } = require('../utils/auditLogger');
const { getScopeFilter } = require('../utils/scopeFilter');
const Visit = require('../models/Visit');
const Visitor = require('../models/Visitor');
const User = require('../models/User');

const simulateEvent = async (req, res, next) => {
    try {
        const { deviceType, deviceId, userId, visitorId, zoneId, eventType } = req.body;
        if (!deviceType || !deviceId || !zoneId || !eventType) {
            return res.status(400).json({ message: 'deviceType, deviceId, zoneId, and eventType are required' });
        }
        if (!userId && !visitorId) {
            return res.status(400).json({ message: 'Either userId or visitorId is required' });
        }

        // Logical Scoping Check
        const role = req.user.role?.name;
        if (role === 'Employee') {
            if (userId && userId.toString() !== req.user._id.toString()) {
                return res.status(403).json({ message: 'Employees can only simulate their own events' });
            }
            if (visitorId) {
                const visit = await Visit.findOne({ 
                    visitor: visitorId, 
                    host: req.user._id, 
                    status: { $in: ['checked-in', 'approved'] } 
                });
                if (!visit) {
                    return res.status(403).json({ message: 'Employees can only simulate events for visitors they are currently hosting' });
                }
            }
        } else if (role === 'Visitor') {
            const visitor = await Visitor.findOne({ linkedUserId: req.user._id });
            if (!visitor || (visitorId && visitorId.toString() !== visitor._id.toString())) {
                return res.status(403).json({ message: 'Visitors can only simulate their own events' });
            }
            if (userId) {
                return res.status(403).json({ message: 'Visitors cannot simulate employee events' });
            }
        } else if (['Admin', 'Security', 'Receptionist', 'HR'].includes(role)) {
            // Can simulate for anyone except Super Admin (optional layer of sanity)
            if (userId) {
                const targetUser = await User.findById(userId).populate('role');
                if (targetUser?.role?.name === 'Super Admin' && role !== 'Super Admin') {
                    return res.status(403).json({ message: 'Only Super Admins can simulate Super Admin events' });
                }
            }
        }

        let accessResult = { allowed: true, reason: 'Access granted' };

        if (userId) {
            accessResult = await validateAccess(userId, zoneId);
            if (accessResult.allowed && (eventType === 'entry' || eventType === 'exit')) {
                const apb = await checkAntiPassback(userId, zoneId, eventType);
                if (!apb.allowed) accessResult = { allowed: false, reason: apb.reason };
            }
        } else if (visitorId) {
            accessResult = await validateVisitorAccess(visitorId, zoneId);
            if (accessResult.allowed && (eventType === 'entry' || eventType === 'exit')) {
                const apb = await checkVisitorAntiPassback(visitorId, zoneId, eventType);
                if (!apb.allowed) accessResult = { allowed: false, reason: apb.reason };
            }
        }

        const finalEventType = accessResult.allowed ? eventType : 'denied';
        const deviceEvent = await DeviceEvent.create({
            deviceType, deviceId,
            userId: userId || undefined, visitorId: visitorId || undefined,
            zone: zoneId, eventType: finalEventType, timestamp: new Date(),
            rawPayload: req.body, reason: accessResult.reason,
            isAntiPassbackViolation: !!(accessResult.reason && accessResult.reason.includes('Anti-passback'))
        });

        const populated = await DeviceEvent.findById(deviceEvent._id)
            .populate({ path: 'userId', select: 'name email' })
            .populate({ path: 'visitorId', select: 'name phone' })
            .populate('zone');

        if (userId && accessResult.allowed) {
            await processAttendanceEvent(userId, eventType, new Date());
        }

        if (!accessResult.allowed) {
            await createNotification({
                recipient: null, type: 'unauthorized_access',
                message: `Access denied: ${accessResult.reason}. Device: ${deviceType}`,
                relatedId: deviceEvent._id, relatedModel: 'DeviceEvent'
            });
        }

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: `device_event_${finalEventType}`, target: 'DeviceEvent', targetId: deviceEvent._id,
            details: { deviceType, eventType: finalEventType, reason: accessResult.reason }, ip: req.ip
        });

        if (req.app.get('io')) {
            req.app.get('io').emit('device_event', populated);
            if (!accessResult.allowed) req.app.get('io').emit('access_denied', populated);
        }

        res.status(201).json({ event: populated, accessGranted: accessResult.allowed, reason: accessResult.reason });
    } catch (error) { next(error); }
};

const getDeviceEvents = async (req, res, next) => {
    try {
        const { deviceType, eventType, zoneId, userId, page = 1, limit = 50, from, to } = req.query;
        const filter = {};
        if (deviceType) filter.deviceType = deviceType;
        if (eventType) filter.eventType = eventType;
        if (zoneId) filter.zone = zoneId;
        if (userId) filter.userId = userId;
        if (from || to) {
            filter.timestamp = {};
            if (from) filter.timestamp.$gte = new Date(from);
            if (to) filter.timestamp.$lte = new Date(to);
        }

        const scopeFilter = getScopeFilter(req.user, 'devices');
        Object.assign(filter, scopeFilter);

        const total = await DeviceEvent.countDocuments(filter);
        const events = await DeviceEvent.find(filter)
            .populate({ path: 'userId', select: 'name email' })
            .populate({ path: 'visitorId', select: 'name phone' })
            .populate('zone')
            .skip((page - 1) * limit).limit(parseInt(limit)).sort({ timestamp: -1 });
        res.json({ events, pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } });
    } catch (error) { next(error); }
};

const getEmployeesInside = async (req, res, next) => {
    try {
        const pipeline = [
            { $match: { userId: { $exists: true, $ne: null }, eventType: { $in: ['entry', 'exit'] } } },
            { $sort: { timestamp: -1 } },
            { $group: { _id: '$userId', lastEvent: { $first: '$$ROOT' } } },
            { $match: { 'lastEvent.eventType': 'entry' } },
            { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
            { $unwind: '$user' },
            { $lookup: { from: 'accesszones', localField: 'lastEvent.zone', foreignField: '_id', as: 'zone' } },
            { $unwind: { path: '$zone', preserveNullAndEmptyArrays: true } },
            { $project: { user: { name: 1, email: 1 }, zone: { name: 1 }, lastEvent: { timestamp: 1, deviceType: 1 } } }
        ];
        const insideEmployees = await DeviceEvent.aggregate(pipeline);
        res.json(insideEmployees);
    } catch (error) { next(error); }
};

module.exports = { simulateEvent, getDeviceEvents, getEmployeesInside };
