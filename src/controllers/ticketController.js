const tickets = require('../services/ticketService');

const ok = (res, data, message, status = 200) => res.status(status).json({ success: true, message, data });

exports.create = async (req, res) => ok(res, await tickets.create(req.user, req.body), 'Complaint raised', 201);
exports.list = async (req, res) => ok(res, await tickets.list(req.user, req.query));
exports.get = async (req, res) => ok(res, await tickets.get(req.user, req.params.id));
exports.assign = async (req, res) => ok(res, await tickets.assign(req.user, req.params.id, req.body.technicianId), 'Technician assigned');
exports.updateStatus = async (req, res) =>
  ok(res, await tickets.updateStatus(req.user, req.params.id, req.body.status, req.body.note), 'Status updated');
exports.cancel = async (req, res) => ok(res, await tickets.cancel(req.user, req.params.id, req.body?.note), 'Complaint cancelled');
exports.feedback = async (req, res) =>
  ok(res, await tickets.feedback(req.user, req.params.id, req.body.rating, req.body.feedback), 'Thanks for the feedback');
exports.comment = async (req, res) => ok(res, await tickets.addComment(req.user, req.params.id, req.body.text), 'Comment added', 201);
