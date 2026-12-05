const CATEGORIES = ['plumbing', 'electrical', 'carpentry', 'internet', 'housekeeping', 'civil', 'other'];
const PRIORITIES = ['low', 'medium', 'high'];
const STATUSES = ['open', 'assigned', 'in_progress', 'resolved', 'closed', 'cancelled'];
const BLOCKS = ['A', 'B', 'C', 'D'];
const SLA_HOURS = { high: 4, medium: 24, low: 72 };
const ACTIVE = ['open', 'assigned', 'in_progress'];

module.exports = { CATEGORIES, PRIORITIES, STATUSES, BLOCKS, SLA_HOURS, ACTIVE };
