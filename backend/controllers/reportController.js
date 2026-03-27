const AttendanceLog = require('../models/AttendanceLog');
const Visit = require('../models/Visit');
const DeviceEvent = require('../models/DeviceEvent');
const Employee = require('../models/Employee');
const User = require('../models/User');
const Visitor = require('../models/Visitor');
const { getScopeFilter, getDashboardScope } = require('../utils/scopeFilter');

const getDashboardStats = async (req, res, next) => {
    try {
        const scope = getDashboardScope(req.user);

        let totalUsers = 0, totalEmployees = 0, totalVisitors = 0;
        let todayAttendance = 0, todayLate = 0, todayHalfDay = 0, activeVisits = 0, overstayedVisits = 0;
        let todayEvents = 0, todayDenied = 0;

        const today = new Date(); today.setHours(0, 0, 0, 0);
        const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);

        if (scope.showAllStats) {
            totalUsers = await User.countDocuments({ isActive: true });
            totalEmployees = await Employee.countDocuments();
        }

        if (scope.showVisitors || scope.isOwnDataOnly) {
            const vFilter = scope.isOwnDataOnly ? { host: scope.userId } : {};
            totalVisitors = await Visitor.countDocuments(); // Visitors are global or we can skip
            activeVisits = await Visit.countDocuments({ ...vFilter, status: { $in: ['checked-in', 'approved'] } });
            overstayedVisits = await Visit.countDocuments({ ...vFilter, status: 'overstayed' });
        }

        if (scope.showAttendance || scope.isOwnDataOnly) {
            let aFilter = { date: { $gte: today, $lte: todayEnd } };
            if (scope.isOwnDataOnly) {
                const emp = await Employee.findOne({ userId: scope.userId });
                if (emp) aFilter.employee = emp._id;
                else aFilter.employee = null;
            }
            const logs = await AttendanceLog.find(aFilter);
            todayAttendance = logs.filter(l => ['present', 'late', 'early-exit', 'overtime'].includes(l.status)).length;
            todayLate = logs.filter(l => l.status === 'late').length;
            todayHalfDay = logs.filter(l => l.status === 'half-day').length;
        }

        if (scope.showDevices || scope.isOwnDataOnly) {
            let dFilter = { timestamp: { $gte: today, $lte: todayEnd } };
            if (scope.isOwnDataOnly) dFilter.userId = scope.userId;
            todayEvents = await DeviceEvent.countDocuments(dFilter);
            todayDenied = await DeviceEvent.countDocuments({ ...dFilter, eventType: 'denied' });
        }

        res.json({ totalUsers, totalEmployees, totalVisitors, todayAttendance, todayLate, todayHalfDay, activeVisits, overstayedVisits, todayEvents, todayDenied });
    } catch (e) { next(e); }
};

const getAttendanceReport = async (req, res, next) => {
    try {
        const { from, to, department } = req.query;
        const filter = {};
        if (from || to) { filter.date = {}; if (from) filter.date.$gte = new Date(from); if (to) filter.date.$lte = new Date(to); }

        const scopeFilter = getScopeFilter(req.user, 'attendance');
        if (scopeFilter.ownEmployeeOnly) {
            const emp = await Employee.findOne({ userId: req.user._id });
            if (emp) filter.employee = emp._id;
            else return res.json([]);
        } else {
            Object.assign(filter, scopeFilter);
        }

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

        const scopeFilter = getScopeFilter(req.user, 'visits');
        Object.assign(filter, scopeFilter);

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

        const scopeFilter = getScopeFilter(req.user, 'devices');
        Object.assign(filter, scopeFilter);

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
