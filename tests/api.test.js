const { describe, test, before: beforeAll, after: afterAll } = require('node:test');
const assert = require('node:assert/strict');
require('./setup');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const KnowledgeDoc = require('../src/models/KnowledgeDoc');

let mongo;
const tokens = {};
let techId;

const login = async (email) => (await request(app).post('/api/auth/login').send({ email, password: 'Pass@123' })).body.data.token;
const as = (role) => ({ Authorization: `Bearer ${tokens[role]}` });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await User.create({ name: 'Admin', email: 'admin@t.test', password: 'Pass@123', role: 'admin' });
  techId = (await User.create({ name: 'Tech', email: 'tech@t.test', password: 'Pass@123', role: 'technician' }))._id;
  await KnowledgeDoc.create({ title: 'Water timings', content: 'Hot water is available from 6 AM to 9 AM.' });
  tokens.admin = await login('admin@t.test');
  tokens.tech = await login('tech@t.test');
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe('auth', () => {
  test('resident can register and fetch profile', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Res', email: 'res@t.test', password: 'Pass@123', room: 'A-1', role: 'admin' });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.user.role, 'resident'); // role in body is ignored
    tokens.resident = res.body.data.token;

    const me = await request(app).get('/api/auth/me').set(as('resident'));
    assert.equal(me.body.data.email, 'res@t.test');
  });

  test('duplicate email -> 409, bad password -> 401, no token -> 401', async () => {
    assert.equal((await request(app).post('/api/auth/register').send({ name: 'X', email: 'res@t.test', password: 'Pass@123' })).status, 409);
    assert.equal((await request(app).post('/api/auth/login').send({ email: 'res@t.test', password: 'wrong' })).status, 401);
    assert.equal((await request(app).get('/api/tickets')).status, 401);
  });

  test('resident cannot reach admin routes', async () => {
    assert.equal((await request(app).get('/api/admin/stats').set(as('resident'))).status, 403);
  });
});

describe('complaint lifecycle', () => {
  let id;

  test('resident raises a complaint', async () => {
    const res = await request(app).post('/api/tickets').set(as('resident'))
      .send({ title: 'Tap leaking', description: 'Water drips all night', category: 'plumbing' });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.status, 'open');
    assert.equal(res.body.data.location, 'A-1');
    id = res.body.data._id;
  });

  test('missing title -> 400 validation error', async () => {
    const res = await request(app).post('/api/tickets').set(as('resident')).send({ description: 'x' });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Title is required/);
  });

  test('technician cannot see an unassigned ticket', async () => {
    assert.equal((await request(app).get(`/api/tickets/${id}`).set(as('tech'))).status, 404);
  });

  test('admin assigns, technician works, resident rates', async () => {
    let res = await request(app).patch(`/api/tickets/${id}/assign`).set(as('admin')).send({ technicianId: techId });
    assert.equal(res.body.data.status, 'assigned');

    res = await request(app).patch(`/api/tickets/${id}/status`).set(as('tech')).send({ status: 'resolved' });
    assert.equal(res.status, 409); // must go through in_progress first

    await request(app).patch(`/api/tickets/${id}/status`).set(as('tech')).send({ status: 'in_progress', note: 'On it' });
    await request(app).post(`/api/tickets/${id}/comments`).set(as('tech')).send({ text: 'Washer replaced' });
    res = await request(app).patch(`/api/tickets/${id}/status`).set(as('tech')).send({ status: 'resolved' });
    assert.equal(res.body.data.status, 'resolved');

    res = await request(app).post(`/api/tickets/${id}/feedback`).set(as('resident')).send({ rating: 4, feedback: 'Good' });
    assert.equal(res.body.data.status, 'closed');
    assert.deepEqual(res.body.data.history.map((h) => h.status), ['open', 'assigned', 'in_progress', 'resolved', 'closed']);
    assert.equal(res.body.data.comments.length, 1);
  });

  test('closed ticket cannot be cancelled', async () => {
    assert.equal((await request(app).patch(`/api/tickets/${id}/cancel`).set(as('resident'))).status, 409);
  });

  test('admin stats reflect the closed ticket', async () => {
    const res = await request(app).get('/api/admin/stats').set(as('admin'));
    assert.equal(res.body.data.byStatus.closed, 1);
    assert.partialDeepStrictEqual(res.body.data.technicians[0], { name: 'Tech', resolved: 1, avgRating: 4 });
  });
});

describe('AI endpoints (rule/retrieval fallback, no API key)', () => {
  test('triage suggests category and priority', async () => {
    const res = await request(app).post('/api/ai/triage').set(as('resident'))
      .send({ title: 'Fan not working', description: 'Ceiling fan stopped' });
    assert.partialDeepStrictEqual(res.body.data, { category: 'electrical', source: 'rules' });
  });

  test('ask retrieves from the knowledge base', async () => {
    const res = await request(app).post('/api/ai/ask').set(as('resident')).send({ question: 'hot water timing?' });
    assert.equal(res.body.data.sources[0].title, 'Water timings');
  });
});
