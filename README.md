# FixIt Desk

**Maintenance operations platform for hostels, PGs and housing societies.**

FixIt Desk runs a residential campus the way a facilities team runs a building: every problem becomes a work order with a service-level clock, it is dispatched to the right technician, recurring jobs run on a schedule before anything breaks, every asset keeps a repair history, and the estate office sees SLA compliance, repair time and failure hot spots across all blocks.

Repository: https://github.com/unrealvansh/FixIt-Desk-webdev-3-cqpstone

---

## A. Problem Statement

A typical hostel or housing society has hundreds of residents, a few blocks, a small maintenance crew and one warden or estate office. Maintenance is still run on a paper register, WhatsApp groups and phone calls. That causes the same failures everywhere:

1. **No accountability for time.** Nobody knows how long a request has been open or whether it is late. A broken geyser and a dead Wi-Fi router wait in the same pile.
2. **Duplicate noise.** When a corridor light or a water cooler fails, ten residents complain separately and the office cannot tell how many people are affected.
3. **Only reactive work.** Water tanks, fire extinguishers and AC filters get attention only after they fail, because recurring jobs live in someone's memory.
4. **No memory of assets.** The same pump is repaired again and again with no record that it has failed four times this quarter and should be replaced.
5. **Unfair workload.** Jobs go to whoever picks up the phone, not to the technician with the right skill and the lightest queue.
6. **No numbers.** Management cannot answer basic questions: what share of jobs meet their deadline, how long a fix takes, which block and trade produce the most work.

Residents get no visibility, technicians get no clear queue, and the office has no data to improve anything.

---

## B. Solution & Tech Stack

### Solution

FixIt Desk is a full-stack web app with three role-specific workspaces.

| Capability | What it does |
|---|---|
| **SLA-tracked work orders** | Every request gets a due time from its priority (high 4h, medium 24h, low 72h). The UI shows the time left or the time past due, and overdue jobs are escalated automatically to the office. |
| **Common-area requests with crowd signal** | A request can be for a private room or a common area. Residents of the same block see common-area jobs and press "I am affected too" instead of filing duplicates. Three affected residents raise the job to high priority and tighten its deadline. |
| **Skill and workload based dispatch** | The office assigns by hand or presses Auto-assign, which picks the active technician with the matching skill and the fewest open jobs. |
| **Preventive maintenance plans** | Recurring jobs (tank cleaning every 90 days, extinguisher check every 30 days) open work orders by themselves through a background scheduler. |
| **Asset registry and failure history** | Geysers, pumps, routers and coolers are registered with a tag. Each work order can point at an asset. Assets with 3 or more resident requests in 90 days are flagged for replacement. |
| **Operations analytics** | SLA compliance, mean time to repair, average rating, a 14-day created vs resolved chart, a block by category heat map, technician load and on-time rate, repeat-failure assets, CSV export. |
| **Closed feedback loop** | The technician resolves, the resident rates the fix from 1 to 5 to close it, and the rating feeds the technician's score. |
| **Notifications and audit trail** | An event bus creates in-app notifications (bell with unread count) and writes an append-only activity log. |
| **Notices** | The office posts shutdown or cleaning notices for all blocks or one block. |
| **Fast UI** | Command palette (Ctrl K) with live work order search, keyboard navigation (G then O/W/A/P/N), dark operations-console design. |

### Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20+ |
| Backend | Express 5 (REST API, async error handling), layered as routes, controllers, services, models |
| Database | MongoDB with Mongoose 9 (schemas, validation, virtuals, pre-save hooks, aggregation pipelines) |
| Auth | JWT (Bearer tokens), bcryptjs password hashing, role-based authorization middleware |
| Security | helmet (CSP), express-rate-limit on login and register, CORS, CSV formula-injection guard, input validation |
| Background work | Node EventEmitter for domain events, setInterval scheduler for preventive plans and SLA escalation |
| Logging | morgan HTTP logs, file-based activity log with fs/promises |
| Frontend | Vanilla JavaScript ES modules, hash router, no framework, hand-written CSS |
| Testing | node:test + Supertest, mongodb-memory-server |
| DevOps | Dockerfile + docker-compose, works on Render with MongoDB Atlas |

### Folder Structure

