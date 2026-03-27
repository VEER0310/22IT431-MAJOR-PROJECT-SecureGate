const AuditLog = require('../models/AuditLog');
const { getScopeFilter } = require('../utils/scopeFilter');

const getAuditLogs = async (req, res, next) => {
    try {
        const { actor, action, target, from, to, page = 1, limit = 50 } = req.query;
        const filter = {};
        if (actor) filter.actor = actor;
        if (action) filter.action = { $regex: action, $options: 'i' };
        if (target) filter.target = target;
        if (from || to) {
            filter.timestamp = {};
            if (from) filter.timestamp.$gte = new Date(from);
            if (to) filter.timestamp.$lte = new Date(to);
        }

        // Data scoping using central helper
        const scopeFilter = getScopeFilter(req.user, 'audit');
        Object.assign(filter, scopeFilter);

        const total = await AuditLog.countDocuments(filter);
        const logs = await AuditLog.find(filter)
            .populate({ path: 'actor', select: 'name email' })
            .sort({ timestamp: -1 })
            .skip((page - 1) * limit).limit(parseInt(limit));
        res.json({ logs, pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } });
    } catch (e) { next(e); }
};

module.exports = { getAuditLogs };
