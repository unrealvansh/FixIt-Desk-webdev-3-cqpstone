const User = require('../models/User');
const WorkOrder = require('../models/WorkOrder');
const AppError = require('../utils/AppError');
const analytics = require('../services/analyticsService');
const { readRecentActivity } = require('../services/eventBus');
const { ok } = require('../utils/respond');

exports.listUsers = async (req, res) => {
  const filter = req.query.role ? { role: req.query.role } : {};
  const users = await User.find(filter).sort({ role: 1, name: 1 });
  ok(res, users.map((u) => u.toPublic()));
};

exports.createTechnician = async (req, res) => {
  const { name, email, password, phone, skills } = req.body;
  const user = await User.create({ name, email, password, phone, skills, role: 'technician' });
  ok(res, user.toPublic(), 'Technician added', 201);
};

exports.setUserStatus = async (req, res) => {
  if (typeof req.body.isActive !== 'boolean') throw new AppError('isActive must be true or false', 400);
  if (String(req.params.id) === String(req.user._id)) throw new AppError('You cannot deactivate yourself', 400);
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: req.body.isActive }, { returnDocument: 'after' });
  if (!user) throw new AppError('User not found', 404);
  ok(res, user.toPublic(), `User ${user.isActive ? 'activated' : 'deactivated'}`);
};

exports.overview = async (req, res) => ok(res, await analytics.overview());

exports.activity = async (req, res) => ok(res, await readRecentActivity(Math.min(200, Number(req.query.limit) || 50)));

const csvCell = (value) => {
  const s = value == null ? '' : String(value);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

exports.exportCsv = async (req, res) => {
  const rows = await WorkOrder.find().sort({ createdAt: -1 }).populate('raisedBy assignedTo', 'name');
  const header = ['code', 'title', 'category', 'priority', 'block', 'location', 'source', 'status', 'raised_by', 'technician', 'created_at', 'due_at', 'resolved_at', 'overdue', 'rating'];
  const lines = rows.map((w) => [
    w.code, w.title, w.category, w.priority, w.block, w.location, w.source, w.status,
    w.raisedBy?.name, w.assignedTo?.name, w.createdAt?.toISOString(), w.dueAt?.toISOString(),
    w.resolvedAt?.toISOString(), w.overdue, w.rating,
  ].map(csvCell).join(','));
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="work-orders-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send([header.join(','), ...lines].join('\n'));
};
