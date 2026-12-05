const Notice = require('../models/Notice');
const AppError = require('../utils/AppError');
const { ok } = require('../utils/respond');

exports.list = async (req, res) => {
  const filter = req.user.role === 'resident' ? { block: { $in: [null, req.user.block] } } : {};
  ok(res, await Notice.find(filter).sort({ pinned: -1, createdAt: -1 }).limit(50).populate('createdBy', 'name'));
};

exports.create = async (req, res) => {
  const { title, body, block, pinned } = req.body;
  const notice = await Notice.create({ title, body, block: block || null, pinned: Boolean(pinned), createdBy: req.user._id });
  ok(res, notice, 'Notice published', 201);
};

exports.remove = async (req, res) => {
  const notice = await Notice.findByIdAndDelete(req.params.id);
  if (!notice) throw new AppError('Notice not found', 404);
  ok(res, null, 'Notice removed');
};
