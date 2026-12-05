const mongoose = require('mongoose');
const { CATEGORIES, PRIORITIES, BLOCKS } = require('../constants');

const planSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000, default: 'Scheduled preventive maintenance' },
    category: { type: String, enum: CATEGORIES, default: 'other' },
    priority: { type: String, enum: PRIORITIES, default: 'low' },
    block: { type: String, enum: BLOCKS, required: [true, 'Block is required'] },
    location: { type: String, trim: true, maxlength: 60 },
    asset: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', default: null },
    everyDays: { type: Number, required: [true, 'Repeat interval is required'], min: 1, max: 365 },
    nextDueAt: { type: Date, required: true },
    lastRunAt: Date,
    active: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MaintenancePlan', planSchema);
