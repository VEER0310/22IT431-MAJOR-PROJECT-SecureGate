// Notification service — creates and manages in-app notifications
// Inspired by enterprise access control systems

const Notification = require('../models/Notification');

const createNotification = async ({ recipient, type, message, relatedId, relatedModel }) => {
    try {
        const notification = await Notification.create({
            recipient,
            type,
            message,
            relatedId,
            relatedModel
        });

        // Simulated email/SMS (console log + DB record)
        console.log(`[SIMULATED NOTIFICATION] To: ${recipient} | Type: ${type} | Message: ${message}`);

        return notification;
    } catch (error) {
        console.error('Notification creation error:', error.message);
        return null;
    }
};

const getUnreadCount = async (userId) => {
    return await Notification.countDocuments({ recipient: userId, isRead: false });
};

const markAsRead = async (notificationId) => {
    return await Notification.findByIdAndUpdate(notificationId, { isRead: true }, { new: true });
};

const markAllAsRead = async (userId) => {
    return await Notification.updateMany({ recipient: userId, isRead: false }, { isRead: true });
};

module.exports = { createNotification, getUnreadCount, markAsRead, markAllAsRead };
