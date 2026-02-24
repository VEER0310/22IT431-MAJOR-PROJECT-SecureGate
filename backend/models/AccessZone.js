const mongoose = require('mongoose');

const accessZoneSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Zone name is required'],
        unique: true,
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    allowedRoles: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Role'
    }],
    allowedShifts: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Shift'
    }],
    timeRestrictions: {
        enabled: { type: Boolean, default: false },
        startTime: { type: String },
        endTime: { type: String },
        daysAllowed: [{ type: Number, min: 0, max: 6 }]
    },
    isActive: {
        type: Boolean,
        default: true
    },
    maxCapacity: {
        type: Number,
        default: 100
    },
    currentOccupancy: {
        type: Number,
        default: 0
    }
}, { timestamps: true });

accessZoneSchema.index({ name: 1 });
accessZoneSchema.index({ isActive: 1 });

module.exports = mongoose.model('AccessZone', accessZoneSchema);
