// Visitor Portal Routes — separate from admin routes
// Public: register, login, OTP, password reset
// Protected: dashboard, visits, profile, notifications (visitor role only)

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const {
    visitorRegister, verifyOTP, visitorLogin,
    resendOTP, forgotPassword, resetPassword
} = require('../controllers/visitorAuthController');

const {
    getVisitorDashboard, requestVisit, getMyVisits, getMyVisitDetail,
    selfCheckIn, selfCheckOut, cancelVisit,
    getVisitorProfile, updateVisitorProfile, changeVisitorPassword,
    searchHosts, getVisitorNotifications, getAvailableZones
} = require('../controllers/visitorPortalController');

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { message: 'Too many attempts, try again later' } });

// ===== PUBLIC ROUTES (no auth) =====
router.post('/auth/register', authLimiter, visitorRegister);
router.post('/auth/verify-otp', authLimiter, verifyOTP);
router.post('/auth/login', authLimiter, visitorLogin);
router.post('/auth/resend-otp', authLimiter, resendOTP);
router.post('/auth/forgot-password', authLimiter, forgotPassword);
router.post('/auth/reset-password', authLimiter, resetPassword);

// ===== PROTECTED ROUTES (visitor JWT required) =====
router.use(protect);
router.use(authorize('Visitor'));

// Dashboard
router.get('/dashboard', getVisitorDashboard);

// Visits
router.get('/visits', getMyVisits);
router.post('/visits', requestVisit);
router.get('/visits/:id', getMyVisitDetail);
router.post('/visits/:id/checkin', selfCheckIn);
router.post('/visits/:id/checkout', selfCheckOut);
router.post('/visits/:id/cancel', cancelVisit);

// Profile
router.get('/profile', getVisitorProfile);
router.put('/profile', updateVisitorProfile);
router.put('/profile/password', changeVisitorPassword);

// Utility
router.get('/hosts', searchHosts);
router.get('/zones', getAvailableZones);
router.get('/notifications', getVisitorNotifications);

module.exports = router;
