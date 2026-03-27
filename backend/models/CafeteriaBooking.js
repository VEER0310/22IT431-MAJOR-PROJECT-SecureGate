const mongoose = require('mongoose');

const cafeteriaBookingSchema = new mongoose.Schema({
    employee: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Employee',
        required: true
    },
    menu: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'CafeteriaMenu',
        required: true
    },
    date: {
        type: Date,
        required: true
    },
    status: {
        type: String,
        enum: ['booked', 'consumed', 'cancelled'],
        default: 'booked'
    },
    token: {
        type: String,
        required: true,
        unique: true
    },
    consumedAt: {
        type: Date
    }
}, { timestamps: true });

cafeteriaBookingSchema.index({ employee: 1, date: 1 }, { unique: true });
cafeteriaBookingSchema.index({ token: 1 });

module.exports = mongoose.model('CafeteriaBooking', cafeteriaBookingSchema);
