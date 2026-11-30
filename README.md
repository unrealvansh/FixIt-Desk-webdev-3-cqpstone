# FixIt Desk — Hostel & Society Maintenance Complaint System

A full-stack web app where **residents** raise maintenance complaints, the **admin (warden office)** assigns them to **technicians**, technicians update the work status, and residents rate the fix. It adds **AI triage** (suggests category and priority) and a **RAG help desk** that answers questions from the hostel's own rules and FAQ documents.

Built with **Node.js, Express 5, MongoDB (Mongoose), JWT, bcrypt**, a vanilla-JS frontend, **Claude API** for AI, **node:test + Supertest** for automated tests, and **Docker Compose** for deployment.

---

## A. Problem Statement

In most hostels, PGs and housing societies, maintenance complaints (leaking taps, dead fans, broken Wi-Fi, jammed locks) are reported on paper registers, WhatsApp groups or by walking to the warden's office. This causes real problems:

- **Complaints get lost.** A message in a busy WhatsApp group scrolls away; a register entry is never followed up.
- **No accountability.** Nobody knows who was assigned, when work started, or whether it was actually fixed.
- **No prioritisation.** A sparking socket (a safety risk) waits in the same queue as a squeaky door.
- **Repeated questions.** The office answers "what are the hot-water timings?" or "how do I get a duplicate key?" dozens of times a week.
- **No data.** The warden cannot see which technician is overloaded, which category breaks most, or how long fixes take.

**Target users:** college hostels, PG accommodations, housing societies, and small campuses that have an office, a few maintenance staff and many residents.

**Why it is needed:** a single tracked system gives every complaint an ID, an owner, a status history and a rating, so nothing is lost and the office can measure and improve response times. AI triage flags urgent issues immediately, and the help desk answers routine questions without staff time.

---

## B. Solution & Technology Stack

### Solution

FixIt Desk models the real workflow as a **state machine**:

```
open ──► assigned ──► in_progress ──► resolved ──► closed (resident rates 1-5)
  │          │
  └──────────┴──► cancelled
```

Every transition is checked on the server (a technician cannot jump from `assigned` to `resolved`, a closed ticket cannot be cancelled) and recorded in the ticket's timeline with who did it and when.

### Features

| Area | Features |
|---|---|
| Authentication | Resident self sign-up, login for all roles, JWT sessions, bcrypt password hashing, profile update |
| Authorization | Role-based access (`resident`, `technician`, `admin`) + ownership checks (residents see only their tickets, technicians only tickets assigned to them) |
| Complaints | Raise, list with search/filters/pagination, view detail, comment thread, cancel, rate & close |
| Workflow | Admin assigns/reassigns technicians; technician starts work and resolves with a note; full timeline |
| Admin dashboard | Totals by status/category, per-technician workload and average rating, average resolution time (MongoDB aggregation pipelines) |
| User management | Admin creates technician accounts with skills, activates/deactivates users |
| AI triage | Suggests category + priority from the complaint text (Claude API; rule-based fallback without a key) |
| RAG help desk | Admin manages a knowledge base; residents ask questions; the server retrieves the most relevant passages (TF-IDF + cosine similarity) and Claude answers only from them, with sources |
| Audit log | Node `EventEmitter` + `fs/promises` write every ticket event to `logs/activity.log`; admin can view it |
| Security | helmet headers, CORS, rate limiting on login and AI routes, JSON body size limit, input validation, no internal errors leaked in production |

### Technology stack and where each concept is used

