const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
require('./setup');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');
const MaintenancePlan = require('../src/models/MaintenancePlan');
const WorkOrder = require('../src/models/WorkOrder');
const { runDuePlans } = require('../src/services/scheduler');
const workOrders = require('../src/services/workOrderService');

let mongo;
const tokens = {};
const ids = {};

const login = async (email) => (await request(app).post('/api/auth/login').send({ email, password: 'Pass@123' })).body.data.token;
const as = (who) => ({ Authorization: `Bearer ${tokens[who]}` });
const api = () => request(app);

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await User.create({ name: 'Admin', email: 'admin@t.test', password: 'Pass@123', role: 'admin' });
  ids.plumber = (await User.create({ name: 'Plumber', email: 'plumber@t.test', password: 'Pass@123', role: 'technician', skills: ['plumbing'] }))._id;
  ids.electrician = (await User.create({ name: 'Electrician', email: 'elec@t.test', password: 'Pass@123', role: 'technician', skills: ['electrical'] }))._id;
  await User.create({ name: 'Neighbour', email: 'n1@t.test', password: 'Pass@123', block: 'B', room: 'B-2' });
  await User.create({ name: 'Neighbour Two', email: 'n2@t.test', password: 'Pass@123', block: 'B', room: 'B-3' });
  await User.create({ name: 'Other Block', email: 'other@t.test', password: 'Pass@123', block: 'C', room: 'C-1' });
  for (const [key, email] of [['admin', 'admin@t.test'], ['plumber', 'plumber@t.test'], ['elec', 'elec@t.test'], ['n1', 'n1@t.test'], ['n2', 'n2@t.test'], ['other', 'other@t.test']]) {
    tokens[key] = await login(email);
  }
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe('auth', () => {
  test('resident registers; role in the body is ignored', async () => {
    const res = await api().post('/api/auth/register')
      .send({ name: 'Res', email: 'res@t.test', password: 'Pass@123', block: 'B', room: 'B-1', role: 'admin' });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.user.role, 'resident');
    tokens.res = res.body.data.token;
  });

  test('rejects duplicates, wrong passwords, missing tokens and wrong roles', async () => {
    assert.equal((await api().post('/api/auth/register').send({ name: 'X', email: 'res@t.test', password: 'Pass@123', block: 'B' })).status, 409);
    assert.equal((await api().post('/api/auth/register').send({ name: 'X', email: 'x@t.test', password: 'Pass@123' })).status, 400);
    assert.equal((await api().post('/api/auth/login').send({ email: 'res@t.test', password: 'nope' })).status, 401);
    assert.equal((await api().get('/api/work-orders')).status, 401);
    assert.equal((await api().get('/api/admin/overview').set(as('res'))).status, 403);
  });
});

describe('work order lifecycle', () => {
  test('resident raises a request with an SLA due time', async () => {
    const res = await api().post('/api/work-orders').set(as('res'))
      .send({ title: 'Tap leaking', description: 'Drips all night', category: 'plumbing', priority: 'high' });
    assert.equal(res.status, 201);
    const { data } = res.body;
    assert.equal(data.status, 'open');
    assert.equal(data.block, 'B');
    assert.equal(data.location, 'B-1');
    assert.equal(new Date(data.dueAt) - new Date(data.createdAt), 4 * 3600000);
    ids.order = data._id;
  });

  test('validation errors return 400', async () => {
    const res = await api().post('/api/work-orders').set(as('res')).send({ description: 'x' });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Title is required/);
  });

  test('a room request is private to its owner', async () => {
    assert.equal((await api().get(`/api/work-orders/${ids.order}`).set(as('n1'))).status, 404);
    assert.equal((await api().get(`/api/work-orders/${ids.order}`).set(as('plumber'))).status, 404);
  });

  test('auto-assign picks the technician with the matching skill', async () => {
    const res = await api().patch(`/api/work-orders/${ids.order}/auto-assign`).set(as('admin'));
    assert.equal(res.body.data.status, 'assigned');
    assert.equal(res.body.data.assignedTo.name, 'Plumber');
  });

  test('technician must start before resolving, then resident rates', async () => {
    let res = await api().patch(`/api/work-orders/${ids.order}/status`).set(as('plumber')).send({ status: 'resolved' });
    assert.equal(res.status, 409);
    await api().patch(`/api/work-orders/${ids.order}/status`).set(as('plumber')).send({ status: 'in_progress' });
    await api().post(`/api/work-orders/${ids.order}/comments`).set(as('plumber')).send({ text: 'Washer replaced' });
    res = await api().patch(`/api/work-orders/${ids.order}/status`).set(as('plumber')).send({ status: 'resolved', note: 'Done' });
    assert.equal(res.body.data.status, 'resolved');
    res = await api().post(`/api/work-orders/${ids.order}/feedback`).set(as('res')).send({ rating: 4 });
    assert.equal(res.body.data.status, 'closed');
    assert.deepEqual(res.body.data.history.map((h) => h.status), ['open', 'assigned', 'in_progress', 'resolved', 'closed']);
    assert.equal(res.body.data.overdue, false);
  });

  test('a closed order cannot be cancelled', async () => {
    assert.equal((await api().patch(`/api/work-orders/${ids.order}/cancel`).set(as('res'))).status, 409);
  });

  test('the resident is notified about progress', async () => {
    await new Promise((r) => setTimeout(r, 100));
    const res = await api().get('/api/notifications').set(as('res'));
    assert.ok(res.body.data.unread >= 3);
    await api().patch('/api/notifications/read-all').set(as('res'));
    assert.equal((await api().get('/api/notifications').set(as('res'))).body.data.unread, 0);
  });
});

