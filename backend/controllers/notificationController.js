const Notification = require('../models/Notification');
const { markAsRead, markAllAsRead, getUnreadCount } = require('../services/notificationService');

const getNotifications = async (req, res, next) => {
    try {
        const { page = 1, limit = 20, unreadOnly } = req.query;
        const filter = { recipient: req.user._id };
        if (unreadOnly === 'true') filter.isRead = false;
        const total = await Notification.countDocuments(filter);
        const notifications = await Notification.find(filter)
            .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(parseInt(limit));
        const unreadCount = await getUnreadCount(req.user._id);
        res.json({ notifications, unreadCount, pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } });
    } catch (e) { next(e); }
};

const markRead = async (req, res, next) => {
    try {
        const n = await markAsRead(req.params.id);
        if (!n) return res.status(404).json({ message: 'Notification not found' });
        res.json(n);
    } catch (e) { next(e); }
};

const markAllRead = async (req, res, next) => {
    try {
        await markAllAsRead(req.user._id);
        res.json({ message: 'All notifications marked as read' });
    } catch (e) { next(e); }
};

module.exports = { getNotifications, markRead, markAllRead };
