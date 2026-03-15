const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true,
        enum: ['Super Admin', 'Admin', 'HR', 'Security', 'Receptionist', 'Employee', 'Visitor Host', 'Visitor']
    },
    permissions: [{
        type: String
    }],
    createdAt: {
        type: Date,
        default: Date.now
    }
}, { timestamps: true });

roleSchema.index({ name: 1 });

module.exports = mongoose.model('Role', roleSchema);
