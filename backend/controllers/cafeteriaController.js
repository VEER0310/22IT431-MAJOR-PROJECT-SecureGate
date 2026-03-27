const CafeteriaMenu = require('../models/CafeteriaMenu');
const CafeteriaBooking = require('../models/CafeteriaBooking');
const Employee = require('../models/Employee');
const { createAuditLog } = require('../utils/auditLogger');
const crypto = require('crypto');

// @desc    Get menus for a specific month or date range
// @route   GET /api/cafeteria/menus
const getMenus = async (req, res, next) => {
    try {
        const { date, from, to } = req.query;
        const filter = { isActive: true };

        if (date) {
            const d = new Date(date);
            filter.date = { $gte: new Date(d.setHours(0, 0, 0, 0)), $lte: new Date(d.setHours(23, 59, 59, 999)) };
        } else if (from && to) {
            filter.date = { $gte: new Date(from), $lte: new Date(to) };
        } else {
            // Default: today and next 6 days
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const nextWeek = new Date(today);
            nextWeek.setDate(today.getDate() + 7);
            filter.date = { $gte: today, $lt: nextWeek };
        }

        const menus = await CafeteriaMenu.find(filter).sort({ date: 1 });
        res.json(menus);
    } catch (e) { next(e); }
};

// @desc    Create or update menu (Admin/HR)
// @route   POST /api/cafeteria/menus
const upsertMenu = async (req, res, next) => {
    try {
        const { date, mealType, items, isActive = true } = req.body;
        if (!date || !items) return res.status(400).json({ message: 'Date and items are required' });

        const menuDate = new Date(date);
        menuDate.setHours(0, 0, 0, 0);

        let menu = await CafeteriaMenu.findOne({ date: menuDate });
        if (menu) {
            menu.mealType = mealType || menu.mealType;
            menu.items = items;
            menu.isActive = isActive;
            await menu.save();
        } else {
            menu = await CafeteriaMenu.create({ date: menuDate, mealType, items, isActive });
        }

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: menu.isNew ? 'create_menu' : 'update_menu', target: 'CafeteriaMenu', targetId: menu._id,
            details: { date: menuDate.toISOString() }, ip: req.ip
        });

        res.json(menu);
    } catch (e) { next(e); }
};

// @desc    Book a meal
// @route   POST /api/cafeteria/bookings
const bookMeal = async (req, res, next) => {
    try {
        const { menuId } = req.body;
        let employee = await Employee.findOne({ userId: req.user._id });
        if (!employee) {
            if (['Super Admin', 'Admin', 'HR'].includes(req.user.role?.name)) {
                employee = await Employee.create({ userId: req.user._id, employeeId: 'ADM-' + Date.now(), department: 'Administration', designation: req.user.role.name });
            } else {
                return res.status(404).json({ message: 'Only employees can book meals' });
            }
        }

        const menu = await CafeteriaMenu.findById(menuId);
        if (!menu || !menu.isActive) return res.status(404).json({ message: 'Menu not found or inactive' });

        const menuDate = new Date(menu.date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (menuDate < today) {
            return res.status(400).json({ message: 'Cannot book meals for past dates' });
        }

        const existing = await CafeteriaBooking.findOne({ employee: employee._id, date: menuDate });
        if (existing) {
            return res.status(400).json({ message: 'You have already booked a meal for this date' });
        }

        // Enterprise Deadline Check: Cannot book for today after 10:00 AM
        if (menuDate.getTime() === today.getTime()) {
            const now = new Date();
            if (now.getHours() >= 10) {
                return res.status(400).json({ message: 'Today\'s booking deadline (10:00 AM) has passed' });
            }
        }

        const token = crypto.randomBytes(4).toString('hex').toUpperCase();

        const booking = await CafeteriaBooking.create({
            employee: employee._id,
            menu: menu._id,
            date: menuDate,
            token
        });

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'book_meal', target: 'CafeteriaBooking', targetId: booking._id,
            details: { date: menuDate.toISOString(), token }, ip: req.ip
        });

        res.status(201).json(booking);
    } catch (e) { next(e); }
};