```
fixit-desk/
  src/
    server.js            boots DB, seeds in memory mode, starts scheduler and HTTP server
    app.js               express app, security middleware, routes, static frontend
    constants.js         categories, priorities, statuses, blocks, SLA hours
    config/db.js
    middleware/          auth (protect, authorize), error handler
    models/              User, WorkOrder, Asset, MaintenancePlan, Notice, Notification
    services/            workOrderService (state machine, dispatch, SLA, crowd), analyticsService,
                         scheduler, eventBus
    controllers/         one per resource
    routes/              one per resource
    seed.js              deterministic demo data
  public/
    index.html
    css/app.css
    js/app.js            shell, router, command palette, notifications
    js/api.js, js/ui.js
    js/pages/            login, overview, orders, order, new-request, assets, plans, notices, people, activity
  tests/api.test.js
  Dockerfile, docker-compose.yml, .env.example
```

### Work order lifecycle

```
open -> assigned -> in_progress -> resolved -> closed (after resident rating)
  \________\______________________________-> cancelled
```

Allowed transitions are enforced in `workOrderService.js`; any other move returns `409`.

---

## C. How to Run

### 1. Prerequisites

| Software | Version | Notes |
|---|---|---|
| Node.js | 20 or newer | npm comes with it |
| Git | any | to clone |
| MongoDB | 6+ local, or Atlas, or Docker | optional: the quick start uses an in-memory database |

### 2. Clone

```bash
git clone https://github.com/unrealvansh/FixIt-Desk-webdev-3-cqpstone.git
cd FixIt-Desk-webdev-3-cqpstone
```

### 3. Install

```bash
npm install
```

### 4. Environment variables

```bash
cp .env.example .env
```

PowerShell: `Copy-Item .env.example .env`

| Variable | Required | Example | Meaning |
|---|---|---|---|
| `PORT` | no | `5000` | server port |
| `NODE_ENV` | no | `development` | `production` hides internal error details |
| `MONGO_URI` | yes | `mongodb://127.0.0.1:27017/fixit_desk` | connection string, or `memory` for a throwaway DB |
| `JWT_SECRET` | yes | 64 hex chars | signs login tokens |
| `JWT_EXPIRES_IN` | no | `1d` | token lifetime |
| `CORS_ORIGIN` | no | `http://localhost:5173` | only if the frontend runs on another origin |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 5. Database setup

Choose one:

- **Quick start, nothing to install:** skip this step and use `npm run dev:memory` below. It starts an in-memory MongoDB and seeds it automatically.
- **Local MongoDB:** run MongoDB Community Server and keep `MONGO_URI=mongodb://127.0.0.1:27017/fixit_desk`.
- **MongoDB Atlas:** create a free cluster, add a database user, allow your IP, and paste the `mongodb+srv://...` string into `MONGO_URI`.
- **Docker:** `docker compose up -d mongo`.

Load demo data (this wipes the collections in that database):

```bash
npm run seed
```

The seed creates 1 admin, 4 technicians, 6 residents across blocks A to D, 9 assets, 5 maintenance plans, 3 notices and about two weeks of realistic work order history.

### 6. Run

```bash
npm run dev:memory
```

In-memory database with seeded data. Data is lost when the server stops.

```bash
npm run dev
```

Uses `MONGO_URI` from `.env` and restarts on file changes. `npm start` runs it without watching.

Docker (app + MongoDB):

```bash
docker compose up --build
docker compose exec app node src/seed.js
```

### 7. URLs

| What | URL |
|---|---|
| Web app | http://localhost:5000 |
| API base | http://localhost:5000/api |
| Health check | http://localhost:5000/api/health |

### 8. Demo accounts

Password for all: **`Pass@123`**. The login page has one-click buttons for the first three.

| Role | Email | Notes |
|---|---|---|
| Admin (estate office) | `admin@fixitdesk.test` | |
| Technician | `sana@fixitdesk.test` | electrical, internet |
| Technician | `ravi@fixitdesk.test` | plumbing, civil |
| Resident | `aman@fixitdesk.test` | Block B, room B-204 |
| Resident | `riya@fixitdesk.test` | Block B, room B-215 |
| Resident | `neha@fixitdesk.test` | Block A, room A-112 |

### 9. Tests

```bash
npm test
```

15 API tests on an in-memory database: auth, the full lifecycle, SLA due times, privacy between residents, auto-assign, notifications, common-area join and crowd escalation, preventive plans, overdue escalation, analytics, CSV formula guard and asset failure tracking.

### 10. Deploy (Render + Atlas)

