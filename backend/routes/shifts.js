const express = require('express');
const router = express.Router();
const c = require('../controllers/shiftController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.route('/shifts').get(c.getShifts).post(authorize('Super Admin', 'Admin', 'HR'), c.createShift);
router.route('/shifts/:id').put(authorize('Super Admin', 'Admin', 'HR'), c.updateShift).delete(authorize('Super Admin', 'Admin'), c.deleteShift);
router.route('/holidays').get(c.getHolidays).post(authorize('Super Admin', 'Admin', 'HR'), c.createHoliday);
router.route('/holidays/:id').put(authorize('Super Admin', 'Admin', 'HR'), c.updateHoliday).delete(authorize('Super Admin', 'Admin'), c.deleteHoliday);

module.exports = router;
