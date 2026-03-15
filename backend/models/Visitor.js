const mongoose = require('mongoose');

const visitorSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Visitor name is required'],
        trim: true
    },
    phone: {
        type: String,
        required: [true, 'Phone number is required'],
        trim: true
    },
    email: {
        type: String,
        trim: true,
        lowercase: true
    },
    photo: {
        type: String
    },
    company: {
        type: String,
        trim: true
    },
    idType: {
        type: String,
        enum: ['Aadhar', 'PAN', 'Driving License', 'Passport', 'Other'],
        default: 'Other'
    },
    idNumber: {
        type: String,
        trim: true
    },
    isBlacklisted: {
        type: Boolean,
        default: false
    },
    blacklistReason: {
        type: String,
        trim: true
    },
    linkedUserId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    reputationScore: {
        type: Number,
        default: 100,
        min: 0,
        max: 100
    },
    isWatchlisted: {
        type: Boolean,
        default: false
    },
    watchlistReason: {
        type: String,
        trim: true
    },
    emergencyContact: {
        type: String,
        trim: true
    },
    designation: {
        type: String,
        trim: true
    },
    visitHistory: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Visit'
    }]
}, { timestamps: true });

visitorSchema.index({ phone: 1 });
visitorSchema.index({ isBlacklisted: 1 });
visitorSchema.index({ name: 'text' });

module.exports = mongoose.model('Visitor', visitorSchema);
