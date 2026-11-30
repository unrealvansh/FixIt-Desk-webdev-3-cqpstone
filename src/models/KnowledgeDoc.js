const mongoose = require('mongoose');

// Hostel rules / FAQs / how-tos. These are the documents the RAG help desk retrieves from.
const knowledgeDocSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    content: { type: String, required: [true, 'Content is required'], maxlength: 5000 },
    tags: [{ type: String, trim: true, lowercase: true }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('KnowledgeDoc', knowledgeDocSchema);
