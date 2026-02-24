const AttendanceLog = require('../models/AttendanceLog');
const Visit = require('../models/Visit');
const DeviceEvent = require('../models/DeviceEvent');
const Employee = require('../models/Employee');
const User = require('../models/User');
const Visitor = require('../models/Visitor');

const getDashboardStats = async (req, res, next) => {
    try {
        const totalUsers = await User.countDocuments({ isActive: true });
        const totalEmployees = await Employee.countDocuments();
        const totalVisitors = await Visitor.countDocuments();
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
        const todayAttendance = await AttendanceLog.countDocuments({ date: { $gte: today, $lte: todayEnd }, status: { $ne: 'absent' } });
        const activeVisits = await Visit.countDocuments({ status: { $in: ['checked-in', 'approved', 'overstayed'] } });
        const overstayedVisits = await Visit.countDocuments({ status: 'overstayed' });
        const todayEvents = await DeviceEvent.countDocuments({ timestamp: { $gte: today, $lte: todayEnd } });
        const todayDenied = await DeviceEvent.countDocuments({ timestamp: { $gte: today, $lte: todayEnd }, eventType: 'denied' });
        res.json({ totalUsers, totalEmployees, totalVisitors, todayAttendance, activeVisits, overstayedVisits, todayEvents, todayDenied });
    } catch (e) { next(e); }
};

const getAttendanceReport = async (req, res, next) => {
    try {
        const { from, to, department } = req.query;
        const filter = {};
        if (from || to) { filter.date = {}; if (from) filter.date.$gte = new Date(from); if (to) filter.date.$lte = new Date(to); }
        let logs = await AttendanceLog.find(filter)
            .populate({ path: 'employee', populate: [{ path: 'userId', select: 'name email' }] }).populate('shift').sort({ date: -1 });
        if (department) logs = logs.filter(l => l.employee && l.employee.department === department);
        res.json(logs);
    } catch (e) { next(e); }
};

const getVisitorReport = async (req, res, next) => {
    try {
        const { from, to, hostId, status } = req.query;
        const filter = {};
        if (status) filter.status = status;
        if (hostId) filter.host = hostId;
        if (from || to) { filter.scheduledIn = {}; if (from) filter.scheduledIn.$gte = new Date(from); if (to) filter.scheduledIn.$lte = new Date(to); }
        const visits = await Visit.find(filter).populate('visitor').populate({ path: 'host', select: 'name email' }).populate('zone').sort({ scheduledIn: -1 });
        res.json(visits);
    } catch (e) { next(e); }
};

const getAccessReport = async (req, res, next) => {
    try {
        const { from, to, zoneId, eventType } = req.query;
        const filter = {};
        if (eventType) filter.eventType = eventType;
        if (zoneId) filter.zone = zoneId;
        if (from || to) { filter.timestamp = {}; if (from) filter.timestamp.$gte = new Date(from); if (to) filter.timestamp.$lte = new Date(to); }
        const events = await DeviceEvent.find(filter)
            .populate({ path: 'userId', select: 'name email' }).populate({ path: 'visitorId', select: 'name phone' }).populate('zone')
            .sort({ timestamp: -1 }).limit(500);
        res.json(events);
    } catch (e) { next(e); }
};

const exportCSV = async (req, res, next) => {
    try {
        const { type, from, to } = req.query;
        let data = [];
        let headers = '';
        if (type === 'attendance') {
            const filter = {};
            if (from || to) { filter.date = {}; if (from) filter.date.$gte = new Date(from); if (to) filter.date.$lte = new Date(to); }
            const logs = await AttendanceLog.find(filter).populate({ path: 'employee', populate: { path: 'userId', select: 'name email' } });
            headers = 'Employee,Email,Date,CheckIn,CheckOut,Status,TotalHours,OvertimeHours\n';
            data = logs.map(l => `${l.employee?.userId?.name || ''},${l.employee?.userId?.email || ''},${l.date?.toISOString().split('T')[0] || ''},${l.checkIn || ''},${l.checkOut || ''},${l.status},${l.totalHours},${l.overtimeHours}`);
        } else if (type === 'visitors') {
            const filter = {};
            if (from || to) { filter.scheduledIn = {}; if (from) filter.scheduledIn.$gte = new Date(from); if (to) filter.scheduledIn.$lte = new Date(to); }
            const visits = await Visit.find(filter).populate('visitor').populate({ path: 'host', select: 'name' });
            headers = 'Visitor,Phone,Host,Purpose,ScheduledIn,ScheduledOut,ActualIn,ActualOut,Status\n';
            data = visits.map(v => `${v.visitor?.name || ''},${v.visitor?.phone || ''},${v.host?.name || ''},${v.purpose},${v.scheduledIn || ''},${v.scheduledOut || ''},${v.actualIn || ''},${v.actualOut || ''},${v.status}`);
        }
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename=${type}_report.csv`);
        res.send(headers + data.join('\n'));
    } catch (e) { next(e); }
};

module.exports = { getDashboardStats, getAttendanceReport, getVisitorReport, getAccessReport, exportCSV };
