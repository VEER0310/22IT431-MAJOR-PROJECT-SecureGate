// Visitor Authentication Controller — separate from employee auth
// Handles self-registration, OTP verification, login, profile management

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Role = require('../models/Role');
const Visitor = require('../models/Visitor');
const { createAuditLog } = require('../utils/auditLogger');

// In-memory OTP store (simulated — in production use Redis or DB)
const otpStore = new Map();

const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

const generateAccessToken = (user) => jwt.sign({ id: user._id, role: 'Visitor' }, process.env.JWT_SECRET, { expiresIn: '15m' });
const generateRefreshToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });

// @desc    Visitor self-registration — Step 1: create account + send OTP
// @route   POST /api/visitor/auth/register
const visitorRegister = async (req, res, next) => {
    try {
        const { name, email, phone, password, company, designation, idType, idNumber } = req.body;

        if (!name || !email || !phone || !password) {
            return res.status(400).json({ message: 'Name, email, phone, and password are required' });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        // Check existing user by email
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({ message: 'An account with this email already exists' });
        }

        // Check existing visitor by phone
        const existingVisitor = await Visitor.findOne({ phone });
        if (existingVisitor && existingVisitor.linkedUserId) {
            return res.status(400).json({ message: 'A visitor account with this phone number already exists. Please login.' });
        }

        const visitorRole = await Role.findOne({ name: 'Visitor' });
        if (!visitorRole) {
            return res.status(500).json({ message: 'Visitor role not configured. Contact admin.' });
        }

        const salt = await bcrypt.genSalt(12);
        const passwordHash = await bcrypt.hash(password, salt);

        // Create user account
        const user = await User.create({
            name, email: email.toLowerCase(),
            passwordHash, role: visitorRole._id, isActive: true
        });

        // Create or update visitor profile
        let visitor;
        if (existingVisitor) {
            existingVisitor.name = name;
            existingVisitor.email = email.toLowerCase();
            existingVisitor.company = company || existingVisitor.company;
            existingVisitor.designation = designation;
            existingVisitor.idType = idType || 'Other';
            existingVisitor.idNumber = idNumber;
            existingVisitor.linkedUserId = user._id;
            await existingVisitor.save();
            visitor = existingVisitor;
        } else {
            visitor = await Visitor.create({
                name, phone, email: email.toLowerCase(),
                company: company || '', designation,
                idType: idType || 'Other', idNumber: idNumber || '',
                linkedUserId: user._id
            });
        }

        // Generate OTP for email verification (simulated)
        const otp = generateOTP();
        otpStore.set(user._id.toString(), { otp, expiresAt: Date.now() + 10 * 60 * 1000 });

        await createAuditLog({
            actor: user._id, actorName: name,
            action: 'visitor_self_register', target: 'Visitor', targetId: visitor._id,
            details: { email, phone, company }, ip: req.ip
        });

        res.status(201).json({
            message: 'Registration successful. Please verify your email with the OTP.',
            userId: user._id,
            visitorId: visitor._id,
            otp, // Shown for demo — in production sent via email/SMS
            otpNote: 'DEMO MODE: OTP is shown directly. In production, it would be sent via email/SMS.'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Verify OTP after registration
// @route   POST /api/visitor/auth/verify-otp
const verifyOTP = async (req, res, next) => {
    try {
        const { userId, otp } = req.body;
        if (!userId || !otp) {
            return res.status(400).json({ message: 'userId and otp are required' });
        }

        const stored = otpStore.get(userId);
        if (!stored) {
            return res.status(400).json({ message: 'No OTP found. Please request a new one.' });
        }
        if (Date.now() > stored.expiresAt) {
            otpStore.delete(userId);
            return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
        }
        if (stored.otp !== otp) {
            return res.status(400).json({ message: 'Invalid OTP. Please try again.' });
        }

        otpStore.delete(userId);

        // Mark user as verified (isActive already true)
        const user = await User.findById(userId).populate('role');
        if (!user) return res.status(404).json({ message: 'User not found' });

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        user.refreshTokens.push({ token: refreshToken, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) });
        user.lastLogin = new Date();
        await user.save();

        const visitor = await Visitor.findOne({ linkedUserId: user._id });

        res.json({
            message: 'Email verified successfully',
            user: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive },
            visitor,
            accessToken, refreshToken
        });
    } catch (error) { next(error); }
};

// @desc    Visitor login
// @route   POST /api/visitor/auth/login
const visitorLogin = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const user = await User.findOne({ email: email.toLowerCase() }).populate('role');
        if (!user) return res.status(401).json({ message: 'Invalid email or password' });
        if (!user.isActive) return res.status(401).json({ message: 'Account has been deactivated' });
        if (user.role.name !== 'Visitor') return res.status(401).json({ message: 'This login is for visitors only. Please use the main login.' });

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) return res.status(401).json({ message: 'Invalid email or password' });

        const visitor = await Visitor.findOne({ linkedUserId: user._id });
        if (visitor && visitor.isBlacklisted) {
            return res.status(403).json({ message: 'Your visitor account has been blacklisted.', reason: visitor.blacklistReason });
        }

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        user.refreshTokens.push({ token: refreshToken, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) });
        user.lastLogin = new Date();
        await user.save();

        await createAuditLog({
            actor: user._id, actorName: user.name,
            action: 'visitor_login', target: 'User', targetId: user._id,
            details: { email: user.email }, ip: req.ip
        });

        res.json({
            user: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive, lastLogin: user.lastLogin },
            visitor,
            accessToken, refreshToken
        });
    } catch (error) { next(error); }
};