1. Create an Atlas cluster and allow `0.0.0.0/0`.
2. Render: New Web Service, this repo, build `npm install`, start `npm start`.
3. Set `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`.
4. Seed once from your machine with `MONGO_URI` pointing at Atlas: `npm run seed`.

---

## D. Actors / User Roles

| Actor | Account | Can do |
|---|---|---|
| **Guest** | not logged in | Register as a resident, log in, health check |
| **Resident** | self sign-up with block and room | Raise room or common-area requests, see own requests plus common-area jobs in their block, mark "affected too", comment, cancel before work starts, rate the fix to close it, read notices, get notifications |
| **Technician** | created by the admin with skills | See only jobs assigned to them in a due-time sorted queue, start and resolve work with notes, comment, view assets and their history, read notices |
| **Admin (estate office)** | seeded | Everything across all blocks: dispatch and auto-assign, cancel, raise work orders against assets, manage assets, maintenance plans and notices, add technicians, activate or deactivate users, analytics, activity log, CSV export |

---

## E. Actor-wise API Documentation

All responses use one shape:

```json
{ "success": true, "message": "optional text", "data": {} }
```

Errors:

```json
{ "success": false, "message": "What went wrong" }
```

Protected endpoints need `Authorization: Bearer <token>`. Status codes: `400` validation, `401` no or bad token, `403` wrong role or not your record, `404` not found, `409` invalid state change, `429` rate limited.

### Guest

| Method | Endpoint | Purpose | Auth | Body |
|---|---|---|---|---|
| POST | `/api/auth/register` | Create a resident account | none | `name, email, password, block, room?, phone?` |
| POST | `/api/auth/login` | Get a token | none | `email, password` |
| GET | `/api/health` | Liveness check | none | none |

**Example: register**

```http
POST /api/auth/register
Content-Type: application/json

{ "name": "Karan Joshi", "email": "karan@example.com", "password": "Secret@12", "block": "C", "room": "C-118" }
```

```json
{
  "success": true,
  "message": "Registered successfully",
  "data": {
    "token": "eyJhbGciOi...",
    "user": { "id": "6751...", "name": "Karan Joshi", "email": "karan@example.com", "role": "resident", "block": "C", "room": "C-118", "skills": [], "isActive": true }
  }
}
```

**Example: login**

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "aman@fixitdesk.test", "password": "Pass@123" }
```

```json
{ "success": true, "message": "Login successful", "data": { "token": "eyJhbGciOi...", "user": { "name": "Aman Verma", "role": "resident", "block": "B", "room": "B-204" } } }
```

### Any logged-in user

| Method | Endpoint | Purpose | Body / Params |
|---|---|---|---|
| GET | `/api/auth/me` | Current profile | none |
| PUT | `/api/auth/me` | Update profile | `name?, phone?, room?, block?, password?` |
| GET | `/api/work-orders` | List work orders visible to you | query: `status` (`active` or a status), `category`, `priority`, `block`, `source`, `overdue=true`, `q`, `sort=due`, `page`, `limit` |
| GET | `/api/work-orders/:id` | Full detail with timeline and comments | `id` |
| POST | `/api/work-orders/:id/comments` | Add a message | `text` |
| GET | `/api/notices` | Notices for you (residents see all-block and own-block) | none |
| GET | `/api/notifications` | Latest notifications and unread count | none |
| PATCH | `/api/notifications/read-all` | Mark all read | none |

Visibility for list and detail: admin sees everything, a technician sees jobs assigned to them, a resident sees jobs they raised or joined plus common-area jobs in their own block. Anything else returns `403`.

**Example: list active, due first**

```http
GET /api/work-orders?status=active&sort=due&limit=2
Authorization: Bearer <token>
```

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "_id": "6752...", "code": "WO-NA0HE31", "title": "Geyser not heating", "category": "electrical",
        "priority": "high", "status": "assigned", "block": "B", "location": "Floor 2 washroom", "scope": "common",
        "source": "request", "dueAt": "2026-12-05T13:46:00.000Z", "overdue": true, "affectedCount": 2,
        "assignedTo": { "name": "Sana Shaikh" }
      }
    ],
    "total": 9, "page": 1, "pages": 5
  }
}
```

**Example: comment**

```http
POST /api/work-orders/6752.../comments
Authorization: Bearer <token>
Content-Type: application/json

{ "text": "Room will be open after 5pm" }
```

