const mongoose = require('mongoose');
const { CATEGORIES, BLOCKS } = require('../constants');

const assetSchema = new mongoose.Schema(
  {
    tag: { type: String, required: [true, 'Asset tag is required'], unique: true, uppercase: true, trim: true, maxlength: 20 },
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    category: { type: String, enum: CATEGORIES, default: 'other' },
    block: { type: String, enum: BLOCKS, required: [true, 'Block is required'] },
    location: { type: String, trim: true, maxlength: 60 },
    installedOn: Date,
    status: { type: String, enum: ['working', 'under_repair', 'retired'], default: 'working' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Asset', assetSchema);
