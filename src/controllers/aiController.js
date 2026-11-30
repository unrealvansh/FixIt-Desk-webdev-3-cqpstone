const KnowledgeDoc = require('../models/KnowledgeDoc');
const AppError = require('../utils/AppError');
const ai = require('../services/aiService');
const { retrieve } = require('../services/retriever');

exports.triage = async (req, res) => {
  const { title, description } = req.body;
  if (!title || !description) throw new AppError('Title and description are required', 400);
  res.json({ success: true, data: await ai.triage(String(title).slice(0, 120), String(description).slice(0, 2000)) });
};

// RAG: Retrieve (TF-IDF over knowledge docs) -> Augment (put chunks in prompt) -> Generate (Claude)
exports.ask = async (req, res) => {
  const question = String(req.body.question || '').trim().slice(0, 500);
  if (!question) throw new AppError('Question is required', 400);
  const docs = await KnowledgeDoc.find().select('title content');
  const chunks = retrieve(question, docs, 3);
  res.json({ success: true, data: await ai.answer(question, chunks) });
};
