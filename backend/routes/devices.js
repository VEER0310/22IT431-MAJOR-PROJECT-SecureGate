const express = require('express');
const router = express.Router();
const { simulateEvent, getDeviceEvents, getEmployeesInside } = require('../controllers/deviceController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.post('/simulate', simulateEvent);
router.get('/events', getDeviceEvents);
router.get('/inside', getEmployeesInside);

module.exports = router;
