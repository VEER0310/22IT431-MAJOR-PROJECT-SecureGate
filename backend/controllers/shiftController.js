const Shift = require('../models/Shift');
const Holiday = require('../models/Holiday');
const { createAuditLog } = require('../utils/auditLogger');

// Shifts
const getShifts = async (req, res, next) => {
    try { res.json(await Shift.find().sort({ name: 1 })); } catch (e) { next(e); }
};
const createShift = async (req, res, next) => {
    try {
        const { name, type, startTime, endTime, gracePeriod, breakDuration, weeklyOffs } = req.body;
        if (!name || !type || !startTime || !endTime) return res.status(400).json({ message: 'name, type, startTime, endTime required' });
        const shift = await Shift.create({ name, type, startTime, endTime, gracePeriod, breakDuration, weeklyOffs });
        await createAuditLog({ actor: req.user._id, actorName: req.user.name, action: 'create_shift', target: 'Shift', targetId: shift._id, ip: req.ip });
        res.status(201).json(shift);
    } catch (e) { next(e); }
};
const updateShift = async (req, res, next) => {
    try {
        const shift = await Shift.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!shift) return res.status(404).json({ message: 'Shift not found' });
        res.json(shift);
    } catch (e) { next(e); }
};
const deleteShift = async (req, res, next) => {
    try {
        const shift = await Shift.findByIdAndDelete(req.params.id);
        if (!shift) return res.status(404).json({ message: 'Shift not found' });
        res.json({ message: 'Shift deleted' });
    } catch (e) { next(e); }
};

// Holidays
const getHolidays = async (req, res, next) => {
    try { res.json(await Holiday.find().sort({ date: 1 })); } catch (e) { next(e); }
};
const createHoliday = async (req, res, next) => {
    try {
        const { name, date, type, description } = req.body;
        if (!name || !date) return res.status(400).json({ message: 'name and date are required' });
        const holiday = await Holiday.create({ name, date, type, description });
        await createAuditLog({ actor: req.user._id, actorName: req.user.name, action: 'create_holiday', target: 'Holiday', targetId: holiday._id, ip: req.ip });
        res.status(201).json(holiday);
    } catch (e) { next(e); }
};
const updateHoliday = async (req, res, next) => {
    try {
        const holiday = await Holiday.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!holiday) return res.status(404).json({ message: 'Holiday not found' });
        res.json(holiday);
    } catch (e) { next(e); }
};
const deleteHoliday = async (req, res, next) => {
    try {
        const holiday = await Holiday.findByIdAndDelete(req.params.id);
        if (!holiday) return res.status(404).json({ message: 'Holiday not found' });
        res.json({ message: 'Holiday deleted' });
    } catch (e) { next(e); }
};

module.exports = { getShifts, createShift, updateShift, deleteShift, getHolidays, createHoliday, updateHoliday, deleteHoliday };
