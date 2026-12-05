const MaintenancePlan = require('../models/MaintenancePlan');
const AppError = require('../utils/AppError');
const workOrders = require('../services/workOrderService');
const { ok } = require('../utils/respond');

const FIELDS = ['title', 'description', 'category', 'priority', 'block', 'location', 'asset', 'everyDays', 'nextDueAt', 'active'];
const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined && body[f] !== '').map((f) => [f, body[f]]));

exports.list = async (req, res) => ok(res, await MaintenancePlan.find().sort({ nextDueAt: 1 }).populate('asset', 'tag name'));

exports.create = async (req, res) => {
  const data = pick(req.body);
  data.nextDueAt ??= new Date();
  ok(res, await MaintenancePlan.create({ ...data, createdBy: req.user._id }), 'Plan created', 201);
};

exports.update = async (req, res) => {
  const plan = await MaintenancePlan.findByIdAndUpdate(req.params.id, pick(req.body), { returnDocument: 'after', runValidators: true });
  if (!plan) throw new AppError('Plan not found', 404);
  ok(res, plan, 'Plan updated');
};

exports.remove = async (req, res) => {
  const plan = await MaintenancePlan.findByIdAndDelete(req.params.id);
  if (!plan) throw new AppError('Plan not found', 404);
  ok(res, null, 'Plan deleted');
};

exports.runNow = async (req, res) => {
  const plan = await MaintenancePlan.findById(req.params.id);
  if (!plan) throw new AppError('Plan not found', 404);
  const order = await workOrders.createFromPlan(plan, req.user);
  plan.lastRunAt = new Date();
  await plan.save();
  ok(res, order, `Work order ${order.code} created`, 201);
};
