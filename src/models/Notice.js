const mongoose = require('mongoose');
const { BLOCKS } = require('../constants');

const noticeSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    body: { type: String, required: [true, 'Body is required'], trim: true, maxlength: 2000 },
    block: { type: String, enum: [...BLOCKS, null], default: null },
    pinned: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notice', noticeSchema);
