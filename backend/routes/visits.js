const express = require('express');
const router = express.Router();
const c = require('../controllers/visitorController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/inside', c.getVisitorsInside);
router.route('/').get(c.getVisits).post(c.createVisit);
router.route('/:id').get(c.getVisit);
router.put('/:id/checkin', authorize('Super Admin', 'Admin', 'Receptionist', 'Security'), c.checkInVisitor);
router.put('/:id/approve', c.approveVisit);
router.put('/:id/delegate', c.delegateVisit);
router.put('/:id/checkout', authorize('Super Admin', 'Admin', 'Receptionist', 'Security'), c.checkOutVisitor);

module.exports = router;
