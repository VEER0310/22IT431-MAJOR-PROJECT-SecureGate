const express = require('express');
const router = express.Router();
const { getZones, getZone, createZone, updateZone, deleteZone, getPolicies, createPolicy, updatePolicy, deletePolicy } = require('../controllers/accessController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.route('/zones').get(getZones).post(authorize('Super Admin', 'Admin', 'Security'), createZone);
router.route('/zones/:id').get(getZone).put(authorize('Super Admin', 'Admin', 'Security'), updateZone).delete(authorize('Super Admin', 'Admin'), deleteZone);
router.route('/policies').get(getPolicies).post(authorize('Super Admin', 'Admin', 'Security'), createPolicy);
router.route('/policies/:id').put(authorize('Super Admin', 'Admin', 'Security'), updatePolicy).delete(authorize('Super Admin', 'Admin'), deletePolicy);

module.exports = router;
