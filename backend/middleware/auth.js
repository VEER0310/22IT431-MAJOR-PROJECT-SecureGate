const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Verify JWT token middleware
const protect = async (req, res, next) => {
    try {
        let token;
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            return res.status(401).json({ message: 'Not authorized, no token provided' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).populate('role').select('-passwordHash');

        if (!user) {
            return res.status(401).json({ message: 'Not authorized, user not found' });
        }

        if (!user.isActive) {
            return res.status(401).json({ message: 'Account has been deactivated' });
        }

        req.user = user;
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Token expired', expired: true });
        }
        return res.status(401).json({ message: 'Not authorized, token invalid' });
    }
};

// Role-based authorization middleware
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const userRole = req.user.role.name;
        if (!roles.includes(userRole)) {
            return res.status(403).json({
                message: `Role '${userRole}' is not authorized to access this resource`
            });
        }
        next();
    };
};

// Permission-based authorization
const hasPermission = (...permissions) => {
    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const userPermissions = req.user.role.permissions || [];
        const hasAll = permissions.every(p => userPermissions.includes(p));

        if (!hasAll && req.user.role.name !== 'Super Admin') {
            return res.status(403).json({ message: 'Insufficient permissions' });
        }
        next();
    };
};

module.exports = { protect, authorize, hasPermission };
