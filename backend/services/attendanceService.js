// Attendance service — derives attendance from device entry/exit events
// Inspired by enterprise access control systems

const AttendanceLog = require('../models/AttendanceLog');
const Employee = require('../models/Employee');
const Shift = require('../models/Shift');
const DeviceEvent = require('../models/DeviceEvent');

const Holiday = require('../models/Holiday');

// Process a device event and update attendance
const processAttendanceEvent = async (userId, eventType, timestamp) => {
    try {
        const employee = await Employee.findOne({ userId }).populate('shift');
        if (!employee) return null;

        const eventDate = new Date(timestamp);
        const dateOnly = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate());

        let attendanceLog = await AttendanceLog.findOne({
            employee: employee._id,
            date: dateOnly
        });

        if (!attendanceLog) {
            attendanceLog = new AttendanceLog({
                employee: employee._id,
                date: dateOnly,
                shift: employee.shift ? employee.shift._id : null,
                status: 'present'
            });
        }

        if (eventType === 'entry' && !attendanceLog.checkIn) {
            attendanceLog.checkIn = eventDate;

            // Check late arrival
            if (employee.shift) {
                const shift = employee.shift;
                const shiftStart = parseTimeToDate(shift.startTime, dateOnly);
                const graceEnd = new Date(shiftStart.getTime() + (shift.gracePeriod || 15) * 60000);

                if (eventDate > graceEnd) {
                    attendanceLog.status = 'late';
                } else {
                    attendanceLog.status = 'present';
                }
            }
        }

        if (eventType === 'exit') {
            attendanceLog.checkOut = eventDate;

            // Calculate total hours
            if (attendanceLog.checkIn) {
                const diffMs = eventDate - attendanceLog.checkIn;
                attendanceLog.totalHours = Math.round((diffMs / 3600000) * 100) / 100;

                // Check early exit, overtime, and half-day
                if (employee.shift) {
                    const shift = employee.shift;
                    const shiftEnd = parseTimeToDate(shift.endTime, dateOnly);
                    const shiftStart = parseTimeToDate(shift.startTime, dateOnly);
                    const shiftDuration = (shiftEnd - shiftStart) / 3600000;

                    // Enterprise Logic: Half Day if < 4 hours, Present if >= 4 hours but < full shift
                    if (attendanceLog.totalHours < 4) {
                        attendanceLog.status = 'half-day';
                    } else if (eventDate < shiftEnd && attendanceLog.status !== 'late') {
                        attendanceLog.status = 'early-exit';
                    }

                    if (attendanceLog.totalHours > shiftDuration) {
                        attendanceLog.overtimeHours = Math.round((attendanceLog.totalHours - shiftDuration) * 100) / 100;
                        if (attendanceLog.status === 'present') {
                            attendanceLog.status = 'overtime';
                        }
                    }
                }
            }
        }

        await attendanceLog.save();
        return attendanceLog;
    } catch (error) {
        console.error('Attendance processing error:', error.message);
        return null;
    }
};

// Helper to parse time string (HH:MM) to Date object
const parseTimeToDate = (timeStr, dateObj) => {
    const [hours, minutes] = timeStr.split(':').map(Number);
    const result = new Date(dateObj);
    result.setHours(hours, minutes, 0, 0);
    return result;
};

// Generate monthly attendance summary for an employee
const getMonthlyAttendance = async (employeeId, year, month) => {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    const [logs, holidays, employee] = await Promise.all([
        AttendanceLog.find({
            employee: employeeId,
            date: { $gte: startDate, $lte: endDate }
        }).sort({ date: 1 }),
        Holiday.find({
            date: { $gte: startDate, $lte: endDate }
        }),
        Employee.findById(employeeId).populate('shift')
    ]);

    const weeklyOffs = employee?.shift?.weeklyOffs || [0]; // Default Sunday if no shift
    const holidayDates = holidays.map(h => h.date.toISOString().split('T')[0]);

    const summary = {
        totalDays: endDate.getDate(),
        workingDays: 0,
        present: 0,
        absent: 0,
        late: 0,
        earlyExit: 0,
        halfDay: 0,
        overtime: 0,
        holidays: holidays.length,
        weeklyOffs: 0,
        totalHours: 0,
        totalOvertimeHours: 0,
        logs: []
    };

    // Create a map of existing logs for quick lookup
    const logsMap = new Map(logs.map(log => [log.date.toISOString().split('T')[0], log]));

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        if (d > today) break;

        const dateStr = d.toISOString().split('T')[0];
        const dayOfWeek = d.getDay();
        const isWeeklyOff = weeklyOffs.includes(dayOfWeek);
        const isHoliday = holidayDates.includes(dateStr);
        let log = logsMap.get(dateStr);

        if (isWeeklyOff) {
            summary.weeklyOffs++;
            if (!log) log = { date: new Date(d), status: 'weekly-off' };
        } else if (isHoliday) {
            if (!log) log = { date: new Date(d), status: 'holiday' };
        } else {
            summary.workingDays++;
            if (!log) {
                summary.absent++;
                log = { date: new Date(d), status: 'absent' };
            } else {
                switch (log.status) {
                    case 'present': summary.present++; break;
                    case 'late': summary.late++; summary.present++; break;
                    case 'early-exit': summary.earlyExit++; summary.present++; break;
                    case 'overtime': summary.overtime++; summary.present++; break;
                    case 'half-day': summary.halfDay++; summary.present += 0.5; break;
                    case 'absent': summary.absent++; break;
                }
                summary.totalHours += log.totalHours || 0;
                summary.totalOvertimeHours += log.overtimeHours || 0;
            }
        }
        summary.logs.push(log);
    }

    return summary;
};

module.exports = { processAttendanceEvent, getMonthlyAttendance, parseTimeToDate };
