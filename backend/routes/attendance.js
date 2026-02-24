const express = require('express');
const router = express.Router();
const c = require('../controllers/attendanceController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/', c.getAttendanceLogs);
router.get('/monthly', c.getMonthlyReport);
router.get('/corrections/pending', authorize('Super Admin', 'Admin', 'HR'), c.getPendingCorrections);
router.post('/corrections/request', c.requestCorrection);
router.post('/corrections/approve', authorize('Super Admin', 'Admin', 'HR'), c.approveCorrection);

module.exports = router;