| Technology / concept | Used for | Where |
|---|---|---|
| **Node.js core modules** | `events` (EventEmitter), `fs/promises`, `path` | `src/services/eventBus.js` |
| **ES6+ / async-await / modules** | Classes, destructuring, private methods (`#move`), `Promise.all`, CommonJS modules | everywhere, e.g. `src/services/ticketService.js` |
| **OOP** | `TicketService`, `AiService`, `AppError extends Error` | `src/services`, `src/utils` |
| **Express 5** | Routing, `express.Router`, route chaining | `src/routes/*` |
| **Middleware** | built-in (`express.json`, `express.static`), third-party (`helmet`, `cors`, `morgan`, `express-rate-limit`), custom (`protect`, `authorize`), router-level, error-handling | `src/app.js`, `src/middleware/*` |
| **REST API design** | Resource URLs, correct verbs and status codes (200/201/400/401/403/404/409/500), uniform JSON responses | `src/controllers/*` |
| **MVC / modular structure** | models → services → controllers → routes | `src/` |
| **MongoDB + Mongoose** | Schemas, validation, indexes, hooks, `populate`, aggregation pipelines | `src/models/*`, `TicketService.stats()` |
| **Embed vs reference** | Timeline and comments are **embedded** in the ticket; users are **referenced** | `src/models/Ticket.js` |
| **bcrypt** | Password hashing in a `pre('save')` hook (`bcryptjs`, same API, no native build on Windows) | `src/models/User.js` |
| **JWT** | Stateless login tokens, `Authorization: Bearer` | `src/middleware/auth.js` |
| **dotenv** | Secrets and config outside code | `.env.example`, `src/server.js` |
| **LLD / SOLID** | Single Responsibility (controller vs service), dependency injection through constructors (services can take a mock model/client), one transition table as the source of truth | `src/services/ticketService.js` |
| **Automated testing** | Unit tests + API integration tests with Supertest on an in-memory MongoDB | `tests/` |
| **Generative AI API** | Claude (`@anthropic-ai/sdk`) for triage and answers | `src/services/aiService.js` |
| **RAG** | Chunk → vectorise → retrieve top-k → augment prompt → generate with citations | `src/services/retriever.js`, `src/controllers/aiController.js` |
| **Docker** | `Dockerfile` + `docker-compose.yml` (app + MongoDB) | project root |
| **Frontend** | HTML/CSS/vanilla JS SPA calling the REST API with `fetch` | `public/` |

### Folder structure

```
fixit-desk/
├── public/                 # frontend (served by Express)
│   ├── index.html
│   ├── style.css
│   └── app.js
├── src/
│   ├── app.js              # express app: middleware + routes
│   ├── server.js           # loads .env, connects DB, starts server
│   ├── seed.js             # demo data
│   ├── config/db.js
│   ├── models/             # User, Ticket, KnowledgeDoc
│   ├── middleware/         # auth (protect/authorize), error handlers
│   ├── services/           # TicketService, AiService, retriever, eventBus
│   ├── controllers/        # auth, ticket, admin, ai
│   ├── routes/             # authRoutes, ticketRoutes, adminRoutes, aiRoutes
│   └── utils/AppError.js
├── tests/                  # unit.test.js, api.test.js
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## C. How to Run the Application

### 1. Prerequisites

| Software | Version | Needed for |
|---|---|---|
| Node.js | 20 or newer (tested on 24) | running the app |
| npm | comes with Node | installing packages |
| Git | any | cloning |
| MongoDB | 6+ locally, **or** a free MongoDB Atlas cluster, **or** Docker | database (optional, see "quick start" below) |
| Anthropic API key | optional | real AI answers; without it the app uses a built-in fallback |

### 2. Clone the repository

```bash
git clone https://github.com/<your-username>/fixit-desk.git
cd fixit-desk
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

```bash
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

Edit `.env`:

| Variable | Required | Example | Meaning |
|---|---|---|---|
| `PORT` | no | `5000` | server port |
| `NODE_ENV` | no | `development` | `production` hides internal error messages |
| `MONGO_URI` | yes | `mongodb://127.0.0.1:27017/fixit_desk` | MongoDB connection string, or `memory` |
| `JWT_SECRET` | yes | long random string | signs login tokens |
| `JWT_EXPIRES_IN` | no | `1d` | token lifetime |
| `CORS_ORIGIN` | no | `http://localhost:5173` | only if a frontend runs on another origin |
| `ANTHROPIC_API_KEY` | no | `sk-ant-...` | enables Claude for triage and help desk |
| `CLAUDE_MODEL` | no | `claude-opus-5-5` | model used for AI calls |

Generate a JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 5. Database setup

Pick **one**:

- **Local MongoDB:** install MongoDB Community Server, make sure the service is running, keep `MONGO_URI=mongodb://127.0.0.1:27017/fixit_desk`.
- **MongoDB Atlas (cloud, free):** create a free cluster → Database Access → add a user → Network Access → allow your IP → Connect → Drivers → copy the string into `MONGO_URI`, e.g. `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/fixit_desk`.
- **Docker:** `docker compose up -d mongo` and keep the local URI above.

Then load the demo data (this **wipes** users, tickets and knowledge docs in that database):

