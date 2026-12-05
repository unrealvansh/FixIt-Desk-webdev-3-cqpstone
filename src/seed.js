const User = require('./models/User');
const WorkOrder = require('./models/WorkOrder');
const Asset = require('./models/Asset');
const MaintenancePlan = require('./models/MaintenancePlan');
const Notice = require('./models/Notice');
const Notification = require('./models/Notification');
const { SLA_HOURS } = require('./constants');

const DEMO_PASSWORD = 'Pass@123';
const HOUR = 3600000;
const DAY = 24 * HOUR;

function random(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const ISSUES = [
  { category: 'plumbing', title: 'Tap leaking in washroom', description: 'Tap keeps dripping even when fully closed.', priority: 'medium' },
  { category: 'plumbing', title: 'No hot water from geyser', description: 'Geyser light is on but the water stays cold.', priority: 'medium', asset: 'GEY-B2-01' },
  { category: 'plumbing', title: 'Washroom drain blocked', description: 'Water collecting on the floor, drain is slow.', priority: 'high', scope: 'common' },
  { category: 'electrical', title: 'Tube light flickering', description: 'Tube light flickers and switches off after a few minutes.', priority: 'low' },
  { category: 'electrical', title: 'Socket sparking near bed', description: 'Small sparks when plugging in a charger.', priority: 'high' },
  { category: 'electrical', title: 'Corridor lights not working', description: 'Half the corridor is dark after 8 PM.', priority: 'medium', scope: 'common' },
  { category: 'electrical', title: 'AC not cooling', description: 'AC runs but the room does not cool down.', priority: 'medium', asset: 'AC-A1-03' },
  { category: 'internet', title: 'Wi-Fi down on the floor', description: 'No internet on the whole floor since morning.', priority: 'high', scope: 'common', asset: 'RTR-C3-01' },
  { category: 'internet', title: 'LAN port not working', description: 'LAN cable shows no connection in the room.', priority: 'low' },
  { category: 'carpentry', title: 'Cupboard hinge broken', description: 'Left door of the cupboard has come off.', priority: 'low' },
  { category: 'carpentry', title: 'Door lock jammed', description: 'Key turns but the lock does not open.', priority: 'high' },
  { category: 'housekeeping', title: 'Garbage not collected', description: 'Floor bin overflowing for two days.', priority: 'low', scope: 'common' },
  { category: 'housekeeping', title: 'Cockroaches in pantry', description: 'Pantry needs pest control.', priority: 'medium', scope: 'common' },
  { category: 'civil', title: 'Ceiling seepage', description: 'Damp patch on the ceiling is growing.', priority: 'medium' },
];

async function seed() {
  await Promise.all([User, WorkOrder, Asset, MaintenancePlan, Notice, Notification].map((m) => m.deleteMany({})));
  const rand = random(42);
  const pickOne = (list) => list[Math.floor(rand() * list.length)];
  const now = Date.now();

  const make = (data) => User.create({ password: DEMO_PASSWORD, ...data });
  const admin = await make({ name: 'Estate Office', email: 'admin@fixitdesk.test', role: 'admin', phone: '9000000001' });
  const techs = [
    await make({ name: 'Ravi Kumar', email: 'ravi@fixitdesk.test', role: 'technician', phone: '9000000002', skills: ['plumbing', 'civil'] }),
    await make({ name: 'Sana Shaikh', email: 'sana@fixitdesk.test', role: 'technician', phone: '9000000003', skills: ['electrical', 'internet'] }),
    await make({ name: 'Mohan Das', email: 'mohan@fixitdesk.test', role: 'technician', phone: '9000000004', skills: ['carpentry', 'civil'] }),
    await make({ name: 'Priya Nair', email: 'priya@fixitdesk.test', role: 'technician', phone: '9000000005', skills: ['housekeeping', 'plumbing'] }),
  ];
  const residents = [
    await make({ name: 'Aman Verma', email: 'aman@fixitdesk.test', block: 'B', room: 'B-204', phone: '9000000011' }),
    await make({ name: 'Neha Patil', email: 'neha@fixitdesk.test', block: 'A', room: 'A-112', phone: '9000000012' }),
    await make({ name: 'Kabir Singh', email: 'kabir@fixitdesk.test', block: 'C', room: 'C-310', phone: '9000000013' }),
    await make({ name: 'Riya Sharma', email: 'riya@fixitdesk.test', block: 'B', room: 'B-215', phone: '9000000014' }),
    await make({ name: 'Arjun Mehta', email: 'arjun@fixitdesk.test', block: 'D', room: 'D-008', phone: '9000000015' }),
    await make({ name: 'Ishita Rao', email: 'ishita@fixitdesk.test', block: 'A', room: 'A-201', phone: '9000000016' }),
  ];

  const assetRows = [
    ['GEY-B2-01', 'Geyser 25L, washroom 2', 'plumbing', 'B', 'Floor 2 washroom'],
    ['GEY-A1-02', 'Geyser 25L, washroom 1', 'plumbing', 'A', 'Floor 1 washroom'],
    ['AC-A1-03', 'Split AC 1.5T', 'electrical', 'A', 'Common room'],
    ['RTR-C3-01', 'Wi-Fi access point', 'internet', 'C', 'Floor 3 corridor'],
    ['RTR-B2-01', 'Wi-Fi access point', 'internet', 'B', 'Floor 2 corridor'],
    ['PMP-D0-01', 'Water pump 2HP', 'plumbing', 'D', 'Pump room'],
    ['TNK-B0-01', 'Overhead water tank', 'plumbing', 'B', 'Terrace'],
    ['EXT-A0-01', 'Fire extinguisher set', 'other', 'A', 'Ground floor lobby'],
    ['DG-C0-01', 'Diesel generator 62.5 kVA', 'electrical', 'C', 'Service yard'],
  ];
  const assets = {};
  for (const [tag, name, category, block, location] of assetRows) {
    assets[tag] = await Asset.create({ tag, name, category, block, location, installedOn: new Date('2023-07-01') });
  }

  const orders = [];
  for (let daysAgo = 13; daysAgo >= 0; daysAgo--) {
    const count = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const issue = pickOne(ISSUES);
      const resident = issue.asset
        ? residents.find((r) => r.block === assets[issue.asset].block) || pickOne(residents)
        : pickOne(residents);
      const createdAt = new Date(now - daysAgo * DAY - Math.floor(rand() * 10) * HOUR);
      const slaMs = SLA_HOURS[issue.priority] * HOUR;
      const tech = techs.find((t) => t.skills.includes(issue.category)) || techs[0];
      const age = now - createdAt.getTime();

      const doc = {
        title: issue.title,
        description: issue.description,
        category: issue.category,
        priority: issue.priority,
        scope: issue.scope || 'room',
        block: resident.block,
        location: issue.scope === 'common' ? `Block ${resident.block} common area` : resident.room,
        asset: issue.asset ? assets[issue.asset]._id : null,
        raisedBy: resident._id,
        createdAt,
        dueAt: new Date(createdAt.getTime() + slaMs),
        history: [{ status: 'open', note: 'Request raised', by: resident._id, at: createdAt }],
      };

      const roll = rand();
      const stage = age > 2 * DAY ? (roll < 0.08 ? 'cancelled' : 'closed') : roll < 0.3 ? 'open' : roll < 0.55 ? 'assigned' : roll < 0.75 ? 'in_progress' : 'resolved';
      if (stage === 'cancelled') {
        doc.status = 'cancelled';
        doc.history.push({ status: 'cancelled', note: 'Fixed on its own', by: resident._id, at: new Date(createdAt.getTime() + HOUR) });
      } else if (stage !== 'open') {
        const assignedAt = new Date(createdAt.getTime() + slaMs * 0.1);
        doc.assignedTo = tech._id;
        doc.status = 'assigned';
        doc.history.push({ status: 'assigned', note: `Assigned to ${tech.name}`, by: admin._id, at: assignedAt });
        if (stage !== 'assigned') {
          doc.status = 'in_progress';
          doc.history.push({ status: 'in_progress', by: tech._id, at: new Date(createdAt.getTime() + slaMs * 0.3) });
        }
        if (stage === 'resolved' || stage === 'closed') {
          const late = rand() < 0.15;
          const resolvedAt = new Date(Math.min(now - HOUR, createdAt.getTime() + slaMs * (late ? 1.4 : 0.4 + rand() * 0.5)));
          doc.status = 'resolved';
          doc.resolvedAt = resolvedAt;
          doc.history.push({ status: 'resolved', note: 'Work completed', by: tech._id, at: resolvedAt });
          if (stage === 'closed') {
            doc.status = 'closed';
            doc.rating = late ? 3 : 4 + Math.round(rand());
            doc.history.push({ status: 'closed', note: `Rated ${doc.rating}/5`, by: resident._id, at: new Date(resolvedAt.getTime() + 2 * HOUR) });
          }
        }
      }
      if (doc.scope === 'common' && doc.status !== 'cancelled') {
        doc.affected = residents.filter((r) => r.block === resident.block && !r._id.equals(resident._id)).map((r) => r._id);
      }
      orders.push(doc);
    }
  }

  orders.push({
    title: 'Geyser tripping the MCB',
    description: 'Geyser trips the MCB as soon as it is switched on.',
    category: 'electrical',
    priority: 'high',
    block: 'B',
    location: 'Floor 2 washroom',
    scope: 'common',
    asset: assets['GEY-B2-01']._id,
    raisedBy: residents[0]._id,
    affected: [residents[3]._id],
    createdAt: new Date(now - 7 * HOUR),
    dueAt: new Date(now - 3 * HOUR),
    status: 'open',
    history: [{ status: 'open', note: 'Request raised', by: residents[0]._id, at: new Date(now - 7 * HOUR) }],
    comments: [{ by: residents[3]._id, text: 'Same problem since yesterday night, no hot water at all.', at: new Date(now - 6 * HOUR) }],
  });

  for (const doc of orders) await new WorkOrder(doc).save();

  await MaintenancePlan.insertMany([
    { title: 'Overhead tank cleaning', description: 'Drain, scrub and disinfect the overhead tank.', category: 'plumbing', block: 'B', location: 'Terrace', asset: assets['TNK-B0-01']._id, everyDays: 90, nextDueAt: new Date(now - HOUR), createdBy: admin._id },
    { title: 'Generator load test', description: 'Run the DG on load for 30 minutes, check fuel and battery.', category: 'electrical', block: 'C', location: 'Service yard', asset: assets['DG-C0-01']._id, everyDays: 7, nextDueAt: new Date(now + 2 * DAY), createdBy: admin._id },
    { title: 'Fire extinguisher inspection', description: 'Check pressure gauge, seal and expiry on every extinguisher.', category: 'other', block: 'A', location: 'All floors', asset: assets['EXT-A0-01']._id, everyDays: 30, nextDueAt: new Date(now + 9 * DAY), createdBy: admin._id },
    { title: 'AC filter cleaning', description: 'Clean filters and check gas pressure.', category: 'electrical', block: 'A', location: 'Common room', asset: assets['AC-A1-03']._id, everyDays: 45, nextDueAt: new Date(now + 20 * DAY), createdBy: admin._id },
    { title: 'Pest control round', description: 'Gel treatment in pantries and washrooms.', category: 'housekeeping', block: 'D', location: 'All floors', everyDays: 30, nextDueAt: new Date(now + 4 * DAY), createdBy: admin._id },
  ]);

  await Notice.insertMany([
    { title: 'Water supply shutdown on Saturday', body: 'Block B water supply will be off from 10 AM to 1 PM for overhead tank cleaning. Please store water in advance.', block: 'B', pinned: true, createdBy: admin._id },
    { title: 'Generator test every Monday', body: 'You may notice a short power switch-over around 11 AM every Monday during the generator load test.', createdBy: admin._id },
    { title: 'Report sparking sockets immediately', body: 'Switch off the room MCB and raise a high priority request. Do not use the socket until it is checked.', pinned: true, createdBy: admin._id },
  ]);

  console.log(`Seeded ${orders.length} work orders. Demo password for every account: ${DEMO_PASSWORD}`);
}

module.exports = { seed, DEMO_PASSWORD };

if (require.main === module) {
  require('dotenv').config();
  const { connectDB, disconnectDB } = require('./config/db');
  connectDB()
    .then(seed)
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(disconnectDB);
}
