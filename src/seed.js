// Demo data. Run: npm run seed   (WARNING: wipes users, tickets and knowledge docs first)
const User = require('./models/User');
const Ticket = require('./models/Ticket');
const KnowledgeDoc = require('./models/KnowledgeDoc');

const DEMO_PASSWORD = 'Pass@123';

const KB = [
  {
    title: 'Water supply timings',
    tags: ['water', 'plumbing'],
    content: `Hot water is available in all blocks from 6:00 AM to 9:00 AM and 7:00 PM to 10:00 PM. Geysers are switched off outside these hours to save power.

If there is no water at all in your washroom, first check whether the whole floor is affected. A whole-floor outage is fixed by the maintenance team within 2 hours; raise a HIGH priority complaint.

A dripping tap or slow-filling flush is a MEDIUM priority complaint and is usually fixed within 24 hours.`,
  },
  {
    title: 'Electrical safety',
    tags: ['electrical', 'safety'],
    content: `If you see sparks, smell burning or get a shock from a switch, switch off the MCB in your room immediately and call the warden desk at extension 100. Then raise a HIGH priority complaint.

Personal heaters, induction cookers and kettles above 1000W are not allowed in rooms; they trip the block MCB.

Tube light or fan not working is a MEDIUM priority complaint. Electricians are on duty from 9:00 AM to 7:00 PM.`,
  },
  {
    title: 'Wi-Fi and internet',
    tags: ['internet', 'wifi'],
    content: `Connect to the HOSTEL-WIFI network and log in with your student ID and portal password. Each student can register up to 3 devices.

If Wi-Fi is slow, forget the network and reconnect, and try a LAN cable if your room has a port. If the whole floor has no internet, raise a complaint under the Internet category.

The network team resets the routers every Sunday between 2:00 AM and 4:00 AM, so short outages then are expected.`,
  },
  {
    title: 'Room furniture and keys',
    tags: ['carpentry', 'room'],
    content: `Each room has a bed, a study table, a chair and a cupboard. Broken furniture is repaired by the carpenter; raise a Carpentry complaint with your room number.

Lost room keys: a duplicate key costs Rs 200 and is issued by the warden office within one working day. Door lock jammed with you locked out is treated as HIGH priority.

Do not move furniture between rooms. Damage caused by misuse is charged to the resident.`,
  },
  {
    title: 'Cleaning and pest control',
    tags: ['cleaning'],
    content: `Corridors and washrooms are cleaned twice a day, at 8:00 AM and 4:00 PM. Rooms are cleaned on request once a week; raise a Cleaning complaint to book a slot.

Pest control (cockroaches, rats, mosquitoes) is done block-wise on the first Saturday of every month. For an urgent infestation raise a Cleaning complaint and mention the room.

Garbage must be put in the floor bins; overflowing bins can be reported as a LOW priority complaint.`,
  },
  {
    title: 'How complaints work',
    tags: ['process', 'help'],
    content: `Raise a complaint from the dashboard with a clear title, description and location. The AI triage button suggests a category and priority, which you can change.

Status flow: open -> assigned (admin picks a technician) -> in progress -> resolved -> closed (after you rate the work). You can cancel a complaint while it is open or assigned.

Target response times: HIGH within 2 hours, MEDIUM within 24 hours, LOW within 72 hours.`,
  },
];

async function seed() {
  await Promise.all([User.deleteMany({}), Ticket.deleteMany({}), KnowledgeDoc.deleteMany({})]);

  const mk = (data) => User.create({ password: DEMO_PASSWORD, ...data });
  const admin = await mk({ name: 'Warden Office', email: 'admin@fixit.test', role: 'admin', phone: '9000000001' });
  const ravi = await mk({ name: 'Ravi Kumar', email: 'ravi@fixit.test', role: 'technician', phone: '9000000002', skills: ['plumbing', 'carpentry'] });
  const sana = await mk({ name: 'Sana Shaikh', email: 'sana@fixit.test', role: 'technician', phone: '9000000003', skills: ['electrical', 'internet'] });
  const aman = await mk({ name: 'Aman Verma', email: 'aman@fixit.test', role: 'resident', room: 'B-204', phone: '9000000004' });
  const neha = await mk({ name: 'Neha Patil', email: 'neha@fixit.test', role: 'resident', room: 'A-112', phone: '9000000005' });

  await KnowledgeDoc.insertMany(KB.map((d) => ({ ...d, createdBy: admin._id })));

  const hoursAgo = (h) => new Date(Date.now() - h * 3600000);
  // createdAt = time of the first history entry, so seeded timings (avg resolution hours) look real
  const t = (doc) => new Ticket({ createdAt: doc.history[0].at, ...doc }).save();
  await t({
    title: 'Bathroom tap leaking continuously', description: 'The tap in the B-204 washroom keeps dripping even when fully closed.',
    category: 'plumbing', priority: 'medium', location: 'B-204', raisedBy: aman._id, status: 'open',
    history: [{ status: 'open', note: 'Complaint raised', by: aman._id }],
  });
  await t({
    title: 'Switchboard sparking near bed', description: 'Small sparks come from the socket when I plug in my charger.',
    category: 'electrical', priority: 'high', location: 'A-112', raisedBy: neha._id, assignedTo: sana._id, status: 'in_progress',
    history: [
      { status: 'open', note: 'Complaint raised', by: neha._id, at: hoursAgo(3) },
      { status: 'assigned', note: 'Assigned to Sana Shaikh', by: admin._id, at: hoursAgo(2.5) },
      { status: 'in_progress', note: 'Checking wiring, MCB switched off', by: sana._id, at: hoursAgo(2) },
    ],
    comments: [{ by: neha._id, text: 'Please come before 6 PM, I have a lab after that.', at: hoursAgo(2.7) }],
  });
  await t({
    title: 'Cupboard door hinge broken', description: 'Left door of the cupboard has come off its hinge.',
    category: 'carpentry', priority: 'low', location: 'B-204', raisedBy: aman._id, assignedTo: ravi._id, status: 'closed',
    resolvedAt: hoursAgo(20), rating: 5, feedback: 'Quick fix, thanks Ravi!',
    history: [
      { status: 'open', note: 'Complaint raised', by: aman._id, at: hoursAgo(48) },
      { status: 'assigned', note: 'Assigned to Ravi Kumar', by: admin._id, at: hoursAgo(40) },
      { status: 'in_progress', by: ravi._id, at: hoursAgo(22) },
      { status: 'resolved', note: 'New hinge fitted', by: ravi._id, at: hoursAgo(20) },
      { status: 'closed', note: 'Rated 5/5', by: aman._id, at: hoursAgo(19) },
    ],
  });
  await t({
    title: 'Wi-Fi not working on 2nd floor', description: 'No internet on the whole second floor of B block since morning.',
    category: 'internet', priority: 'high', location: 'B block, floor 2', raisedBy: aman._id, assignedTo: sana._id, status: 'assigned',
    history: [
      { status: 'open', note: 'Complaint raised', by: aman._id, at: hoursAgo(1) },
      { status: 'assigned', note: 'Assigned to Sana Shaikh', by: admin._id, at: hoursAgo(0.5) },
    ],
  });

  console.log(`Seeded demo data. All demo accounts use password: ${DEMO_PASSWORD}`);
}

module.exports = { seed, DEMO_PASSWORD };

if (require.main === module) {
  require('dotenv').config();
  const { connectDB, disconnectDB } = require('./config/db');
  connectDB()
    .then(seed)
    .catch((err) => { console.error(err); process.exitCode = 1; })
    .finally(disconnectDB);
}