describe('common-area issues', () => {
  test('neighbours in the same block can join, and three reports raise priority', async () => {
    const created = await api().post('/api/work-orders').set(as('res'))
      .send({ title: 'Corridor lights off', description: 'Whole corridor dark', category: 'electrical', priority: 'low', scope: 'common' });
    const id = created.body.data._id;

    assert.equal((await api().get(`/api/work-orders/${id}`).set(as('other'))).status, 404);
    await api().post(`/api/work-orders/${id}/affected`).set(as('n1'));
    const res = await api().post(`/api/work-orders/${id}/affected`).set(as('n2'));
    assert.equal(res.body.data.affectedCount, 3);
    assert.equal(res.body.data.priority, 'high');
  });
});

describe('preventive maintenance and SLA escalation', () => {
  test('a due plan generates a work order and moves its next date forward', async () => {
    const plan = await MaintenancePlan.create({ title: 'Tank cleaning', block: 'B', everyDays: 30, nextDueAt: new Date(Date.now() - 1000) });
    assert.equal(await runDuePlans(), 1);
    const order = await WorkOrder.findOne({ plan: plan._id });
    assert.equal(order.source, 'preventive');
    assert.ok((await MaintenancePlan.findById(plan._id)).nextDueAt > new Date());
  });

  test('overdue orders are escalated once', async () => {
    await WorkOrder.create({ title: 'Old leak', description: 'x', block: 'B', priority: 'high', dueAt: new Date(Date.now() - 1000) });
    assert.ok((await workOrders.escalateOverdue()) >= 1);
    assert.equal(await workOrders.escalateOverdue(), 0);
  });
});

describe('admin', () => {
  test('overview reports SLA compliance and technician load', async () => {
    const { data } = (await api().get('/api/admin/overview').set(as('admin'))).body;
    assert.equal(data.slaCompliance, 100);
    assert.equal(data.days.length, 14);
    assert.ok(data.overdue >= 1);
    assert.ok(data.technicians.some((t) => t.name === 'Plumber' && t.done === 1));
  });

  test('CSV export neutralises spreadsheet formulas', async () => {
    await api().post('/api/work-orders').set(as('res')).send({ title: '=HYPERLINK("x")', description: 'test' });
    const res = await api().get('/api/admin/export.csv').set(as('admin'));
    assert.match(res.headers['content-type'], /text\/csv/);
    assert.match(res.text, /"'=HYPERLINK\(""x""\)"/);
  });

  test('assets track failures and suggest replacement', async () => {
    const asset = (await api().post('/api/assets').set(as('admin')).send({ tag: 'gey-1', name: 'Geyser', category: 'plumbing', block: 'B' })).body.data;
    assert.equal(asset.tag, 'GEY-1');
    for (let i = 0; i < 3; i++) {
      await api().post('/api/work-orders').set(as('res')).send({ title: 'Geyser cold', description: 'x', category: 'plumbing', asset: asset._id });
    }
    const res = await api().get(`/api/assets/${asset._id}`).set(as('admin'));
    assert.equal(res.body.data.failures90d, 3);
    assert.equal(res.body.data.replaceSuggested, true);
    assert.equal((await api().delete(`/api/assets/${asset._id}`).set(as('admin'))).status, 409);
  });
});
