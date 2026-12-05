const Asset = require('../models/Asset');
const WorkOrder = require('../models/WorkOrder');
const AppError = require('../utils/AppError');
const { ok } = require('../utils/respond');

const FIELDS = ['tag', 'name', 'category', 'block', 'location', 'installedOn', 'status'];
const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));
const DAY = 86400000;

exports.list = async (req, res) => {
  const filter = {};
  if (req.query.block) filter.block = req.query.block;
  if (req.query.status) filter.status = req.query.status;
  const assets = await Asset.find(filter).sort({ block: 1, tag: 1 }).lean();
  const counts = await WorkOrder.aggregate([
    { $match: { asset: { $in: assets.map((a) => a._id) }, source: 'request', createdAt: { $gte: new Date(Date.now() - 90 * DAY) } } },
    { $group: { _id: '$asset', failures: { $sum: 1 } } },
  ]);
  const failuresOf = (id) => counts.find((c) => String(c._id) === String(id))?.failures || 0;
  ok(res, assets.map((a) => ({ ...a, failures90d: failuresOf(a._id) })));
};

exports.get = async (req, res) => {
  const asset = await Asset.findById(req.params.id);
  if (!asset) throw new AppError('Asset not found', 404);
  const history = await WorkOrder.find({ asset: asset._id })
    .sort({ createdAt: -1 })
    .select('code title status priority source createdAt resolvedAt dueAt assignedTo')
    .populate('assignedTo', 'name');
  const since = Date.now() - 90 * DAY;
  const failures90d = history.filter((w) => w.source === 'request' && w.createdAt.getTime() >= since).length;
  ok(res, { asset, history, failures90d, replaceSuggested: failures90d >= 3 });
};

exports.create = async (req, res) => ok(res, await Asset.create(pick(req.body)), 'Asset added', 201);

exports.update = async (req, res) => {
  const asset = await Asset.findByIdAndUpdate(req.params.id, pick(req.body), { returnDocument: 'after', runValidators: true });
  if (!asset) throw new AppError('Asset not found', 404);
  ok(res, asset, 'Asset updated');
};

exports.remove = async (req, res) => {
  const linked = await WorkOrder.exists({ asset: req.params.id });
  if (linked) throw new AppError('Asset has work order history. Mark it retired instead', 409);
  const asset = await Asset.findByIdAndDelete(req.params.id);
  if (!asset) throw new AppError('Asset not found', 404);
  ok(res, null, 'Asset deleted');
};
