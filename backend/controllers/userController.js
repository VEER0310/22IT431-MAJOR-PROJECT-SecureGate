const User = require('../models/User');
const Role = require('../models/Role');
const bcrypt = require('bcryptjs');
const { createAuditLog } = require('../utils/auditLogger');

// @desc    Get all users
// @route   GET /api/users
const getUsers = async (req, res, next) => {
    try {
        const { role, isActive, search, page = 1, limit = 20 } = req.query;
        const filter = {};

        if (role) {
            const roleDoc = await Role.findOne({ name: role });
            if (roleDoc) filter.role = roleDoc._id;
        }
        if (isActive !== undefined) filter.isActive = isActive === 'true';
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } }
            ];
        }

        const total = await User.countDocuments(filter);
        const users = await User.find(filter)
            .populate('role')
            .select('-passwordHash -refreshTokens')
            .skip((page - 1) * limit)
            .limit(parseInt(limit))
            .sort({ createdAt: -1 });

        res.json({
            users,
            pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get single user
// @route   GET /api/users/:id
const getUser = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id).populate('role').select('-passwordHash -refreshTokens');
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (error) {
        next(error);
    }
};

// @desc    Create user
// @route   POST /api/users
const createUser = async (req, res, next) => {
    try {
        const { name, email, password, roleName } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Name, email, and password are required' });
        }

        const existing = await User.findOne({ email: email.toLowerCase() });
        if (existing) return res.status(400).json({ message: 'Email already in use' });

        const role = await Role.findOne({ name: roleName || 'Employee' });
        if (!role) return res.status(400).json({ message: 'Invalid role' });

        const salt = await bcrypt.genSalt(12);
        const passwordHash = await bcrypt.hash(password, salt);

        const user = await User.create({ name, email: email.toLowerCase(), passwordHash, role: role._id });
        const populated = await User.findById(user._id).populate('role').select('-passwordHash -refreshTokens');

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'create_user', target: 'User', targetId: user._id,
            details: { email, role: roleName }, ip: req.ip
        });

        res.status(201).json(populated);
    } catch (error) {
        next(error);
    }
};

// @desc    Update user
// @route   PUT /api/users/:id
const updateUser = async (req, res, next) => {
    try {
        const { name, email, roleName, isActive, password } = req.body;
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (name) user.name = name;
        if (email) user.email = email.toLowerCase();
        if (isActive !== undefined) user.isActive = isActive;
        if (roleName) {
            const role = await Role.findOne({ name: roleName });
            if (role) user.role = role._id;
        }
        if (password) {
            const salt = await bcrypt.genSalt(12);
            user.passwordHash = await bcrypt.hash(password, salt);
        }

        await user.save();
        const populated = await User.findById(user._id).populate('role').select('-passwordHash -refreshTokens');

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'update_user', target: 'User', targetId: user._id,
            details: { updatedFields: Object.keys(req.body) }, ip: req.ip
        });

        res.json(populated);
    } catch (error) {
        next(error);
    }
};

// @desc    Delete (deactivate) user
// @route   DELETE /api/users/:id
const deleteUser = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.isActive = false;
        await user.save();

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'deactivate_user', target: 'User', targetId: user._id,
            details: { email: user.email }, ip: req.ip
        });

        res.json({ message: 'User deactivated successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Get all roles
// @route   GET /api/users/roles
const getRoles = async (req, res, next) => {
    try {
        const roles = await Role.find().sort({ name: 1 });
        res.json(roles);
    } catch (error) {
        next(error);
    }
};

module.exports = { getUsers, getUser, createUser, updateUser, deleteUser, getRoles };