```bash
npm run seed
```

### 6. Run the backend + frontend

The frontend is served by the same Express server, so one command runs everything:

```bash
npm run dev       # auto-restarts on file changes
# or
npm start         # production style
```

**Quick start without installing MongoDB:** `npm run dev:memory` starts an in-memory MongoDB, seeds the demo data automatically and runs the app (data is lost when you stop it).

**Run everything in Docker:** `docker compose up --build` (starts MongoDB + the app; seed with `docker compose exec app node src/seed.js`).

### 7. Access URLs

| What | URL |
|---|---|
| Web app (frontend) | http://localhost:5000 |
| REST API base | http://localhost:5000/api |
| Health check | http://localhost:5000/api/health |

### 8. Demo accounts (created by the seed)

All use password **`Pass@123`**.

| Role | Email |
|---|---|
| Admin | `admin@fixit.test` |
| Technician (electrical, internet) | `sana@fixit.test` |
| Technician (plumbing, carpentry) | `ravi@fixit.test` |
| Resident (room B-204) | `aman@fixit.test` |
| Resident (room A-112) | `neha@fixit.test` |

The login page also has one-click buttons that fill these in.

### 9. Run the tests

```bash
npm test
```

16 tests: unit tests for the retriever and rule-based triage, and API tests that go through the whole complaint lifecycle (register → raise → assign → work → resolve → rate), role checks (401/403/404/409) and the AI endpoints. They use an in-memory MongoDB and never call the paid AI API. (Tests use Node's built-in `node:test` runner with Supertest; Jest's VM sandbox breaks the current MongoDB driver's handshake.)

### 10. Deployment (Render + Atlas)

1. Push the repo to GitHub.
2. Create a MongoDB Atlas cluster (step 5) and allow access from `0.0.0.0/0`.
3. On Render: **New → Web Service** → pick the repo → Build `npm install` → Start `npm start`.
4. Add env vars `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production` (and `ANTHROPIC_API_KEY` if you want AI).
5. Run the seed once from your machine with `MONGO_URI` pointing at Atlas: `npm run seed`.

---

## D. Actors / User Roles

| Actor | How they get an account | Responsibilities | Permissions |
|---|---|---|---|
| **Resident** | Signs up on the website | Raise complaints, follow progress, talk to the technician in comments, cancel if no longer needed, rate the fix, ask the help desk | Create tickets; view/comment/cancel/rate **only their own** tickets; use AI triage and help desk; edit own profile |
| **Technician** | Created by the admin | Do the assigned repair work and keep the status updated | View and comment **only tickets assigned to them**; move them `assigned → in_progress → resolved`; use help desk |
| **Admin (Warden office)** | Seeded / created in the database | Run the maintenance office: assign work, manage staff, maintain the help-desk documents, monitor performance | View all tickets with filters; assign/reassign; cancel; create technicians; activate/deactivate users; view stats and activity log; CRUD knowledge base; use AI |
| **Guest** (not logged in) | — | — | Register, login, health check only |

---

## E. Actor-Wise API Documentation

**Base URL:** `http://localhost:5000/api`

**Authentication:** every endpoint marked 🔒 needs the header

```
Authorization: Bearer <token from /auth/login or /auth/register>
```

**Response format** (all endpoints):

```json
{ "success": true, "message": "optional text", "data": { } }
```

```json
{ "success": false, "message": "what went wrong" }
```

**Status codes used:** `200` OK, `201` created, `400` validation error, `401` not logged in / bad token, `403` wrong role, `404` not found (or not yours), `409` conflict (duplicate email, invalid status change), `429` rate limited, `500` server error.

---

### Actor: Guest (public)

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/health` | Server status and AI mode | none |
| POST | `/auth/register` | Register as a resident | none (rate limited) |
| POST | `/auth/login` | Login (any role) | none (rate limited) |

#### `POST /api/auth/register`

Body: `name` (required), `email` (required), `password` (required, min 6), `room`, `phone`. Any `role` sent is ignored — sign-up always creates a resident.

```json
{
  "name": "Aman Verma",
  "email": "aman@fixit.test",
  "password": "Pass@123",
  "room": "B-204",
  "phone": "9000000004"
}
```

Response `201`:

```json
{
  "success": true,
  "message": "Registered successfully",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": "6650f1...", "name": "Aman Verma", "email": "aman@fixit.test", "role": "resident", "room": "B-204", "phone": "9000000004", "skills": [] }
  }
}
```

Errors: `400` validation (`"Password must be at least 6 characters"`), `409` `"email already exists"`.

#### `POST /api/auth/login`

```json
{ "email": "admin@fixit.test", "password": "Pass@123" }
```

Response `200`:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOi...",
    "user": { "id": "6650f0...", "name": "Warden Office", "email": "admin@fixit.test", "role": "admin" }
  }
}
```

