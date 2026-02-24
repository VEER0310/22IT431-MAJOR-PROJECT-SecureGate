const express = require('express');
const router = express.Router();
const { login, register, refreshToken, logout, getMe, getSessions, forceLogout } = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { message: 'Too many auth attempts, try again later' } });

router.post('/login', authLimiter, login);
router.post('/register', authLimiter, register);
router.post('/refresh', refreshToken);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.get('/sessions', protect, getSessions);
router.post('/force-logout/:userId', protect, authorize('Super Admin', 'Admin'), forceLogout);

module.exports = router;
