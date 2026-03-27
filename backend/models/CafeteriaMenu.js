const mongoose = require('mongoose');

const cafeteriaMenuSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true,
        unique: true
    },
    mealType: {
        type: String,
        enum: ['Breakfast', 'Lunch', 'Dinner', 'Snacks'],
        default: 'Lunch'
    },
    items: [{
        name: String,
        description: String,
        isVegetarian: { type: Boolean, default: true }
    }],
    isActive: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

cafeteriaMenuSchema.index({ date: 1 });

module.exports = mongoose.model('CafeteriaMenu', cafeteriaMenuSchema);