Errors: `400` missing fields, `401` `"Invalid email or password"`, `403` account deactivated.

#### `GET /api/health`

```json
{ "success": true, "status": "ok", "ai": "rules-fallback", "time": "2026-11-30T05:00:00.000Z" }
```

---

### Actor: Any logged-in user (resident, technician, admin)

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/auth/me` | View own profile | 🔒 any role |
| PUT | `/auth/me` | Update own name, phone, room, password | 🔒 any role |
| GET | `/tickets` | List tickets (automatically scoped by role) | 🔒 any role |
| GET | `/tickets/:id` | Ticket detail with timeline and comments | 🔒 owner / assignee / admin |
| POST | `/tickets/:id/comments` | Add a comment | 🔒 owner / assignee / admin |
| POST | `/ai/ask` | Ask the RAG help desk | 🔒 any role (15/min) |

#### `PUT /api/auth/me`

```json
{ "phone": "9876543210", "room": "B-205" }
```

Response `200`: `{ "success": true, "message": "Profile updated", "data": { "id": "...", "name": "Aman Verma", "room": "B-205", ... } }`

#### `GET /api/tickets?status=open&category=plumbing&q=tap&page=1&limit=20`

All query params are optional. Residents get only their tickets, technicians only tickets assigned to them, admin gets everything.

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "_id": "6650f2...",
        "code": "FX-SVI0L25",
        "title": "Bathroom tap leaking continuously",
        "category": "plumbing",
        "priority": "medium",
        "status": "open",
        "location": "B-204",
        "raisedBy": { "_id": "...", "name": "Aman Verma", "room": "B-204" },
        "assignedTo": null,
        "createdAt": "2026-11-30T04:31:00.000Z"
      }
    ],
    "total": 1,
    "page": 1,
    "pages": 1
  }
}
```

#### `GET /api/tickets/:id`

```json
{
  "success": true,
  "data": {
    "_id": "6650f2...",
    "code": "FX-SVI0L25",
    "title": "Switchboard sparking near bed",
    "status": "in_progress",
    "priority": "high",
    "raisedBy": { "name": "Neha Patil", "room": "A-112" },
    "assignedTo": { "name": "Sana Shaikh", "phone": "9000000003" },
    "history": [
      { "status": "open", "note": "Complaint raised", "by": { "name": "Neha Patil", "role": "resident" }, "at": "..." },
      { "status": "assigned", "note": "Assigned to Sana Shaikh", "by": { "name": "Warden Office", "role": "admin" }, "at": "..." },
      { "status": "in_progress", "note": "Checking wiring, MCB switched off", "by": { "name": "Sana Shaikh", "role": "technician" }, "at": "..." }
    ],
    "comments": [
      { "_id": "...", "text": "Please come before 6 PM.", "by": { "name": "Neha Patil", "role": "resident" }, "at": "..." }
    ]
  }
}
```

Error: `404` `"Ticket not found"` also when the ticket exists but is not yours (so IDs cannot be probed).

#### `POST /api/tickets/:id/comments`

```json
{ "text": "Washer replaced, please check tonight." }
```

Response `201`: `{ "success": true, "message": "Comment added", "data": { ...full ticket... } }`

#### `POST /api/ai/ask` — RAG help desk

```json
{ "question": "My switch is giving sparks, what should I do?" }
```

Response `200`:

```json
{
  "success": true,
  "data": {
    "answer": "Switch off the MCB in your room immediately and call the warden desk at extension 100, then raise a HIGH priority complaint [1].",
    "sources": [ { "title": "Electrical safety", "part": 1, "score": 0.29 } ],
    "source": "ai"
  }
}
```

`source` is `ai` (Claude answered from the retrieved passages), `retrieval-only` (no API key: best matching passage returned as-is) or `none` (nothing relevant found).

---

