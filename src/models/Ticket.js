const mongoose = require('mongoose');

const CATEGORIES = ['plumbing', 'electrical', 'carpentry', 'internet', 'cleaning', 'other'];
const PRIORITIES = ['low', 'medium', 'high'];
const STATUSES = ['open', 'assigned', 'in_progress', 'resolved', 'closed', 'cancelled'];

// Embedded sub-documents: they only make sense inside their ticket, so we embed them.
const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    note: { type: String, maxlength: 500 },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema({
  by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true, trim: true, maxlength: 1000 },
  at: { type: Date, default: Date.now },
});

const ticketSchema = new mongoose.Schema(
  {
    code: { type: String, unique: true },
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 2000 },
    category: { type: String, enum: CATEGORIES, default: 'other' },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    location: { type: String, trim: true, maxlength: 60 },
    status: { type: String, enum: STATUSES, default: 'open' },
    // References: users live in their own collection and are shared across many tickets.
    raisedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    history: [historySchema],
    comments: [commentSchema],
    rating: { type: Number, min: 1, max: 5 },
    feedback: { type: String, maxlength: 500 },
    resolvedAt: Date,
  },
  { timestamps: true }
);

ticketSchema.index({ status: 1, category: 1 });

ticketSchema.pre('save', function () {
  if (!this.code) this.code = 'FX-' + Date.now().toString(36).toUpperCase().slice(-5) + Math.floor(Math.random() * 90 + 10);
});

module.exports = mongoose.model('Ticket', ticketSchema);
Object.assign(module.exports, { CATEGORIES, PRIORITIES, STATUSES });
