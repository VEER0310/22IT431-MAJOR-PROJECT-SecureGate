// Attendance service — derives attendance from device entry/exit events
// Inspired by enterprise access control systems

const AttendanceLog = require('../models/AttendanceLog');
const Employee = require('../models/Employee');
const Shift = require('../models/Shift');
const DeviceEvent = require('../models/DeviceEvent');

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

                // Check early exit and overtime
                if (employee.shift) {
                    const shift = employee.shift;
                    const shiftEnd = parseTimeToDate(shift.endTime, dateOnly);
                    const shiftStart = parseTimeToDate(shift.startTime, dateOnly);
                    const shiftDuration = (shiftEnd - shiftStart) / 3600000;

                    if (eventDate < shiftEnd && attendanceLog.status !== 'late') {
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

    const logs = await AttendanceLog.find({
        employee: employeeId,
        date: { $gte: startDate, $lte: endDate }
    }).sort({ date: 1 });

    const summary = {
        totalDays: endDate.getDate(),
        present: 0,
        absent: 0,
        late: 0,
        earlyExit: 0,
        overtime: 0,
        totalHours: 0,
        totalOvertimeHours: 0,
        logs
    };

    logs.forEach(log => {
        switch (log.status) {
            case 'present': summary.present++; break;
            case 'late': summary.late++; summary.present++; break;
            case 'early-exit': summary.earlyExit++; summary.present++; break;
            case 'overtime': summary.overtime++; summary.present++; break;
            case 'absent': summary.absent++; break;
        }
        summary.totalHours += log.totalHours || 0;
        summary.totalOvertimeHours += log.overtimeHours || 0;
    });

    summary.absent = summary.totalDays - summary.present;

    return summary;
};

module.exports = { processAttendanceEvent, getMonthlyAttendance, parseTimeToDate };