### Actor: Resident

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/ai/triage` | Get suggested category + priority for a draft complaint | 🔒 resident, admin |
| POST | `/tickets` | Raise a complaint | 🔒 resident |
| GET | `/tickets` | My complaints | 🔒 resident |
| PATCH | `/tickets/:id/cancel` | Cancel (only while `open` or `assigned`) | 🔒 resident (own), admin |
| POST | `/tickets/:id/feedback` | Rate a `resolved` complaint → `closed` | 🔒 resident (own) |

#### `POST /api/ai/triage`

```json
{ "title": "Water overflow in washroom", "description": "Pipe burst, flood on the floor" }
```

```json
{
  "success": true,
  "data": { "category": "plumbing", "priority": "high", "reason": "A burst pipe flooding the floor is urgent.", "source": "ai" }
}
```

#### `POST /api/tickets`

Body: `title` (required, ≤120), `description` (required, ≤2000), `category` (`plumbing | electrical | carpentry | internet | cleaning | other`), `priority` (`low | medium | high`), `location` (defaults to the resident's room).

```json
{
  "title": "Bathroom tap leaking",
  "description": "The tap keeps dripping even when fully closed.",
  "category": "plumbing",
  "priority": "medium",
  "location": "B-204"
}
```

Response `201`:

```json
{
  "success": true,
  "message": "Complaint raised",
  "data": {
    "_id": "6650f3...",
    "code": "FX-SWENE51",
    "status": "open",
    "title": "Bathroom tap leaking",
    "history": [ { "status": "open", "note": "Complaint raised", "by": { "name": "Aman Verma" } } ]
  }
}
```

Errors: `400` `"Title is required"`, `403` if a non-resident calls it.

#### `PATCH /api/tickets/:id/cancel`

```json
{ "note": "Fixed it myself" }
```

Response `200`: `{ "success": true, "message": "Complaint cancelled", "data": { "status": "cancelled", ... } }` — `409` `"Cannot change status from 'closed' to 'cancelled'"` if it is too late.

#### `POST /api/tickets/:id/feedback`

```json
{ "rating": 5, "feedback": "Quick fix, thanks!" }
```

Response `200`: `{ "success": true, "message": "Thanks for the feedback", "data": { "status": "closed", "rating": 5, ... } }` — `400` if rating is not 1-5, `409` if the ticket is not `resolved`.

---

### Actor: Technician

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/tickets` | Tickets assigned to me | 🔒 technician |
| GET | `/tickets/:id` | Detail of an assigned ticket | 🔒 technician (assignee) |
| PATCH | `/tickets/:id/status` | Move `assigned → in_progress` or `in_progress → resolved` | 🔒 technician (assignee) |
| POST | `/tickets/:id/comments` | Talk to the resident | 🔒 technician (assignee) |

#### `PATCH /api/tickets/:id/status`

```json
{ "status": "resolved", "note": "Pipe joint replaced" }
```

Response `200`:

```json
{ "success": true, "message": "Status updated", "data": { "status": "resolved", "resolvedAt": "2026-11-30T05:01:40.849Z", ... } }
```

Errors: `400` status other than `in_progress`/`resolved`, `404` not assigned to you, `409` `"Cannot change status from 'assigned' to 'resolved'"`.

---