// @desc    Get my bookings
// @route   GET /api/cafeteria/bookings/me
const getMyBookings = async (req, res, next) => {
    try {
        const employee = await Employee.findOne({ userId: req.user._id });
        if (!employee) return res.json([]);

        const { from, to } = req.query;
        const filter = { employee: employee._id };
        if (from && to) {
            filter.date = { $gte: new Date(from), $lte: new Date(to) };
        }

        const bookings = await CafeteriaBooking.find(filter).populate('menu').sort({ date: -1 });
        res.json(bookings);
    } catch (e) { next(e); }
};

// @desc    Admin: Get all bookings for a date
// @route   GET /api/cafeteria/bookings
const getAllBookings = async (req, res, next) => {
    try {
        const { date } = req.query;
        if (!date) return res.status(400).json({ message: 'Date is required for admin view' });

        const d = new Date(date);
        const filter = { date: { $gte: new Date(d.setHours(0, 0, 0, 0)), $lte: new Date(d.setHours(23, 59, 59, 999)) } };

        const bookings = await CafeteriaBooking.find(filter)
            .populate({ path: 'employee', populate: { path: 'userId', select: 'name email' } })
            .populate('menu');

        const summary = {
            total: bookings.length,
            consumed: bookings.filter(b => b.status === 'consumed').length,
            pending: bookings.filter(b => b.status === 'booked').length,
            cancelled: bookings.filter(b => b.status === 'cancelled').length
        };

        res.json({ summary, bookings });
    } catch (e) { next(e); }
};

// @desc    Consume a meal token (Kiosk or Admin)
// @route   POST /api/cafeteria/bookings/consume
const consumeMeal = async (req, res, next) => {
    try {
        const { token } = req.body;
        if (!token) return res.status(400).json({ message: 'Token is required' });

        const booking = await CafeteriaBooking.findOne({ token, status: 'booked' })
            .populate({ path: 'employee', populate: { path: 'userId', select: 'name' } });

        if (!booking) return res.status(404).json({ message: 'Invalid or already consumed token' });

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const bookingDate = new Date(booking.date);
        bookingDate.setHours(0, 0, 0, 0);

        if (bookingDate.getTime() !== today.getTime() && req.user.role?.name !== 'Super Admin') {
            return res.status(400).json({ message: 'This token is not valid for today' });
        }

        booking.status = 'consumed';
        booking.consumedAt = new Date();
        await booking.save();

        if (req.app.get('io') && req.user.role?.name !== 'Employee') {
            req.app.get('io').emit('meal_consumed', { employeeName: booking.employee.userId.name, time: booking.consumedAt });
        }

        res.json({ message: 'Meal consumed successfully', booking });
    } catch (e) { next(e); }
};

// @desc    Bulk book meals for multiple days
// @route   POST /api/cafeteria/bookings/bulk
const bulkBook = async (req, res, next) => {
    try {
        const { menuIds } = req.body;
        if (!menuIds || !Array.isArray(menuIds)) return res.status(400).json({ message: 'menuIds array is required' });

        let employee = await Employee.findOne({ userId: req.user._id });
        if (!employee) {
            if (['Super Admin', 'Admin', 'HR'].includes(req.user.role?.name)) {
                employee = await Employee.create({ userId: req.user._id, employeeId: 'ADM-' + Date.now(), department: 'Administration', designation: req.user.role.name });
            } else {
                return res.status(404).json({ message: 'Only employees can book meals' });
            }
        }

        const results = [];
        const errors = [];

        for (const menuId of menuIds) {
            try {
                const menu = await CafeteriaMenu.findById(menuId);
                if (!menu || !menu.isActive) {
                    errors.push({ menuId, message: 'Menu not found or inactive' });
                    continue;
                }

                const menuDate = new Date(menu.date);
                const today = new Date();
                today.setHours(0, 0, 0, 0);

                if (menuDate < today) {
                    errors.push({ menuId, message: 'Cannot book meals for past dates' });
                    continue;
                }

                const existing = await CafeteriaBooking.findOne({ employee: employee._id, date: menuDate });
                if (existing) {
                    errors.push({ menuId, message: `Already booked for ${menuDate.toLocaleDateString()}` });
                    continue;
                }

                const token = crypto.randomBytes(4).toString('hex').toUpperCase();
                const booking = await CafeteriaBooking.create({
                    employee: employee._id,
                    menu: menu._id,
                    date: menuDate,
                    token
                });
                results.push(booking);
            } catch (err) {
                errors.push({ menuId, message: err.message });
            }
        }

        res.status(201).json({ successful: results.length, failed: errors.length, details: results, errors });
    } catch (e) { next(e); }
};

