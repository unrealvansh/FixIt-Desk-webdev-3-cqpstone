const Notification = require('../models/Notification');
const { ok } = require('../utils/respond');

exports.list = async (req, res) => {
  const [items, unread] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  ok(res, { items, unread });
};

exports.readAll = async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  ok(res, null, 'All caught up');
};
