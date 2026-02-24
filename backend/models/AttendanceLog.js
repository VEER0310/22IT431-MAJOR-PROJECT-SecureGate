const mongoose = require('mongoose');

const attendanceLogSchema = new mongoose.Schema({
    employee: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Employee',
        required: true
    },
    date: {
        type: Date,
        required: true
    },
    shift: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Shift'
    },
    checkIn: {
        type: Date
    },
    checkOut: {
        type: Date
    },
    status: {
        type: String,
        enum: ['present', 'absent', 'late', 'early-exit', 'overtime', 'half-day', 'on-leave'],
        default: 'absent'
    },
    totalHours: {
        type: Number,
        default: 0
    },
    overtimeHours: {
        type: Number,
        default: 0
    },
    correctionRequested: {
        type: Boolean,
        default: false
    },
    correctionApproved: {
        type: Boolean,
        default: false
    },
    correctionDetails: {
        requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reason: String,
        originalCheckIn: Date,
        originalCheckOut: Date,
        requestedAt: Date,
        approvedAt: Date
    }
}, { timestamps: true });

attendanceLogSchema.index({ employee: 1, date: 1 });
attendanceLogSchema.index({ date: 1 });
attendanceLogSchema.index({ status: 1 });
attendanceLogSchema.index({ correctionRequested: 1, correctionApproved: 1 });

module.exports = mongoose.model('AttendanceLog', attendanceLogSchema);
