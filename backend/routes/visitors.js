const express = require('express');
const router = express.Router();
const c = require('../controllers/visitorController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
// Visitors
router.route('/').get(c.getVisitors).post(c.createVisitor);
router.route('/:id').get(c.getVisitor).put(c.updateVisitor);
router.put('/:id/blacklist', authorize('Super Admin', 'Admin', 'Security'), c.toggleBlacklist);

module.exports = router;