// @desc    Delete a menu (Admin/HR)
// @route   DELETE /api/cafeteria/menus/:id
const deleteMenu = async (req, res, next) => {
    try {
        const menu = await CafeteriaMenu.findByIdAndDelete(req.params.id);
        if (!menu) return res.status(404).json({ message: 'Menu not found' });

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'delete_menu', target: 'CafeteriaMenu', targetId: menu._id,
            details: { date: menu.date.toISOString() }, ip: req.ip
        });

        res.json({ message: 'Menu deleted successfully' });
    } catch (e) { next(e); }
};

// @desc    Cancel a booking
// @route   POST /api/cafeteria/bookings/:id/cancel
const cancelBooking = async (req, res, next) => {
    try {
        const booking = await CafeteriaBooking.findById(req.params.id);
        if (!booking) return res.status(404).json({ message: 'Booking not found' });

        // Security: only owner or admin can cancel
        const employee = await Employee.findOne({ userId: req.user._id });
        if (booking.employee.toString() !== employee?._id.toString() && !['Super Admin', 'Admin', 'HR'].includes(req.user.role?.name)) {
            return res.status(403).json({ message: 'Unauthorized to cancel this booking' });
        }

        if (booking.status !== 'booked') {
            return res.status(400).json({ message: `Cannot cancel booking with status: ${booking.status}` });
        }

        const menuDate = new Date(booking.date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Deadline check: same 10 AM rule for today
        if (menuDate.getTime() === today.getTime()) {
            const now = new Date();
            if (now.getHours() >= 10) {
                return res.status(400).json({ message: 'Cancellation deadline (10:00 AM) for today has passed' });
            }
        }

        booking.status = 'cancelled';
        await booking.save();

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'cancel_booking', target: 'CafeteriaBooking', targetId: booking._id,
            details: { date: booking.date.toISOString() }, ip: req.ip
        });

        res.json({ message: 'Booking cancelled successfully', booking });
    } catch (e) { next(e); }
};

// @desc    Admin: Get kitchen summary (total counts for a date or range)
// @route   GET /api/cafeteria/kitchen-summary
const getKitchenSummary = async (req, res, next) => {
    try {
        const { from, to } = req.query;
        if (!from) return res.status(400).json({ message: 'At least "from" date is required' });

        const filter = {
            status: 'booked',
            date: { $gte: new Date(from), $lte: new Date(to || from) }
        };

        const summary = await CafeteriaBooking.aggregate([
            { $match: filter },
            { $lookup: { from: 'cafeteriamenus', localField: 'menu', foreignField: '_id', as: 'menuData' } },
            { $unwind: '$menuData' },
            { $group: {
                _id: { date: '$date', mealType: '$menuData.mealType' },
                count: { $sum: 1 }
            }},
            { $sort: { '_id.date': 1, '_id.mealType': 1 } }
        ]);

        res.json(summary);
    } catch (e) { next(e); }
};

module.exports = { getMenus, upsertMenu, deleteMenu, bookMeal, bulkBook, getMyBookings, getAllBookings, consumeMeal, cancelBooking, getKitchenSummary };