// @desc    Resend OTP
// @route   POST /api/visitor/auth/resend-otp
const resendOTP = async (req, res, next) => {
    try {
        const { userId } = req.body;
        if (!userId) return res.status(400).json({ message: 'userId is required' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const otp = generateOTP();
        otpStore.set(userId, { otp, expiresAt: Date.now() + 10 * 60 * 1000 });

        res.json({ message: 'OTP resent', otp, otpNote: 'DEMO MODE: OTP shown directly.' });
    } catch (error) { next(error); }
};

// @desc    Reset password (step 1 — generate OTP)
// @route   POST /api/visitor/auth/forgot-password
const forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ message: 'Email is required' });

        const user = await User.findOne({ email: email.toLowerCase() }).populate('role');
        if (!user || user.role.name !== 'Visitor') {
            return res.status(404).json({ message: 'No visitor account found with this email' });
        }

        const otp = generateOTP();
        otpStore.set(user._id.toString() + '_reset', { otp, expiresAt: Date.now() + 10 * 60 * 1000 });

        res.json({ message: 'Password reset OTP generated', userId: user._id, otp, otpNote: 'DEMO MODE: OTP shown directly.' });
    } catch (error) { next(error); }
};

// @desc    Reset password (step 2 — set new password with OTP)
// @route   POST /api/visitor/auth/reset-password
const resetPassword = async (req, res, next) => {
    try {
        const { userId, otp, newPassword } = req.body;
        if (!userId || !otp || !newPassword) return res.status(400).json({ message: 'userId, otp, and newPassword are required' });

        const stored = otpStore.get(userId + '_reset');
        if (!stored) return res.status(400).json({ message: 'No reset OTP found' });
        if (Date.now() > stored.expiresAt) { otpStore.delete(userId + '_reset'); return res.status(400).json({ message: 'OTP expired' }); }
        if (stored.otp !== otp) return res.status(400).json({ message: 'Invalid OTP' });

        const salt = await bcrypt.genSalt(12);
        const passwordHash = await bcrypt.hash(newPassword, salt);

        await User.findByIdAndUpdate(userId, { passwordHash });
        otpStore.delete(userId + '_reset');

        res.json({ message: 'Password reset successful. You can now login.' });
    } catch (error) { next(error); }
};

module.exports = { visitorRegister, verifyOTP, visitorLogin, resendOTP, forgotPassword, resetPassword };
