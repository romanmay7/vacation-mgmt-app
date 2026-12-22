# Vacation Management App

A full-stack vacation request system: requesters submit, edit, and cancel their own leave; validators review the team queue and calendar; everyone can export approved time off. The backend is **Node.js + TypeScript + TypeORM + PostgreSQL** on a **Common Event Framework pattern** built from `node:http` and `node:events` — not Express, and not the `commoneventframework` npm package. The frontend is **Vue 3 + Pinia + Vue Router + Axios + shadcn-vue + Tailwind CSS**.

This README is written so an evaluator can clone, run, test, and exercise every required behavior without reading the source first.

---

## Table of contents

1. [Project overview & architecture](#1-project-overview--architecture)
2. [Prerequisites & setup](#2-prerequisites--setup)
3. [Seeded demo credentials](#3-seeded-demo-credentials)
4. [API endpoints](#4-api-endpoints)
5. [Sample API requests](#5-sample-api-requests)
6. [Security (JWT, CORS, passwords, roles)](#6-security-jwt-cors-passwords-roles)
7. [Running automated tests](#7-running-automated-tests)
8. [Five custom features](#8-five-custom-features)
9. [Key technical decisions & trade-offs](#9-key-technical-decisions--trade-offs)
10. [Known limitations & future improvements](#10-known-limitations--future-improvements)
11. [How I used AI (Cursor)](#11-how-i-used-ai-cursor)
12. [Key architectural benefits & caveats](#12-key-architectural-benefits--caveats)

---

## 1. Project overview & architecture

This is a **monorepo with two fully independent packages**. They do not share runtime source. Each has its own `package.json`, `tsconfig.json`, `.env`, and start command.

```
vacation-mgmt-app/
├── backend/                  # native HTTP + EventEmitter API + TypeORM + Vitest
│   ├── src/
│   │   ├── server.ts         # node:http entry: parse request, emit domain event
│   │   ├── eventBus.ts       # central EventEmitter bus
│   │   ├── controllers/      # listeners for auth, vacations, audit side effects
│   │   ├── services/         # VacationService, authService
│   │   ├── entities/         # User, VacationRequest, VacationAuditLog
│   │   ├── auth/             # JWT sign/verify + requireAuth / requireRole
│   │   ├── http/             # routes, JSON, CORS, AppError
│   │   └── utils/            # dates, workingDays, csv, ics
│   └── src/seed.ts
├── frontend/                 # Vue 3 SPA
│   └── src/
│       ├── views/            # login, signup, my-vacations, validator, calendar
│       ├── stores/auth.ts    # Pinia session
│       ├── router/           # auth + role guards
│       └── api/              # Axios client + JWT interceptor
├── .cursor/rules/            # persistent AI constraints + prompt history
└── developer_log/            # phase notes, screenshots, sample exports
```

### Backend (`/backend`)

| Piece | Choice |
| --- | --- |
| Runtime | Node.js + TypeScript |
| HTTP | Native `node:http` in `src/server.ts`. Routes live in `src/http/routes.ts`. **No Express, cors, helmet, or `commoneventframework` package.** |
| Events | Central bus in `src/eventBus.ts` (`node:events` `EventEmitter`). `server.ts` parses method/URL/JSON and emits a domain event; controllers listen and reply. |
| Database | Native PostgreSQL on `localhost:5432` + TypeORM (`synchronize: true` in development) |
| Auth | Stateless JWT (`Authorization: Bearer <token>`), roles `REQUESTER` \| `VALIDATOR` |
| Dates | PostgreSQL `DATE` columns stored and returned as `YYYY-MM-DD` strings |
| Tests | Vitest against a real local database |

Request flow:

```text
HTTP request
  → server.ts (node:http) parses URL, method, headers, query, JSON body
  → matchRoute() maps METHOD + path to a domain event (e.g. vacation.create)
  → eventBus.emitAsync(event, { request, reply })
  → controller listener calls vacationService / authService
  → reply(status, body) writes JSON + CORS headers
```

After a successful create/update/approve/reject, `VacationService` emits a follow-up event (`vacation.created`, `vacation.updated`, `vacation.approved`, `vacation.rejected`). `auditController` listens and writes `VacationAuditLog` without the HTTP controller knowing about persistence of the timeline.

Controllers call **direct service methods** (`vacationService.createRequest(...)`, `authService.register(...)`). There is no Command / CommandBus / ICommand layer. `npm run build` compiles `eventBus.ts` → `dist/eventBus.js` and `server.ts` → `dist/server.js`.

### Frontend (`/frontend`)

| Piece | Choice |
| --- | --- |
| UI | Vue 3 (`<script setup lang="ts">`) + Vite + Tailwind CSS + shadcn-vue |
| State / routing | Pinia + Vue Router with global auth and role guards |
| HTTP | Axios (`VITE_API_URL`), JWT interceptor, 401 → logout (except login/register) |
| Roles | Unauthenticated users only reach `/login` and `/signup`. Requesters use **My Vacations** + read-only **Team Calendar**. Validators use **Manage Requests** + calendar approve/reject. |

---

## 2. Prerequisites & setup

**Required locally (no Docker):**

- **Node.js 20+** and npm
- **PostgreSQL 14+** running natively on `localhost:5432`
- `psql` (or any Postgres client) to create the database and role once

Confirm Postgres is up:

```bash
pg_isready -h localhost -p 5432
```

### 2.1 Create the database (one-time)

The backend `.env.example` expects database `vacation_management` owned by `vacation_user` / `vacation_pass`. From any Postgres superuser session:

```bash
psql -h localhost -p 5432 -d postgres -c "CREATE USER vacation_user WITH PASSWORD 'vacation_pass';"
psql -h localhost -p 5432 -d postgres -c "CREATE DATABASE vacation_management OWNER vacation_user;"
psql -h localhost -p 5432 -d vacation_management -c "GRANT ALL ON SCHEMA public TO vacation_user;"
```

If the user or database already exists, skip the failing `CREATE` and continue. Tables are created automatically by TypeORM on first backend start (`synchronize: true`).

### 2.2 Backend environment

```bash
cd backend
cp .env.example .env
# or, if your tree has .env_example instead:
# cp .env_example .env
```

`backend/.env` must contain:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USER=vacation_user
DB_PASS=vacation_pass
DB_NAME=vacation_management
JWT_SECRET=dev_secret_change_me
FRONT_END_URL=http://localhost:5173
```

Change `JWT_SECRET` before any non-local use. `FRONT_END_URL` is the CORS allow-origin for the Vue app.

```bash
npm install
npm run seed
npm run dev
```

The API listens on [http://localhost:3000](http://localhost:3000). `npm run seed` is **idempotent**: it upserts the four demo users and replaces their sample vacation rows (including audit-log entries).

### 2.3 Frontend environment

In a **second terminal**:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

`frontend/.env`:

```env
VITE_API_URL=http://localhost:3000/api
```

Open [http://localhost:5173](http://localhost:5173). The SPA talks to the API under `/api`.

The two folders **start independently**. You can run only the backend (curl/Postman) or only the frontend once the API is up.

### 2.4 Useful scripts

| Where | Command | What it does |
| --- | --- | --- |
| `/backend` | `npm run dev` | Native HTTP server with watch (`tsx watch src/server.ts`) |
| `/backend` | `npm run seed` | Upsert demo users + sample vacations |
| `/backend` | `npm test` | Vitest (business rules, HTTP, working days, register) |
| `/backend` | `npm run build` | `tsc` → `dist/server.js`, `dist/eventBus.js` |
| `/backend` | `npm start` | Run the compiled server (`node dist/server.js`) |
| `/frontend` | `npm run dev` | Vite dev server (`:5173`) |
| `/frontend` | `npm run build` | `vue-tsc` + production bundle |

---

## 3. Seeded demo credentials

Password for every seed account: **`Password123!`**

| Name | Email | Role | Annual allowance | Typical use |
| --- | --- | --- | --- | --- |
| Morgan Vale | `validator@company.com` | `VALIDATOR` | 25 | Queue, coverage alerts, CSV export, calendar approve/reject |
| Alice Nguyen | `alice@company.com` | `REQUESTER` | 20 | Dashboard, leave balance, create/edit/cancel |
| Bob Ramirez | `bob@company.com` | `REQUESTER` | 22 | Pending request that **overlaps** Alice’s approved December leave (coverage demo) |
| Charlie Patel | `charlie@company.com` | `REQUESTER` | 20 | Extra approved / pending / rejected rows for calendar and filters |

Self-registration at `/signup` always creates a `REQUESTER` with allowance **20** and logs them in immediately. You cannot self-register as a validator.

---

## 4. API endpoints

Base URL: `http://localhost:3000`

Unless noted, send `Authorization: Bearer <token>` and `Content-Type: application/json`.

| Method | Path | Auth | Role | Purpose |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Public | — | `{ email, password }` → `{ token, user }` |
| `POST` | `/api/auth/register` | Public | — | Self-signup as `REQUESTER` → `{ token, user }` (`201`) |
| `GET` | `/api/auth/me` | JWT | Any | Current user (never includes `passwordHash`) |
| `GET` | `/api/vacations/mine` | JWT | Any | Current user’s requests |
| `GET` | `/api/vacations/balance` | JWT | Any | `{ annualAllowanceDays, usedDays, pendingDays, remainingDays }` |
| `POST` | `/api/vacations` | JWT | Requester (any authed user for self) | Create `PENDING` request |
| `PATCH` | `/api/vacations/:id` | JWT | Owner | Edit a `PENDING` request |
| `DELETE` | `/api/vacations/:id` | JWT | Owner | Cancel a `PENDING` request |
| `GET` | `/api/vacations` | JWT | **VALIDATOR** | Paginated list (`status`, `userId`, `page`, `limit`) |
| `PATCH` | `/api/vacations/:id/approve` | JWT | **VALIDATOR** | Approve pending |
| `PATCH` | `/api/vacations/:id/reject` | JWT | **VALIDATOR** | Reject pending (**comment required**) |
| `GET` | `/api/vacations/calendar` | JWT | Any | `from` & `to` (`YYYY-MM-DD`); `PENDING` + `APPROVED` only |
| `GET` | `/api/vacations/:id/activity` | JWT | Any | Chronological audit trail |
| `GET` | `/api/vacations/export` | JWT | **VALIDATOR** | CSV payload for current filters (`{ filename, content, mimeType }`) |
| `GET` | `/api/vacations/calendar.ics` | JWT | Any | iCal of **approved** vacations in range |
| `GET` | `/api/vacations/:id/ics` | JWT | Any | iCal for one **approved** request |

JSON errors look like `{ "error": "…" }` with HTTP `400` / `401` / `403` / `404` / `409`. Export endpoints return JSON wrapping file text (`{ filename, content, mimeType }`); the SPA turns them into downloads.

---

## 5. Sample API requests

Start the backend first (`cd backend && npm run seed && npm run dev`). Examples use `curl`. Postman: same URL, method, JSON body, and optional `Authorization` header.

### 5.1 Login (200) then call `/me`

```bash
curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@company.com","password":"Password123!"}'
```

**Expected:** `200` with `token` (JWT) and `user.role === "REQUESTER"`. `passwordHash` is absent.

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@company.com","password":"Password123!"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

curl -s http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer $TOKEN"
```

**Expected:** `200` and Alice’s public profile (`alice@company.com`, allowance `20`).

### 5.2 Missing token (401)

```bash
curl -i http://localhost:3000/api/auth/me
```

**Expected:** `401` and `{"error":"Missing Authorization header"}`.

### 5.3 Create a vacation (201) and reject an overlap (409)

Use dates **on or after today** in `YYYY-MM-DD`. Example assuming “today” is still in early December 2026; adjust if you run this later.

```bash
curl -s -X POST http://localhost:3000/api/vacations \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"startDate":"2026-12-14","endDate":"2026-12-16","reason":"Long weekend"}'
```

**Expected:** `201`, `status: "PENDING"`, plus `calendarDays` / `workingDays`. Creating a second request that overlaps this range (or Alice’s seeded Dec 8–12 approved leave) returns **`409`**: *This vacation overlaps an existing pending or approved request*.

### 5.4 Validator-only list (403 vs 200)

```bash
# Alice is a requester — forbidden
curl -i http://localhost:3000/api/vacations \
  -H "Authorization: Bearer $TOKEN"
```

**Expected:** `403`.

```bash
VTOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"validator@company.com","password":"Password123!"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

curl -s "http://localhost:3000/api/vacations?status=PENDING&page=1&limit=8" \
  -H "Authorization: Bearer $VTOKEN"
```

**Expected:** `200` paginated `{ items, total, page, totalPages }`. Pending items that overlap a teammate’s **approved** leave include `overlappingApprovedCount` and `overlappingEmployeeNames` (Bob’s December pending request should mention Alice).

### 5.5 Register a requester (201) vs duplicate (409)

```bash
curl -i -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Dana Lee","email":"dana.lee@example.com","password":"Password123!"}'
```

**Expected:** `201`, `user.role === "REQUESTER"`, JWT present. Sending the same email again → **`409`**: *An account with this email already exists*. Sending `"role":"VALIDATOR"` in the body still creates a **REQUESTER**.

### Postman

1. `POST http://localhost:3000/api/auth/login` with JSON `{ "email": "validator@company.com", "password": "Password123!" }`.
2. Copy `token`.
3. Authorization → Bearer Token → paste it.
4. `GET http://localhost:3000/api/vacations/calendar?from=2026-12-01&to=2026-12-31`.
5. **Expected:** only `PENDING` and `APPROVED` rows (no `REJECTED`), each with working-day counts and coverage fields.

---

## 6. Security (JWT, CORS, passwords, roles)

### JWT

- Algorithm: HMAC SHA-256 (`jsonwebtoken`), secret from `JWT_SECRET`.
- Claims: `{ sub: userId, role: "REQUESTER" | "VALIDATOR" }`, expiry **12 hours**.
- Clients send `Authorization: Bearer <token>`. `requireAuth` verifies the signature, loads the user from Postgres, and `requireRole` enforces validator-only routes (`403 Forbidden`).
- Invalid/missing/expired tokens → `401`. Handlers never return `passwordHash`.

### Passwords

- Stored as **bcryptjs** hashes (cost factor 10). Seed and register both hash; login uses `bcrypt.compare`.
- Registration rules: ≥ 8 characters, at least one letter and one number. Weak or missing passwords → `400` with a specific message.

### Roles

- Seeded validators exist only in `npm run seed`.
- `POST /api/auth/register` **forces** `REQUESTER` server-side. A payload `role: "VALIDATOR"` is ignored, not elevated.
- Vue Router: unauthenticated users are sent to `/login`; `/signup` is also public. Requesters cannot open `/validator`; validators are redirected away from `/my-vacations`.

### CORS

The native server does not use the `cors` npm package. Every response, including `OPTIONS` preflight, sets:

- `Access-Control-Allow-Origin`: `FRONT_END_URL` (default `http://localhost:5173`)
- `Access-Control-Allow-Methods`: `OPTIONS,GET,POST,PUT,PATCH,DELETE`
- `Access-Control-Allow-Headers`: includes `Authorization` and `Content-Type`
- `Access-Control-Allow-Credentials`: `true`

`OPTIONS` is handled in `server.ts` and always advertises `PATCH`, so browser approve/reject/edit preflights succeed.

### Other

- No Express, Helmet, or cookie sessions. Auth is header-only.
- Duplicate emails are rejected case-insensitively (`409`).
- TypeORM `synchronize: true` is for local/demo only — not a production migration strategy.

---

## 7. Running automated tests

Postgres must be reachable with the same `backend/.env` credentials (tests use the real database and clean up rows they insert).

```bash
cd backend
npm test
```

Watch mode: `npm run test:watch`.

**Expected:** all files pass (currently **45 tests** across 4 files).

| File | What it covers |
| --- | --- |
| `src/services/vacationService.test.ts` | Core business rules 1–6, listings/calendar, leave-allowance enforcement, coverage fields, audit trail |
| `src/controllers/vacations.http.test.ts` | HTTP events: 401 without token, requester forbidden from list-all/approve, reject without comment, calendar hides `REJECTED`, balance + CSV export |
| `src/controllers/auth.http.test.ts` | `POST /api/auth/register`: success + JWT, hashed password, duplicate `409`, invalid fields `400`, `role: VALIDATOR` still creates `REQUESTER` |
| `src/utils/workingDays.test.ts` | Mon–Fri working-day math vs calendar days (weekends, Fri–Mon spans, inverted ranges) |

### Business rules enforced in `VacationService` (and tested)

1. **`endDate >= startDate`** — same-day leave is allowed; inverted ranges → `400`.
2. **No overlapping `PENDING` or `APPROVED` requests** for the same user. Interval test: `existing.startDate <= newEnd AND existing.endDate >= newStart`. `REJECTED` does **not** block a resubmit. Edit excludes the current row’s id.
3. **`startDate` cannot be in the past** (`startDate >= today` as a local `YYYY-MM-DD`).
4. **Only the owner** can `PATCH`/`DELETE`, and only while status is `PENDING` (`403` / `409` otherwise).
5. **Reject requires a non-empty comment** (whitespace-only fails) → `400`.
6. **Only `VALIDATOR`** can approve or reject → `403` for requesters.

**Additional rules from the custom features:** a create/edit cannot consume more **working days** than `remainingDays` (`400`); coverage metadata is attached for pending list items and calendar entries; create/update/approve/reject write `VacationAuditLog` rows.

---

## 8. Five custom features

### 8.1 Working-day calculator (weekend exclusion)

**What it does.** Every request carries `calendarDays` (inclusive date count) and `workingDays` (weekdays only). The live create/edit form, request lists, validator table, and detail modals all show both. The assignment title said “Fri–Sat weekend”; the implementation bullet required excluding **Saturday and Sunday**. The app uses a **Monday–Friday** workweek.

**Why it matters.** Leave balances and “how long is this trip?” should match how the company counts time off. A Fri–Mon span is 4 calendar days but only **2** working days (Friday + Monday).

**How to try it**

1. Log in as `alice@company.com`.
2. On **My Vacations**, set start and end to a **Saturday** (e.g. 2026-12-05). The form should read **0 working days · 1 calendar day (Mon–Fri)**.
3. Set **14 Dec 2026 – 18 Dec 2026** (Mon–Fri). Expect **5 working days · 5 calendar days**.
4. Open a seeded card such as Alice’s **8–12 Dec** (Tue–Sat): **4 working days · 5 calendar days**.
5. Log in as validator and confirm the **Days** column uses the same wording.

### 8.2 Annual leave allowance & balance enforcement

**What it does.** Each user has `annualAllowanceDays` (seed defaults 20 / 22 / 25; new sign-ups get 20). `usedDays` = working days of `APPROVED` requests; `pendingDays` = working days of `PENDING` requests; `remainingDays = max(0, allowance − used − pending)`. Create and edit in `VacationService` fail with `400` if the request’s working days exceed remaining (the current pending row is excluded on edit so you can reshape the same balance). The requester dashboard shows four cards: **Allowance, Approved, Pending, Remaining**.

**Why it matters.** Without a cap, requesters can stack unlimited pending weeks. Validators and employees see the same numbers the API enforces.

**How to try it**

1. Log in as Alice. Expect something like **20 / 4 / 3 / 13** after seed (approved Dec 8–12 = 4 wd; pending Dec 22–24 = 3 wd).
2. Create a short weekday request that fits remaining; **Pending** should rise and **Remaining** fall.
3. In the form, pick a long range (e.g. mid-December through late January). The UI warns *This request uses more working days than you have remaining.* Submit: the API returns **400** *remaining leave balance* (or **409** if that range also overlaps an existing request — pick a gap after her pending dates to see the allowance error alone).
4. `GET /api/vacations/balance` with Alice’s token should match the cards.

### 8.3 Team coverage / overlap warnings for validators

**What it does.** For `GET /api/vacations` (pending items) and `GET /api/vacations/calendar`, the API counts **other employees’ `APPROVED`** requests that overlap the same dates (`overlappingApprovedCount`, `overlappingEmployeeNames`). The validator table and calendar/request modal show: *Coverage alert: N teammate(s) already approved on these dates*.

**Why it matters.** Approving a second person off on the same week can leave the team uncovered. The warning is advisory (it does not block approve) so validators can still override with context.

**How to try it**

1. Log in as `validator@company.com`.
2. Open **Manage Requests**. Bob Ramirez, **10–12 Dec 2026** (pending, medical appointment) overlaps Alice’s **approved** 8–12 Dec. You should see a coverage alert naming **Alice Nguyen**.
3. Open **Team Calendar**, click Bob’s pill on 10–12 Dec. The modal repeats the same alert.
4. Approve Bob if you want; the alert is about *already approved* teammates, so Alice still counts until her trip is no longer approved.

### 8.4 Request audit trail / activity timeline

**What it does.** Entity `VacationAuditLog` (`id`, `vacationRequestId`, `actorId`, `action`: `CREATED` \| `UPDATED` \| `APPROVED` \| `REJECTED`, `note`, `createdAt`). Every create, edit, approve, and reject writes a row. `GET /api/vacations/:id/activity` returns chronological entries with actor names. Seeded requests include submit + review events. The detail modal (requester list, validator table, calendar) renders the timeline.

**Why it matters.** Disputes (“who approved this?”, “what did the dates used to be?”) are answerable without digging in the database.

**How to try it**

1. As Alice, click a request card (e.g. Family visit). Activity should include **Submitted by Alice Nguyen** and **Approved by Morgan Vale**.
2. Edit a **pending** request (Holiday travel): change the end date, save, reopen the modal — an **Updated** line appears.
3. As validator, reject another pending request with a comment. The timeline should show **Rejected** plus that comment.
4. Cancel (delete) does **not** write an audit row; the request and its logs are removed (cascade).

### 8.5 CSV report & iCal (`.ics`) export

**What it does.** Validators get **Export CSV** on Manage Requests. The file uses the **current filters** (status / employee), not only the current page, and columns: employee, start/end, working days, calendar days, status, reason, comment. Anyone on **Team Calendar** can **Download .ics** for approved vacations in the visible range. Approved-request modals have the same button for a single event. Files are RFC 5545 (`BEGIN:VCALENDAR`, all-day `DTSTART`/`DTEND` with exclusive end date).

**Why it matters.** Ops can dump the queue to a spreadsheet; employees can drop approved leave into Google Calendar, Outlook, or Apple Calendar without retyping dates.

**How to try it**

1. As validator, filter e.g. **Pending**, click **Export CSV**. Open the download: header row present, Bob/Alice/Charlie names, working-day column, no binary garbage.
2. Open **Team Calendar** → **Download .ics**. Import into a calendar app, or open the file in a text editor and confirm `BEGIN:VEVENT` rows only for **APPROVED** trips (Alice 8–12 Dec, Charlie 28–31 Dec, Bob’s January approved range if it falls in view).
3. Click an **approved** pill → **Download .ics** in the modal. Pending modals do not offer a single-event `.ics` (API returns `400` if you call `/api/vacations/:id/ics` on a non-approved id).

---

## 9. Key technical decisions & trade-offs

### Common Event Framework without Express, the CEF package, or the Command pattern

Assignment constraints forbid Express (`express` / `cors` / `helmet`) and Command/CommandBus abstractions. The HTTP surface is now a **hand-rolled Common Event Framework**:

1. **`src/server.ts`** — `http.createServer`. Parses URL, method, headers, query string, and JSON body with Node built-ins only.
2. **`src/http/routes.ts`** — maps `METHOD + path` (including `:id`) to a domain event name such as `auth.login` or `vacation.approve`.
3. **`src/eventBus.ts`** — singleton `EventEmitter`. `emitAsync` waits for async listeners so audit writes finish before the reply is returned.
4. **`src/controllers/`** — register listeners. Each listener authenticates if needed, calls **one service method**, and replies through the `reply` callback on the event payload (the payload can also carry `res` in a future extension).
5. **Follow-up events** — after create/update/approve/reject, the service emits `vacation.created` / `updated` / `approved` / `rejected`. `auditController` is a second listener that writes the activity timeline.

**Trade-off:** CSV/ICS are still returned as `{ filename, content, mimeType }` JSON so the SPA can download a Blob without a second content-type path. Routing is a small in-repo table rather than a framework router — adding an endpoint means a route row plus a controller listener.

### `YYYY-MM-DD` strings in PostgreSQL `DATE` columns

Vacation bounds are civil dates, not timestamps. If `node-postgres` parses `DATE` as a JavaScript `Date` at UTC midnight, a US timezone turns `2026-12-08` into **7 December** locally. The app:

- Declares TypeORM columns as `date` and types them as `string`.
- Registers `types.setTypeParser(types.builtins.DATE, (value) => value)` so the driver keeps `'YYYY-MM-DD'`.
- Compares dates with string ordering (`endDate < startDate`, overlap inequalities), which is correct for that format.

**Trade-off:** you cannot use JS `Date` arithmetic on those fields without parsing; helpers in `utils/dates.ts` / `workingDays.ts` exist for that. Calendar “today” is the server/local civil date, not UTC.

### Inclusive overlap detection

Two ranges overlap if they share **any** day, including a single boundary day (ending on the 15th blocks a new trip starting on the 15th):

```text
existing.startDate <= newEndDate  AND  existing.endDate >= newStartDate
```

Same-day trips are valid (`endDate >= startDate`). Adjacent trips are allowed when the new start is **the day after** the existing end. `REJECTED` rows are omitted from the blocking query so people can resubmit.

**Trade-off:** this is a closed interval on both ends. Exclusive-end models (typical of iCal `DTEND`) would allow “ends Friday / starts Friday” which this product treats as a conflict. iCal export therefore uses **exclusive** `DTEND` (last vacation day + 1) so Google/Outlook all-day events still cover the inclusive range.

### Other deliberate choices

- **Working week = Sat/Sun off**, matching the feature spec bullet even though the heading said Fri–Sat.
- **Remaining leave** counts pending + approved working days so you cannot queue 40 pending days against a 20-day allowance.
- **Coverage is a warning, not a hard block**, so a validator can still approve a known overlap.
- **Frontend duplicates working-day math** for live form feedback; lists prefer API fields so UI and enforcement cannot drift for saved rows.

---

## 10. Known limitations & future improvements

| Limitation | Why it exists | Possible follow-up |
| --- | --- | --- |
| No public-holiday calendar | Working days are Mon–Fri only | Plug in a region-specific holiday list (or per-user locale) and subtract those days from `workingDays` / allowance |
| No email or webhook on submit/approve/reject | Out of scope; audit log is in-app only | Transactional email or Slack webhook on status change |
| JWT access token only (12h), no refresh rotation | Stateless JWT + local demo | Short-lived access + refresh tokens, or session revocation list |
| TypeORM `synchronize: true` | Fast local iteration | Explicit migrations for any shared/staging environment |
| CSV/ICS served as JSON wrappers | Keeps every API response JSON | Stream raw `text/csv` / `text/calendar` from `server.ts` |
| Coverage does not block approve | Product choice | Optional “hard block if count ≥ N” policy per team |
| No cancel/delete audit action | Spec listed CREATED/UPDATED/APPROVED/REJECTED only | `CANCELLED` log + soft-delete |
| Single team, no departments | Seed is one company | Org units and coverage scoped by team |
| Password reset / email verification absent | Self-register is immediate login | Verify email before issuing JWT |
| Tests share the dev database | Simplifies Vitest + TypeORM | Dedicated `vacation_management_test` database |

---

## 11. How I used AI (Cursor)

I treated Cursor as a constrained implementer, not as an unsupervised code generator. The loop was: **write a tight rule file → paste a phase prompt → review the diff → run tests / click through the UI → log the result**.

### Rules and milestone workflow

Persistent constraints live in [`.cursor/rules/project-conventions.mdc`](.cursor/rules/project-conventions.mdc) (always applied). They encode the hard prohibitions (**no Express, no Docker, no Command pattern**), CEF + TypeORM + JWT, the six vacation business rules, and the Vue/Pinia/shadcn stack. Cursor therefore sees “do not install Express” on every turn instead of only in the first chat message.

Work was split into milestones, each with a prompt saved under [`.cursor/rules/prompts_history/`](.cursor/rules/prompts_history/) (`Prompt1.txt` … `Prompt6.txt`):

| Phase | Prompt | Outcome |
| --- | --- | --- |
| 1 | Auth + entities + seed, **no vacation endpoints yet** | TypeORM, login/`me`, idempotent seed |
| 2 | `VacationService` + vacation routes + Vitest | Rules 1–6 enforced in the service layer |
| 3 | Vue SPA | Login, requester/validator/calendar, role guards |
| 4 | Five custom features | Working days, allowance, coverage, audit, CSV/ICS |
| 5 | Self-service `/signup` | Register endpoint, tests, public route |
| 6 | Native CEF (`node:http` + EventEmitter) | Drop `commoneventframework`; controllers + `eventBus` + `server.ts` |

[developer_log/](developer_log/) is the human-facing lab notebook: phase checklists (`phase1.MD` … `phase5/phase5.MD`), screenshots of the running UI, and sample CSV/ICS downloads. That folder is what I used to verify Cursor’s work against the assignment, not only what the model claimed it had done.

### Gemini for prompt design

I also used **Gemini** to format and tighten prompts before pasting them into Cursor: shorter bullets, explicit HTTP codes, “do not introduce Express,” acceptance checks (curl + browser). The saved files in `prompts_history/` are those refined prompts. Better prompts reduced the amount of cleanup after each phase.

### Example where I corrected the AI

Cursor’s default Node instinct is **Express** (`app.use(cors())`, `app.patch(...)`, middleware stacks). The rule file plus prompt wording blocked that, but two related mistakes still slipped through and had to be corrected in review:

1. **Express-shaped HTTP and incomplete CORS.** The first CEF package integration omitted **PATCH** from OPTIONS/`Allow-Methods`. The Vue app’s approve/reject/edit calls then failed with Axios `Network Error`. I did **not** add the `cors` package or Express. Phase 6 replaced that stack with native `node:http`, and `server.ts` now answers preflight with `OPTIONS,GET,POST,PUT,PATCH,DELETE` directly.

2. **UTC `Date` shifting `YYYY-MM-DD` by one day.** An early instinct is `new Date(row.startDate)` or letting `node-postgres` return DATE as a JS `Date` at UTC midnight. In a timezone behind UTC that becomes the **previous calendar day**, so a vacation on 8 December renders as the 7th and overlap checks lie. The correction is in `backend/src/config/dataSource.ts`:

```ts
types.setTypeParser(types.builtins.DATE, (value: string) => value);
```

Columns stay TypeORM `date` **strings**. Comparisons use civil `YYYY-MM-DD` ordering only. Working-day math builds local `Date(y, m - 1, d)` from those strings so weekday index does not go through UTC.

Those reviews are why the stack still matches the assignment constraints instead of a generic Express tutorial. Phase 6 went further and removed the third-party CEF package entirely.

---

## 12. Key architectural benefits & caveats

### Benefits

- **Zero HTTP-framework dependencies.** Request routing uses built-in `node:http` and `node:events`. There is no Express and no `commoneventframework` package, so the HTTP layer stays small and startup does not load a third-party server framework. (The app still uses libraries for Postgres, TypeORM, JWT, bcrypt, and dotenv — those are data/auth concerns, not the web framework.)
- **Decoupled side effects.** Multiple listeners can react to the same event without modifying the core controller. Today `auditController` writes the activity timeline when `vacation.created` / `updated` / `approved` / `rejected` fire. Email, webhooks, or a cache invalidation listener could subscribe the same way.
- **Controllers stay thin.** HTTP parsing and auth live in listeners; business rules stay in `VacationService` / `authService`.
- **Native CORS and PATCH.** `server.ts` owns preflight, so browser clients are not blocked by a framework default that forgot `PATCH`.

### Caveats

- **You own the framework.** Routing, body-size limits, JSON parse errors, and 404s are implemented in-repo. There is no plugin ecosystem for rate limiting, multipart uploads, or OpenAPI generation.
- **Listener order and errors.** `emitAsync` runs listeners concurrently with `Promise.all`. HTTP events currently have one controller listener that must call `reply`. If a listener throws outside the `listen()` wrapper, `server.ts` maps it to a JSON error. A missing `reply` becomes `500`.
- **Audit depends on registration.** `registerControllers()` must run at process start (and in Vitest setup). If the audit listener is not registered, create/approve still succeed but the timeline stays empty.
- **Not literally zero npm packages.** “Zero dependencies” applies to the **HTTP/event framework**. Persistence and password hashing still need `pg`, `typeorm`, `bcryptjs`, and `jsonwebtoken`.
- **In-process bus only.** `EventEmitter` does not cross processes or survive restarts. It is not a durable queue.

---

## License / assignment

Built as a course vacation-management assignment. Demo credentials above are for local evaluation only; change `JWT_SECRET` and seed passwords before exposing the app beyond localhost.
