const mongoose = require('mongoose');
const { CATEGORIES, PRIORITIES, STATUSES, BLOCKS, SLA_HOURS, ACTIVE } = require('../constants');

const { ObjectId } = mongoose.Schema.Types;

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    note: { type: String, maxlength: 500 },
    by: { type: ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema({
  by: { type: ObjectId, ref: 'User', required: true },
  text: { type: String, required: true, trim: true, maxlength: 1000 },
  at: { type: Date, default: Date.now },
});

const workOrderSchema = new mongoose.Schema(
  {
    code: { type: String, unique: true },
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 2000 },
    category: { type: String, enum: CATEGORIES, default: 'other' },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    block: { type: String, enum: BLOCKS, required: [true, 'Block is required'] },
    location: { type: String, trim: true, maxlength: 60 },
    scope: { type: String, enum: ['room', 'common'], default: 'room' },
    source: { type: String, enum: ['request', 'preventive'], default: 'request' },
    status: { type: String, enum: STATUSES, default: 'open' },
    raisedBy: { type: ObjectId, ref: 'User' },
    assignedTo: { type: ObjectId, ref: 'User', default: null },
    asset: { type: ObjectId, ref: 'Asset', default: null },
    plan: { type: ObjectId, ref: 'MaintenancePlan', default: null },
    affected: [{ type: ObjectId, ref: 'User' }],
    dueAt: Date,
    resolvedAt: Date,
    escalated: { type: Boolean, default: false },
    history: [historySchema],
    comments: [commentSchema],
    rating: { type: Number, min: 1, max: 5 },
    feedback: { type: String, maxlength: 500 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

workOrderSchema.index({ status: 1, block: 1, category: 1 });
workOrderSchema.index({ dueAt: 1 });

workOrderSchema.virtual('overdue').get(function () {
  if (!this.dueAt) return false;
  if (ACTIVE.includes(this.status)) return Date.now() > this.dueAt.getTime();
  return Boolean(this.resolvedAt && this.resolvedAt > this.dueAt);
});

workOrderSchema.virtual('affectedCount').get(function () {
  return (this.affected?.length || 0) + 1;
});

workOrderSchema.pre('save', function () {
  if (!this.code) this.code = 'WO-' + Date.now().toString(36).toUpperCase().slice(-5) + Math.floor(Math.random() * 90 + 10);
  if (!this.dueAt) this.dueAt = new Date((this.createdAt || Date.now()).valueOf() + SLA_HOURS[this.priority] * 3600000);
});

module.exports = mongoose.model('WorkOrder', workOrderSchema);
