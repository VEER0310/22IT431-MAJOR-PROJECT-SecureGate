const AttendanceLog = require('../models/AttendanceLog');
const Employee = require('../models/Employee');
const { getMonthlyAttendance } = require('../services/attendanceService');
const { createAuditLog } = require('../utils/auditLogger');
const { createNotification } = require('../services/notificationService');
const { getScopeFilter } = require('../utils/scopeFilter');

const getAttendanceLogs = async (req, res, next) => {
    try {
        const { employeeId, date, status, from, to, page = 1, limit = 50 } = req.query;
        const filter = {};
        if (employeeId) filter.employee = employeeId;
        if (status) filter.status = status;
        if (date) filter.date = new Date(date);
        if (from || to) {
            filter.date = {};
            if (from) filter.date.$gte = new Date(from);
            if (to) filter.date.$lte = new Date(to);
        }

        // Data scoping using central helper
        const scopeFilter = getScopeFilter(req.user, 'attendance');
        if (scopeFilter.ownEmployeeOnly) {
            const emp = await Employee.findOne({ userId: req.user._id });
            if (emp) filter.employee = emp._id;
            else return res.json({ logs: [], pagination: { total: 0, page: 1, pages: 0 } });
        } else {
            Object.assign(filter, scopeFilter);
        }

        const total = await AttendanceLog.countDocuments(filter);
        const logs = await AttendanceLog.find(filter)
            .populate({ path: 'employee', populate: { path: 'userId', select: 'name email' } })
            .populate('shift')
            .skip((page - 1) * limit).limit(parseInt(limit)).sort({ date: -1 });
        res.json({ logs, pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } });
    } catch (error) { next(error); }
};

const getMonthlyReport = async (req, res, next) => {
    try {
        const { employeeId, year, month } = req.query;
        if (!employeeId || !year || !month) {
            return res.status(400).json({ message: 'employeeId, year, and month are required' });
        }
        const summary = await getMonthlyAttendance(employeeId, parseInt(year), parseInt(month));
        res.json(summary);
    } catch (error) { next(error); }
};

const requestCorrection = async (req, res, next) => {
    try {
        const { attendanceId, reason, correctedCheckIn, correctedCheckOut } = req.body;
        const log = await AttendanceLog.findById(attendanceId);
        if (!log) return res.status(404).json({ message: 'Attendance log not found' });

        log.correctionRequested = true;
        log.correctionDetails = {
            requestedBy: req.user._id, reason,
            originalCheckIn: log.checkIn, originalCheckOut: log.checkOut,
            requestedAt: new Date()
        };
        if (correctedCheckIn) log.checkIn = new Date(correctedCheckIn);
        if (correctedCheckOut) log.checkOut = new Date(correctedCheckOut);
        await log.save();

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'attendance_correction_request', target: 'AttendanceLog', targetId: log._id,
            details: { reason }, ip: req.ip
        });

        res.json(log);
    } catch (error) { next(error); }
};

const approveCorrection = async (req, res, next) => {
    try {
        const { attendanceId, approved } = req.body;
        const log = await AttendanceLog.findById(attendanceId);
        if (!log) return res.status(404).json({ message: 'Attendance log not found' });

        if (!log.correctionRequested) {
            return res.status(400).json({ message: 'No correction request pending' });
        }

        log.correctionApproved = approved;
        if (log.correctionDetails) {
            log.correctionDetails.approvedBy = req.user._id;
            log.correctionDetails.approvedAt = new Date();
        }
        if (!approved && log.correctionDetails) {
            log.checkIn = log.correctionDetails.originalCheckIn;
            log.checkOut = log.correctionDetails.originalCheckOut;
        }
        if (log.checkIn && log.checkOut) {
            log.totalHours = Math.round(((log.checkOut - log.checkIn) / 3600000) * 100) / 100;
        }
        await log.save();

        await createNotification({
            recipient: log.correctionDetails ? log.correctionDetails.requestedBy : null,
            type: 'attendance_correction',
            message: `Your attendance correction has been ${approved ? 'approved' : 'rejected'}`,
            relatedId: log._id, relatedModel: 'AttendanceLog'
        });

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: approved ? 'attendance_correction_approved' : 'attendance_correction_rejected',
            target: 'AttendanceLog', targetId: log._id, ip: req.ip
        });

        res.json(log);
    } catch (error) { next(error); }
};

const getPendingCorrections = async (req, res, next) => {
    try {
        const filter = { correctionRequested: true, correctionApproved: false };
        const scopeFilter = getScopeFilter(req.user, 'attendance');
        if (scopeFilter.ownEmployeeOnly) {
            const emp = await Employee.findOne({ userId: req.user._id });
            if (emp) filter.employee = emp._id;
            else return res.json([]);
        } else {
            Object.assign(filter, scopeFilter);
        }

        const logs = await AttendanceLog.find(filter)
            .populate({ path: 'employee', populate: { path: 'userId', select: 'name email' } })
            .sort({ updatedAt: -1 });
        res.json(logs);
    } catch (error) { next(error); }
};

module.exports = { getAttendanceLogs, getMonthlyReport, requestCorrection, approveCorrection, getPendingCorrections };
