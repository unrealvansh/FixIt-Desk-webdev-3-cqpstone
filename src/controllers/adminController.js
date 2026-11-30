const User = require('../models/User');
const KnowledgeDoc = require('../models/KnowledgeDoc');
const AppError = require('../utils/AppError');
const tickets = require('../services/ticketService');
const { readRecentActivity } = require('../services/eventBus');
const { publicUser } = require('./authController');

exports.listUsers = async (req, res) => {
  const filter = req.query.role ? { role: req.query.role } : {};
  const users = await User.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, data: users.map((u) => ({ ...publicUser(u), isActive: u.isActive })) });
};

exports.createTechnician = async (req, res) => {
  const { name, email, password, phone, skills } = req.body;
  const user = await User.create({ name, email, password, phone, skills, role: 'technician' });
  res.status(201).json({ success: true, message: 'Technician created', data: publicUser(user) });
};

exports.setUserStatus = async (req, res) => {
  if (typeof req.body.isActive !== 'boolean') throw new AppError('isActive must be true or false', 400);
  if (String(req.params.id) === String(req.user._id)) throw new AppError('You cannot deactivate yourself', 400);
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: req.body.isActive }, { returnDocument: 'after' });
  if (!user) throw new AppError('User not found', 404);
  res.json({ success: true, message: `User ${user.isActive ? 'activated' : 'deactivated'}`, data: { ...publicUser(user), isActive: user.isActive } });
};

exports.stats = async (req, res) => res.json({ success: true, data: await tickets.stats() });

exports.activity = async (req, res) =>
  res.json({ success: true, data: await readRecentActivity(Math.min(200, Number(req.query.limit) || 50)) });

// Knowledge base (documents used by the RAG help desk)
exports.listDocs = async (req, res) => res.json({ success: true, data: await KnowledgeDoc.find().sort({ updatedAt: -1 }) });

exports.createDoc = async (req, res) => {
  const { title, content, tags } = req.body;
  const doc = await KnowledgeDoc.create({ title, content, tags, createdBy: req.user._id });
  res.status(201).json({ success: true, message: 'Document added', data: doc });
};

exports.updateDoc = async (req, res) => {
  const { title, content, tags } = req.body;
  const doc = await KnowledgeDoc.findByIdAndUpdate(req.params.id, { title, content, tags }, { returnDocument: 'after', runValidators: true });
  if (!doc) throw new AppError('Document not found', 404);
  res.json({ success: true, message: 'Document updated', data: doc });
};

exports.deleteDoc = async (req, res) => {
  const doc = await KnowledgeDoc.findByIdAndDelete(req.params.id);
  if (!doc) throw new AppError('Document not found', 404);
  res.json({ success: true, message: 'Document deleted' });
};
