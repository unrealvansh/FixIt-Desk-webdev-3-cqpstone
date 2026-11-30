const EventEmitter = require('events');
const fs = require('fs/promises');
const path = require('path');

// Core Node modules in action: EventEmitter decouples "something happened" from "what we do about it".
// The ticket service only emits; this listener writes an audit trail to logs/activity.log.
const LOG_FILE = path.join(__dirname, '..', '..', 'logs', 'activity.log');

const bus = new EventEmitter();

bus.on('ticket:event', async ({ ticket, action, by }) => {
  if (process.env.NODE_ENV === 'test') return;
  const line = `${new Date().toISOString()} | ${ticket.code} | ${action} | status=${ticket.status} | by=${by.name} (${by.role})\n`;
  try {
    await fs.mkdir(path.dirname(LOG_FILE), { recursive: true });
    await fs.appendFile(LOG_FILE, line);
  } catch (err) {
    console.error('Activity log write failed:', err.message);
  }
});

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
