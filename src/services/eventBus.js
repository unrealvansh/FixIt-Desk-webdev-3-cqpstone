const EventEmitter = require('events');
const fs = require('fs/promises');
const path = require('path');
const Notification = require('../models/Notification');
const User = require('../models/User');

const LOG_FILE = path.join(__dirname, '..', '..', 'logs', 'activity.log');
const bus = new EventEmitter();

const label = (order) => `${order.code} "${order.title}"`;
const idOf = (ref) => (ref?._id ?? ref)?.toString();

async function notify(userIds, text, order) {
  const ids = [...new Set(userIds.map(idOf).filter(Boolean))];
  if (ids.length) await Notification.insertMany(ids.map((user) => ({ user, text, workOrder: order._id })));
}

async function audit(order, action, by) {
  if (process.env.NODE_ENV === 'test') return;
  const who = by ? `${by.name} (${by.role})` : 'system';
  const line = `${new Date().toISOString()} | ${order.code} | ${action} | status=${order.status} | by=${who}\n`;
  await fs.mkdir(path.dirname(LOG_FILE), { recursive: true });
  await fs.appendFile(LOG_FILE, line);
}

async function handle({ order, action, by }) {
  const actor = idOf(by);
  const others = (ids) => ids.filter((id) => idOf(id) !== actor);
  const people = [order.raisedBy, ...order.affected];

  if (action === 'assigned') {
    await notify(others([order.assignedTo]), `New job assigned: ${label(order)}`, order);
    await notify(others(people), `${label(order)} has been assigned to a technician`, order);
  } else if (action === 'in_progress' || action === 'resolved') {
    const word = action === 'resolved' ? 'is resolved, please rate the work' : 'is now being worked on';
    await notify(others(people), `${label(order)} ${word}`, order);
  } else if (action === 'commented') {
    await notify(others([order.raisedBy, order.assignedTo]), `New comment on ${label(order)}`, order);
  } else if (action === 'escalated') {
    const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
    await notify(admins, `SLA breached: ${label(order)} is past its due time`, order);
  }
  await audit(order, action, by);
}

bus.on('workorder', (event) => handle(event).catch((err) => console.error('Event handling failed:', err.message)));

async function readRecentActivity(limit = 50) {
  try {
    const text = await fs.readFile(LOG_FILE, 'utf8');
    return text.trim().split('\n').filter(Boolean).slice(-limit).reverse();
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

module.exports = { bus, readRecentActivity };
