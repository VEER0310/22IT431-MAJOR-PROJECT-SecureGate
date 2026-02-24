const mongoose = require('mongoose');

const accessPolicySchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Policy name is required'],
        trim: true
    },
    zone: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AccessZone',
        required: true
    },
    roles: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Role'
    }],
    timeFrom: {
        type: String,
        required: true
    },
    timeTo: {
        type: String,
        required: true
    },
    daysAllowed: [{
        type: Number,
        min: 0,
        max: 6
    }],
    isActive: {
        type: Boolean,
        default: true
    },
    description: {
        type: String,
        trim: true
    }
}, { timestamps: true });

accessPolicySchema.index({ zone: 1 });
accessPolicySchema.index({ isActive: 1 });

module.exports = mongoose.model('AccessPolicy', accessPolicySchema);
