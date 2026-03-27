const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
    getMenus,
    upsertMenu,
    bookMeal,
    bulkBook,
    getMyBookings,
    getAllBookings,
    consumeMeal,
    deleteMenu,
    cancelBooking,
    getKitchenSummary
} = require('../controllers/cafeteriaController');

// All routes require authentication
router.use(protect);

// Menu routes
router.route('/menus')
    .get(getMenus)
    .post(authorize('Super Admin', 'Admin', 'HR'), upsertMenu);

router.delete('/menus/:id', authorize('Super Admin', 'Admin', 'HR'), deleteMenu);

// Bookings routes
router.post('/bookings', bookMeal);
router.post('/bookings/bulk', bulkBook);
router.get('/bookings/me', getMyBookings);
router.post('/bookings/:id/cancel', cancelBooking);
router.get('/bookings', authorize('Super Admin', 'Admin', 'HR', 'Receptionist'), getAllBookings);
router.get('/kitchen-summary', authorize('Super Admin', 'Admin', 'HR', 'Receptionist'), getKitchenSummary);
router.post('/bookings/consume', authorize('Super Admin', 'Admin', 'HR', 'Receptionist', 'Security'), consumeMeal);

module.exports = router;