```json
{ "success": true, "message": "Comment added", "data": { "code": "WO-NA0HE31", "comments": [ { "text": "Room will be open after 5pm", "by": { "name": "Aman Verma", "role": "resident" } } ] } }
```

**Example: notifications**

```http
GET /api/notifications
Authorization: Bearer <token>
```

```json
{ "success": true, "data": { "unread": 1, "items": [ { "text": "WO-NA0HE31 was resolved", "workOrder": "6752...", "read": false, "createdAt": "2026-12-05T16:20:00.000Z" } ] } }
```

### Resident

| Method | Endpoint | Purpose | Body |
|---|---|---|---|
| POST | `/api/work-orders` | Raise a request (block comes from the profile, SLA due time is set from priority) | `title, description, category, priority, scope (room or common), location?` |
| POST | `/api/work-orders/:id/affected` | Join or leave a common-area job in your block. 3 affected makes it high priority | none |
| PATCH | `/api/work-orders/:id/cancel` | Cancel your own request while it is open or assigned | none |
| POST | `/api/work-orders/:id/feedback` | Rate a resolved request, which closes it | `rating (1-5), feedback?` |

**Example: raise a request**

```http
POST /api/work-orders
Authorization: Bearer <resident token>
Content-Type: application/json

{ "title": "Tube light flickering", "description": "Light in my room flickers all evening", "category": "electrical", "priority": "medium", "scope": "room" }
```

```json
{
  "success": true,
  "message": "Request raised",
  "data": { "_id": "6753...", "code": "WO-NB12K9", "status": "open", "block": "B", "location": "B-204", "dueAt": "2026-12-06T16:00:00.000Z", "history": [ { "status": "open", "note": "Request raised" } ] }
}
```

**Example: I am affected too**

```http
POST /api/work-orders/6752.../affected
Authorization: Bearer <resident token>
```

```json
{ "success": true, "message": "Updated", "data": { "code": "WO-NA0HE31", "affectedCount": 3, "priority": "high" } }
```

**Example: rate and close**

```http
POST /api/work-orders/6753.../feedback
Authorization: Bearer <resident token>
Content-Type: application/json

{ "rating": 4, "feedback": "Quick fix" }
```

```json
{ "success": true, "message": "Thanks for the feedback", "data": { "status": "closed", "rating": 4 } }
```

### Technician

| Method | Endpoint | Purpose | Body |
|---|---|---|---|
| PATCH | `/api/work-orders/:id/status` | Move your job `assigned -> in_progress -> resolved` | `status, note?` |
| GET | `/api/assets` | Asset list with request count in the last 90 days | query: `block?, status?` |
| GET | `/api/assets/:id` | Asset with full work order history and replacement flag | `id` |

**Example: resolve**

```http
PATCH /api/work-orders/6753.../status
Authorization: Bearer <technician token>
Content-Type: application/json

{ "status": "resolved", "note": "Replaced choke" }
```

```json
{ "success": true, "message": "Status updated", "data": { "status": "resolved", "resolvedAt": "2026-12-05T17:10:00.000Z" } }
```

A move that skips a step, for example `open -> resolved`, returns `409`.

**Example: asset detail**

```http
GET /api/assets/6751...
Authorization: Bearer <token>
```

```json
{
  "success": true,
  "data": {
    "asset": { "tag": "GEY-B2-01", "name": "Geyser 25L, washroom 2", "category": "electrical", "block": "B", "status": "under_repair" },
    "history": [ { "code": "WO-NA0HE31", "title": "Geyser not heating", "status": "assigned", "source": "request" } ],
    "failures90d": 4,
    "replaceSuggested": true
  }
}
```

### Admin (estate office)

Work orders

| Method | Endpoint | Purpose | Body |
|---|---|---|---|
| POST | `/api/work-orders` | Create a work order for any block, optionally against an asset | resident fields + `block, asset?` |
| PATCH | `/api/work-orders/:id/assign` | Assign or reassign | `technicianId` |
| PATCH | `/api/work-orders/:id/auto-assign` | Pick the least busy technician with the matching skill | none |
| PATCH | `/api/work-orders/:id/cancel` | Cancel any open or assigned job | none |

Assets

| Method | Endpoint | Purpose | Body |
|---|---|---|---|
| POST | `/api/assets` | Register an asset | `tag, name, category, block, location?, installedOn?` |
| PUT | `/api/assets/:id` | Update, for example status `working`, `under_repair`, `retired` | any asset field |
| DELETE | `/api/assets/:id` | Delete (409 if it has work order history) | none |

