const workOrders = require('../services/workOrderService');
const { ok } = require('../utils/respond');

exports.create = async (req, res) => ok(res, await workOrders.create(req.user, req.body), 'Request raised', 201);
exports.list = async (req, res) => ok(res, await workOrders.list(req.user, req.query));
exports.get = async (req, res) => ok(res, await workOrders.get(req.user, req.params.id));
exports.assign = async (req, res) => ok(res, await workOrders.assign(req.user, req.params.id, req.body.technicianId), 'Technician assigned');
exports.autoAssign = async (req, res) => ok(res, await workOrders.autoAssign(req.user, req.params.id), 'Technician auto-assigned');
exports.updateStatus = async (req, res) =>
  ok(res, await workOrders.updateStatus(req.user, req.params.id, req.body.status, req.body.note), 'Status updated');
exports.cancel = async (req, res) => ok(res, await workOrders.cancel(req.user, req.params.id, req.body.note), 'Work order cancelled');
exports.feedback = async (req, res) =>
  ok(res, await workOrders.feedback(req.user, req.params.id, req.body.rating, req.body.feedback), 'Thanks for the feedback');
exports.comment = async (req, res) => ok(res, await workOrders.addComment(req.user, req.params.id, req.body.text), 'Comment added', 201);
exports.affected = async (req, res) => ok(res, await workOrders.toggleAffected(req.user, req.params.id), 'Updated');
