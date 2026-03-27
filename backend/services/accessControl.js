// Access control service — validates zone access, anti-passback logic
// Inspired by enterprise access control systems

const DeviceEvent = require('../models/DeviceEvent');
const AccessZone = require('../models/AccessZone');
const AccessPolicy = require('../models/AccessPolicy');
const Employee = require('../models/Employee');
const Notification = require('../models/Notification');

// Check if user has access to a zone at the current time
const validateAccess = async (userId, zoneId) => {
    try {
        const zone = await AccessZone.findById(zoneId).populate('allowedRoles');
        if (!zone || !zone.isActive) {
            return { allowed: false, reason: 'Zone not found or inactive' };
        }

        const employee = await Employee.findOne({ userId }).populate({
            path: 'userId',
            populate: { path: 'role' }
        });

        if (!employee) {
            return { allowed: false, reason: 'Employee record not found' };
        }

        const userRole = employee.userId.role;

        // Check if user role is allowed in zone
        const roleAllowed = zone.allowedRoles.some(r => r._id.toString() === userRole._id.toString());
        if (!roleAllowed && userRole.name !== 'Super Admin') {
            return { allowed: false, reason: 'Role not authorized for this zone' };
        }

        // Check time restrictions
        if (zone.timeRestrictions && zone.timeRestrictions.enabled) {
            const now = new Date();
            const currentDay = now.getDay();
            const currentTime = now.toTimeString().slice(0, 5);

            if (zone.timeRestrictions.daysAllowed && zone.timeRestrictions.daysAllowed.length > 0) {
                if (!zone.timeRestrictions.daysAllowed.includes(currentDay)) {
                    return { allowed: false, reason: 'Access not allowed on this day' };
                }
            }

            if (zone.timeRestrictions.startTime && zone.timeRestrictions.endTime) {
                if (currentTime < zone.timeRestrictions.startTime || currentTime > zone.timeRestrictions.endTime) {
                    return { allowed: false, reason: 'Access not allowed at this time' };
                }
            }
        }

        // Check access policies
        const policies = await AccessPolicy.find({ zone: zoneId, isActive: true });
        if (policies.length > 0) {
            const now = new Date();
            const currentDay = now.getDay();
            const currentTime = now.toTimeString().slice(0, 5);

            const hasValidPolicy = policies.some(policy => {
                const roleMatch = policy.roles.some(r => r.toString() === userRole._id.toString());
                const dayMatch = policy.daysAllowed.includes(currentDay);
                const timeMatch = currentTime >= policy.timeFrom && currentTime <= policy.timeTo;
                return roleMatch && dayMatch && timeMatch;
            });

            if (!hasValidPolicy && userRole.name !== 'Super Admin') {
                return { allowed: false, reason: 'No valid access policy for current time/role' };
            }
        }

        // Check employee's assigned zones
        if (employee.accessZones && employee.accessZones.length > 0) {
            const hasZoneAccess = employee.accessZones.some(z => z.toString() === zoneId.toString());
            if (!hasZoneAccess && userRole.name !== 'Super Admin') {
                return { allowed: false, reason: 'Zone not assigned to employee' };
            }
        }

        return { allowed: true, reason: 'Access granted' };
    } catch (error) {
        console.error('Access validation error:', error.message);
        return { allowed: false, reason: 'System error during validation' };
    }
};

// Check if visitor has access to a zone based on active visits
const validateVisitorAccess = async (visitorId, zoneId) => {
    try {
        const zone = await AccessZone.findById(zoneId);
        if (!zone || !zone.isActive) {
            return { allowed: false, reason: 'Zone not found or inactive' };
        }

        const Visit = require('../models/Visit'); // Require here to avoid circular dependencies if any
        const now = new Date();

        // Find an active visit
        const activeVisit = await Visit.findOne({
            visitor: visitorId,
            status: { $in: ['checked-in', 'approved', 'overstayed'] },
            scheduledIn: { $lte: new Date(now.getTime() + 30 * 60000) }, // allow 30 min early
            scheduledOut: { $gte: new Date(now.getTime() - 60 * 60000) } // allow up to 1 hr overstay logic
        });

        if (!activeVisit) {
            return { allowed: false, reason: 'No active or valid visit found for current time' };
        }

        // Zone validation: allow if ANY visit zones match OR if it's a common area
        const isAssignedZone = activeVisit.zones && activeVisit.zones.some(z => z.toString() === zoneId.toString());
        const isCommonZone = zone.name === 'Main Gate' || zone.name === 'Reception Area';

        if (!isAssignedZone && !isCommonZone) {
            return { allowed: false, reason: `Visitor not allowed in zone: ${zone.name}` };
        }

        return { allowed: true, reason: 'Visitor access granted' };
    } catch (error) {
        console.error('Visitor access validation error:', error.message);
        return { allowed: false, reason: 'System error during visitor validation' };
    }
};

// Anti-passback check — cannot enter twice without exit
const checkAntiPassback = async (userId, zoneId, eventType) => {
    try {
        // Find the last event for this user in this zone
        const lastEvent = await DeviceEvent.findOne({
            userId,
            zone: zoneId,
            eventType: { $in: ['entry', 'exit'] }
        }).sort({ timestamp: -1 });

        if (!lastEvent) {
            // No previous events — allow entry, deny exit
            return eventType === 'entry' ? { allowed: true } : { allowed: false, reason: 'No entry record found for exit' };
        }

        if (eventType === 'entry' && lastEvent.eventType === 'entry') {
            return { allowed: false, reason: 'Anti-passback violation: already inside, must exit first' };
        }

        if (eventType === 'exit' && lastEvent.eventType === 'exit') {
            return { allowed: false, reason: 'Anti-passback violation: already outside, must enter first' };
        }

        return { allowed: true };
    } catch (error) {
        console.error('Anti-passback check error:', error.message);
        return { allowed: true }; // Fail open in case of error
    }
};

// Anti-passback for visitors
const checkVisitorAntiPassback = async (visitorId, zoneId, eventType) => {
    try {
        const lastEvent = await DeviceEvent.findOne({
            visitorId,
            zone: zoneId,
            eventType: { $in: ['entry', 'exit'] }
        }).sort({ timestamp: -1 });

        if (!lastEvent) {
            return eventType === 'entry' ? { allowed: true } : { allowed: false, reason: 'No entry record found for exit' };
        }

        if (eventType === 'entry' && lastEvent.eventType === 'entry') {
            return { allowed: false, reason: 'Anti-passback violation: visitor already inside' };
        }

        if (eventType === 'exit' && lastEvent.eventType === 'exit') {
            return { allowed: false, reason: 'Anti-passback violation: visitor already outside' };
        }

        return { allowed: true };
    } catch (error) {
        console.error('Visitor anti-passback check error:', error.message);
        return { allowed: true };
    }
};

module.exports = { validateAccess, validateVisitorAccess, checkAntiPassback, checkVisitorAntiPassback };