Maintenance plans

| Method | Endpoint | Purpose | Body |
|---|---|---|---|
| GET | `/api/plans` | All plans by next due date | none |
| POST | `/api/plans` | Create a recurring plan | `title, everyDays, block, category?, priority?, description?, location?, asset?, nextDueAt?` |
| PUT | `/api/plans/:id` | Edit or pause (`active: false`) | any plan field |
| DELETE | `/api/plans/:id` | Delete | none |
| POST | `/api/plans/:id/run` | Generate its work order now | none |

Notices, people, analytics

| Method | Endpoint | Purpose | Body / Params |
|---|---|---|---|
| POST | `/api/notices` | Publish a notice | `title, body, block? (empty = all), pinned?` |
| DELETE | `/api/notices/:id` | Remove a notice | none |
| GET | `/api/admin/users` | List users | query: `role?` |
| POST | `/api/admin/technicians` | Add a technician | `name, email, password, phone?, skills[]` |
| PATCH | `/api/admin/users/:id/status` | Activate or deactivate | `isActive` |
| GET | `/api/admin/overview` | Operations analytics | none |
| GET | `/api/admin/activity` | Recent audit log lines | query: `limit?` (max 200) |
| GET | `/api/admin/export.csv` | Download all work orders as CSV | none |

**Example: auto-assign**

```http
PATCH /api/work-orders/6752.../auto-assign
Authorization: Bearer <admin token>
```

```json
{ "success": true, "message": "Technician auto-assigned", "data": { "code": "WO-NA0HE31", "status": "assigned", "assignedTo": { "name": "Sana Shaikh", "phone": "9000000003" } } }
```

**Example: create a preventive plan**

```http
POST /api/plans
Authorization: Bearer <admin token>
Content-Type: application/json

{ "title": "Water tank cleaning", "everyDays": 90, "block": "B", "category": "plumbing", "location": "Terrace" }
```

```json
{ "success": true, "message": "Plan created", "data": { "_id": "6754...", "title": "Water tank cleaning", "everyDays": 90, "nextDueAt": "2026-12-05T16:00:00.000Z", "active": true } }
```

**Example: run a plan now**

```http
POST /api/plans/6754.../run
Authorization: Bearer <admin token>
```

```json
{ "success": true, "message": "Work order WO-NATD862 created", "data": { "code": "WO-NATD862", "source": "preventive", "status": "open" } }
```

**Example: add a technician**

```http
POST /api/admin/technicians
Authorization: Bearer <admin token>
Content-Type: application/json

{ "name": "Deepak Rao", "email": "deepak@fixitdesk.test", "password": "Temp@123", "skills": ["plumbing", "civil"] }
```

```json
{ "success": true, "message": "Technician added", "data": { "id": "6755...", "name": "Deepak Rao", "role": "technician", "skills": ["plumbing", "civil"], "isActive": true } }
```

**Example: analytics overview**

```http
GET /api/admin/overview
Authorization: Bearer <admin token>
```

```json
{
  "success": true,
  "data": {
    "total": 58, "active": 14, "unassigned": 4, "overdue": 2, "preventive": 6, "resolved": 40,
    "slaCompliance": 83, "mttrHours": 9.4, "avgRating": 4.2,
    "byCategory": [ { "_id": "plumbing", "count": 15 } ],
    "heat": [ { "block": "B", "category": "electrical", "count": 6 } ],
    "days": [ { "date": "2026-12-05", "created": 5, "resolved": 3 } ],
    "technicians": [ { "name": "Sana Shaikh", "skills": ["electrical", "internet"], "active": 3, "done": 11, "onTime": 9, "rating": 4.4 } ],
    "repeatAssets": [ { "tag": "GEY-B2-01", "name": "Geyser 25L, washroom 2", "failures": 4 } ]
  }
}
```

**Example: CSV export**

```http
GET /api/admin/export.csv
Authorization: Bearer <admin token>
```

Response is `text/csv` with columns `code, title, category, priority, block, location, source, status, raised_by, technician, created_at, due_at, resolved_at, overdue, rating`. Cells starting with `= + - @` are prefixed with `'` so spreadsheets do not run them as formulas.

---

## Background jobs

The scheduler runs every minute:

- opens work orders for maintenance plans whose `nextDueAt` has passed and moves the plan forward by `everyDays`
- marks active work orders past `dueAt` as escalated once and notifies every admin
