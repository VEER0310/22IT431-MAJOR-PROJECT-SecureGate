const mongoose = require('mongoose');

const holidaySchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Holiday name is required'],
        trim: true
    },
    date: {
        type: Date,
        required: [true, 'Holiday date is required']
    },
    type: {
        type: String,
        enum: ['national', 'optional', 'restricted'],
        default: 'national'
    },
    description: {
        type: String,
        trim: true
    }
}, { timestamps: true });

holidaySchema.index({ date: 1 });
holidaySchema.index({ type: 1 });

module.exports = mongoose.model('Holiday', holidaySchema);
