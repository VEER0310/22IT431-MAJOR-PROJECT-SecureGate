const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Role = require('../models/Role');
const { createAuditLog } = require('../utils/auditLogger');

// Generate access token (15 min)
const generateAccessToken = (user) => {
    return jwt.sign(
        { id: user._id, role: user.role.name || user.role },
        process.env.JWT_SECRET,
        { expiresIn: '15m' }
    );
};

// Generate refresh token (7 days)
const generateRefreshToken = (user) => {
    return jwt.sign(
        { id: user._id },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: '7d' }
    );
};

// @desc    Login user
// @route   POST /api/auth/login
const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const user = await User.findOne({ email: email.toLowerCase() }).populate('role');
        if (!user) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        if (!user.isActive) {
            return res.status(401).json({ message: 'Account has been deactivated' });
        }

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        // Store refresh token
        user.refreshTokens.push({
            token: refreshToken,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        });
        user.lastLogin = new Date();
        await user.save();

        await createAuditLog({
            actor: user._id,
            actorName: user.name,
            action: 'user_login',
            target: 'User',
            targetId: user._id,
            details: { email: user.email },
            ip: req.ip
        });

        res.json({
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isActive: user.isActive,
                lastLogin: user.lastLogin
            },
            accessToken,
            refreshToken
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Register new user
// @route   POST /api/auth/register
const register = async (req, res, next) => {
    try {
        const { name, email, password, roleName } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Name, email, and password are required' });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({ message: 'User with this email already exists' });
        }

        const role = await Role.findOne({ name: roleName || 'Employee' });
        if (!role) {
            return res.status(400).json({ message: 'Invalid role specified' });
        }

        const salt = await bcrypt.genSalt(12);
        const passwordHash = await bcrypt.hash(password, salt);

        const user = await User.create({
            name,
            email: email.toLowerCase(),
            passwordHash,
            role: role._id
        });

        const populatedUser = await User.findById(user._id).populate('role').select('-passwordHash');

        await createAuditLog({
            actor: user._id,
            actorName: user.name,
            action: 'user_register',
            target: 'User',
            targetId: user._id,
            details: { email: user.email, role: role.name },
            ip: req.ip
        });

        res.status(201).json({
            user: populatedUser,
            message: 'User registered successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Refresh access token
// @route   POST /api/auth/refresh
const refreshToken = async (req, res, next) => {
    try {
        const { refreshToken: token } = req.body;

        if (!token) {
            return res.status(400).json({ message: 'Refresh token is required' });
        }

        const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
        const user = await User.findById(decoded.id).populate('role');

        if (!user) {
            return res.status(401).json({ message: 'User not found' });
        }

        // Verify refresh token exists in user's tokens
        const tokenExists = user.refreshTokens.some(t => t.token === token);
        if (!tokenExists) {
            return res.status(401).json({ message: 'Invalid refresh token' });
        }

        const accessToken = generateAccessToken(user);

        res.json({ accessToken });
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Refresh token expired, please login again' });
        }
        next(error);
    }
};

// @desc    Logout user
// @route   POST /api/auth/logout
const logout = async (req, res, next) => {
    try {
        const { refreshToken: token } = req.body;
        const user = await User.findById(req.user._id);

        if (user && token) {
            user.refreshTokens = user.refreshTokens.filter(t => t.token !== token);
            await user.save();
        }

        await createAuditLog({
            actor: req.user._id,
            actorName: req.user.name,
            action: 'user_logout',
            target: 'User',
            targetId: req.user._id,
            ip: req.ip
        });

        res.json({ message: 'Logged out successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
const getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).populate('role').select('-passwordHash -refreshTokens');
        res.json(user);
    } catch (error) {
        next(error);
    }
};

// @desc    Get active sessions
// @route   GET /api/auth/sessions
const getSessions = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);
        const sessions = user.refreshTokens.map((t, i) => ({
            id: i,
            createdAt: t.createdAt,
            expiresAt: t.expiresAt
        }));
        res.json(sessions);
    } catch (error) {
        next(error);
    }
};

// @desc    Force logout (revoke all sessions)
// @route   POST /api/auth/force-logout/:userId
const forceLogout = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        user.refreshTokens = [];
        await user.save();

        await createAuditLog({
            actor: req.user._id,
            actorName: req.user.name,
            action: 'force_logout',
            target: 'User',
            targetId: user._id,
            details: { targetUser: user.email },
            ip: req.ip
        });

        res.json({ message: `All sessions revoked for ${user.email}` });
    } catch (error) {
        next(error);
    }
};

module.exports = { login, register, refreshToken, logout, getMe, getSessions, forceLogout };
