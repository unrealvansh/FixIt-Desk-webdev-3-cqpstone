const MaintenancePlan = require('../models/MaintenancePlan');
const workOrders = require('./workOrderService');

const DAY = 86400000;

async function runDuePlans(now = new Date()) {
  const due = await MaintenancePlan.find({ active: true, nextDueAt: { $lte: now } });
  for (const plan of due) {
    await workOrders.createFromPlan(plan);
    plan.lastRunAt = now;
    while (plan.nextDueAt <= now) plan.nextDueAt = new Date(plan.nextDueAt.getTime() + plan.everyDays * DAY);
    await plan.save();
  }
  return due.length;
}

async function tick() {
  try {
    const generated = await runDuePlans();
    const escalated = await workOrders.escalateOverdue();
    if (generated || escalated) console.log(`Scheduler: ${generated} preventive work orders, ${escalated} escalations`);
  } catch (err) {
    console.error('Scheduler failed:', err.message);
  }
}

function startScheduler(everyMs = 60000) {
  tick();
  return setInterval(tick, everyMs);
}

module.exports = { startScheduler, runDuePlans };