### Actor: Admin (Warden office)

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/tickets` | All tickets with filters (`status`, `category`, `priority`, `q`, `page`, `limit`) | 🔒 admin |
| PATCH | `/tickets/:id/assign` | Assign / reassign a technician | 🔒 admin |
| PATCH | `/tickets/:id/cancel` | Cancel any open/assigned ticket | 🔒 admin |
| GET | `/admin/users?role=technician` | List users (optional role filter) | 🔒 admin |
| POST | `/admin/technicians` | Create a technician account | 🔒 admin |
| PATCH | `/admin/users/:id/status` | Activate / deactivate a user | 🔒 admin |
| GET | `/admin/stats` | Dashboard numbers | 🔒 admin |
| GET | `/admin/activity?limit=50` | Recent lines of the activity log file | 🔒 admin |
| GET | `/admin/kb` | List knowledge-base documents | 🔒 admin |
| POST | `/admin/kb` | Add a document | 🔒 admin |
| PUT | `/admin/kb/:id` | Edit a document | 🔒 admin |
| DELETE | `/admin/kb/:id` | Delete a document | 🔒 admin |

#### `PATCH /api/tickets/:id/assign`

```json
{ "technicianId": "6650f0a1b2c3d4e5f6a7b8c9" }
```

Response `200`: `{ "success": true, "message": "Technician assigned", "data": { "status": "assigned", "assignedTo": { "name": "Ravi Kumar", ... }, ... } }` — `404` `"Active technician not found"`, `409` if the ticket is already in progress or closed.

#### `POST /api/admin/technicians`

```json
{
  "name": "Ravi Kumar",
  "email": "ravi@fixit.test",
  "password": "Pass@123",
  "phone": "9000000002",
  "skills": ["plumbing", "carpentry"]
}
```

Response `201`: `{ "success": true, "message": "Technician created", "data": { "id": "...", "role": "technician", "skills": ["plumbing", "carpentry"], ... } }`

#### `PATCH /api/admin/users/:id/status`

```json
{ "isActive": false }
```

Response `200`: `{ "success": true, "message": "User deactivated", "data": { "isActive": false, ... } }` — a deactivated user cannot log in and their existing token stops working.

#### `GET /api/admin/stats`

```json
{
  "success": true,
  "data": {
    "total": 5,
    "byStatus": { "open": 1, "assigned": 1, "in_progress": 1, "closed": 2 },
    "byCategory": { "plumbing": 2, "carpentry": 1, "electrical": 1, "internet": 1 },
    "technicians": [
      { "technicianId": "...", "name": "Ravi Kumar", "assigned": 2, "resolved": 2, "avgRating": 5 },
      { "technicianId": "...", "name": "Sana Shaikh", "assigned": 2, "resolved": 0, "avgRating": null }
    ],
    "avgResolutionHours": 14
  }
}
```

#### `GET /api/admin/activity`

```json
{
  "success": true,
  "data": [
    "2026-11-30T05:01:40.865Z | FX-SWENE51 | closed | status=closed | by=Aman Verma (resident)",
    "2026-11-30T05:01:40.849Z | FX-SWENE51 | resolved | status=resolved | by=Ravi Kumar (technician)"
  ]
}
```

#### `POST /api/admin/kb`

Separate paragraphs with a blank line; each paragraph becomes a searchable chunk.

```json
{
  "title": "Laundry rules",
  "content": "Washing machines are on the ground floor and work from 7 AM to 11 PM.\n\nBook a slot at the warden desk on weekends.",
  "tags": ["laundry"]
}
```

Response `201`: `{ "success": true, "message": "Document added", "data": { "_id": "...", "title": "Laundry rules", ... } }`

`PUT /api/admin/kb/:id` takes the same fields (all optional); `DELETE /api/admin/kb/:id` returns `{ "success": true, "message": "Document deleted" }`.

---

## How the AI parts work

**Triage:** `POST /ai/triage` sends the title and description to Claude with a system prompt that asks for a JSON object with a category, priority and reason. The server validates the JSON against the allowed values. If there is no API key, or the call fails, a keyword-based classifier (`ruleTriage`) answers instead, so the feature always works.

**RAG help desk:**

1. **Chunk:** every knowledge-base document is split into paragraphs.
2. **Vectorise:** each chunk and the question become TF-IDF vectors (term frequency × inverse document frequency).
3. **Retrieve:** chunks are ranked by cosine similarity and the top 3 are kept.
4. **Augment:** those chunks are put into the prompt as numbered context.
5. **Generate:** Claude answers only from that context and cites `[1]`, `[2]`; if nothing relevant was retrieved it says so instead of guessing.

TF-IDF is used instead of an embeddings API so the project runs with no extra service; for a large knowledge base it would be replaced by embeddings stored in a vector database (Atlas Vector Search, pgvector).

---

## Security notes

- Passwords are hashed with bcrypt and never returned (`select: false`).
- Public sign-up can only create residents; the `role` field is ignored.
- Residents and technicians get `404` for tickets that are not theirs, so ticket IDs cannot be probed.
- `helmet` sets security headers (including a Content Security Policy, so the frontend uses no inline scripts); every value the frontend renders is HTML-escaped.
- Login/register are limited to 20 attempts per 15 minutes per IP; AI routes to 15 per minute.
- JSON bodies are limited to 50 KB; search input is regex-escaped.
- In production, 500 errors return a generic message.
- Known limit: the frontend keeps the JWT in `localStorage` for simplicity; an `httpOnly` cookie would be safer.
