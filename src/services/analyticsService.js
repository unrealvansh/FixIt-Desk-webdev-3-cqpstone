const WorkOrder = require('../models/WorkOrder');
const { ACTIVE } = require('../constants');

const DAY = 86400000;
const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

async function overview() {
  const now = new Date();
  const since14 = new Date(now - 13 * DAY);
  since14.setHours(0, 0, 0, 0);

  const [counts, closedStats, byCategory, heat, created, resolved, technicians, repeatAssets] = await Promise.all([
    WorkOrder.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: [{ $in: ['$status', ACTIVE] }, 1, 0] } },
          unassigned: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
          overdue: { $sum: { $cond: [{ $and: [{ $in: ['$status', ACTIVE] }, { $lt: ['$dueAt', now] }] }, 1, 0] } },
          preventive: { $sum: { $cond: [{ $eq: ['$source', 'preventive'] }, 1, 0] } },
        },
      },
    ]),
    WorkOrder.aggregate([
      { $match: { resolvedAt: { $ne: null } } },
      {
        $group: {
          _id: null,
          resolved: { $sum: 1 },
          onTime: { $sum: { $cond: [{ $lte: ['$resolvedAt', '$dueAt'] }, 1, 0] } },
          hours: { $avg: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] } },
          rating: { $avg: '$rating' },
        },
      },
    ]),
    WorkOrder.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    WorkOrder.aggregate([
      { $match: { createdAt: { $gte: new Date(now - 30 * DAY) } } },
      { $group: { _id: { block: '$block', category: '$category' }, count: { $sum: 1 } } },
    ]),
    WorkOrder.aggregate([
      { $match: { createdAt: { $gte: since14 } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:30' } }, count: { $sum: 1 } } },
    ]),
    WorkOrder.aggregate([
      { $match: { resolvedAt: { $gte: since14 } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt', timezone: '+05:30' } }, count: { $sum: 1 } } },
    ]),
    WorkOrder.aggregate([
      { $match: { assignedTo: { $ne: null } } },
      {
        $group: {
          _id: '$assignedTo',
          active: { $sum: { $cond: [{ $in: ['$status', ['assigned', 'in_progress']] }, 1, 0] } },
          done: { $sum: { $cond: [{ $ne: ['$resolvedAt', null] }, 1, 0] } },
          onTime: { $sum: { $cond: [{ $and: [{ $ne: ['$resolvedAt', null] }, { $lte: ['$resolvedAt', '$dueAt'] }] }, 1, 0] } },
          rating: { $avg: '$rating' },
        },
      },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'tech' } },
      {
        $project: {
          _id: 0, id: '$_id', name: { $first: '$tech.name' }, skills: { $first: '$tech.skills' },
          active: 1, done: 1, onTime: 1, rating: { $round: ['$rating', 1] },
        },
      },
      { $sort: { active: -1 } },
    ]),
    WorkOrder.aggregate([
      { $match: { asset: { $ne: null }, source: 'request', createdAt: { $gte: new Date(now - 90 * DAY) } } },
      { $group: { _id: '$asset', failures: { $sum: 1 } } },
      { $match: { failures: { $gte: 3 } } },
      { $lookup: { from: 'assets', localField: '_id', foreignField: '_id', as: 'asset' } },
      { $project: { _id: 0, id: '$_id', failures: 1, tag: { $first: '$asset.tag' }, name: { $first: '$asset.name' }, block: { $first: '$asset.block' } } },
      { $sort: { failures: -1 } },
    ]),
  ]);

  const days = [];
  for (let i = 0; i < 14; i++) {
    const key = new Date(since14.getTime() + i * DAY + 5.5 * 3600000).toISOString().slice(0, 10);
    days.push({
      date: key,
      created: created.find((d) => d._id === key)?.count || 0,
      resolved: resolved.find((d) => d._id === key)?.count || 0,
    });
  }

  const c = counts[0] || { total: 0, active: 0, unassigned: 0, overdue: 0, preventive: 0 };
  const s = closedStats[0];
  return {
    ...c,
    resolved: s?.resolved || 0,
    slaCompliance: s ? Math.round((s.onTime / s.resolved) * 100) : null,
    mttrHours: round1(s?.hours),
    avgRating: round1(s?.rating),
    byCategory: Object.fromEntries(byCategory.map((r) => [r._id, r.count])),
    heat: heat.map((r) => ({ block: r._id.block, category: r._id.category, count: r.count })),
    days,
    technicians,
    repeatAssets,
  };
}

module.exports = { overview };
