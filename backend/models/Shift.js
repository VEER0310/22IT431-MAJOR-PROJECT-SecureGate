const mongoose = require('mongoose');

const shiftSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Shift name is required'],
        trim: true,
        unique: true
    },
    type: {
        type: String,
        required: true,
        enum: ['fixed', 'flexible', 'rotational']
    },
    startTime: {
        type: String,
        required: true
    },
    endTime: {
        type: String,
        required: true
    },
    gracePeriod: {
        type: Number,
        default: 15
    },
    breakDuration: {
        type: Number,
        default: 60
    },
    weeklyOffs: [{
        type: Number,
        min: 0,
        max: 6
    }],
    isActive: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

shiftSchema.index({ name: 1 });
shiftSchema.index({ type: 1 });

module.exports = mongoose.model('Shift', shiftSchema);
