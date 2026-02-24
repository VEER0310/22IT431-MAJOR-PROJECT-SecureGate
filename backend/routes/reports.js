const express = require('express');
const router = express.Router();
const c = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/dashboard', c.getDashboardStats);
router.get('/attendance', authorize('Super Admin', 'Admin', 'HR'), c.getAttendanceReport);
router.get('/visitors', authorize('Super Admin', 'Admin', 'Security', 'Receptionist'), c.getVisitorReport);
router.get('/access', authorize('Super Admin', 'Admin', 'Security'), c.getAccessReport);
router.get('/export', authorize('Super Admin', 'Admin', 'HR'), c.exportCSV);

module.exports = router;
