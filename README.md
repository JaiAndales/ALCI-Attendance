# ALCI Connect

ALCI Connect is a school attendance management platform for Asian Learning Center Inc. The monorepo contains a Next.js App Router frontend and a TypeScript/Express REST API backed by PostgreSQL on Neon.

## Requirements

- Node.js 20.9 or later
- npm 10 or later
- A Neon PostgreSQL database

## Configure the backend

Keep a private root `.env` file on the machine running the backend. Do not commit it or paste its values into chat. The backend reads the root `.env` (and supports `backend/.env`).

Required values:

- `DATABASE_URL`: Neon connection string; use Neon’s pooled connection string and retain its SSL settings.
- `ADMIN_USERNAME` and `ADMIN_PASSWORD`: initial administrator credentials. The password must be at least 12 characters.
- `SESSION_SECRET` and `QR_TOKEN_SECRET`: separate, randomly generated secrets of at least 32 characters each.
- `FRONTEND_ORIGIN`: browser origin, usually `http://localhost:3000` in development.
- `PORT`: API port, usually `4000`.
- `CURRENT_SCHOOL_YEAR`: year label such as `2026-2027`.
- `SMS_PROVIDER`: defaults to `disabled`. Use `mock` only for non-production testing, or `twilio` after the school selects and activates Twilio.
- `SMS_ACCOUNT_SID`, `SMS_AUTH_TOKEN`, and `SMS_FROM_NUMBER`: required only for `SMS_PROVIDER=twilio`; keep these backend-only.

Guardian SMS consent defaults off. No real messages are sent unless the provider is set to `twilio`, valid private credentials and an approved sender are configured, and the student's guardian has opted in. The `mock` provider records simulated sends and never makes an external request.

The database initializer creates or updates the configured administrator password hash. Run it again after changing the configured administrator credentials if you want the database account to match the new values.

## Install and initialize

From the repository root:

```bash
npm install
npm run db:init
npm run dev
```

The initializer creates the schema and seeds the configured administrator, current school year, and grade levels. It is safe to run again. Development URLs:

- Frontend: <http://localhost:3000>
- API health check: <http://localhost:4000/api/health>

To run in separate terminals, use `npm run dev:backend` and `npm run dev:frontend`. PowerShell users can use `npm.cmd` if the npm PowerShell shim is blocked.

## Build and checks

```bash
npm run test:backend
npm run build
```

Production start (after building):

```bash
npm start
```

## Phase 2–4 features

- Database-backed administrator login, logout, and authenticated session checks.
- Student search, grade/section/status filters, profiles, create/edit, status updates, archiving, and concurrency-safe generated student IDs.
- Excel and CSV template/download, preview validation, duplicate detection, and transactional confirmation.
- Per-student opaque QR tokens. Only token hashes and random nonces are stored in PostgreSQL; an authenticated administrator can view, download, print, or regenerate a student QR code.
- Live QR camera scanning using `html5-qrcode`, active student and current school-year checks, and database-locked first/second scans for time-in/time-out.
- Attendance date handling in `Asia/Manila`, live attendance counts, daily and date-range filters, and student attendance history.
- Database-backed dashboard counts and recent registrations.
- Guardian relationship, Philippine mobile-number normalization, and per-guardian attendance SMS consent.
- Post-commit asynchronous TIME-IN/TIME-OUT SMS attempts, SMS history, safe failure recording, and administrator retry for provider failures that are safe to retry.
- Twilio REST adapter (disabled by default) and a non-sending mock provider for tests.
- PostgreSQL-backed schema for administrators, students, guardians, school years, grade levels, sections, attendance records, SMS history, ID counters, and sessions.

The QR scanner requests camera permission after you press **Start scanning**. Camera access requires HTTPS in production; `http://localhost` works for development. Camera selection and restart controls are available on the scanner page. Repeated callbacks are suppressed in the browser and simultaneous scan operations are serialized by locking the student row in PostgreSQL. A second scan within 30 seconds of the first is treated as a duplicate time-in callback. Tokens become invalid when a student QR is regenerated. The project has no configured time-based QR expiry policy yet.

The scanner performs physical camera access in the browser, so browser permission, webcam, and real active-student scan checks must be completed on a machine with a camera. Do not use an actual student's code for repeated time-in/time-out testing because that writes real attendance records. Teacher attendance monitoring and advanced analytics remain outside this phase.

## Phase 3 API routes

All attendance routes require the existing administrator session:

- `POST /api/attendance/scan` verifies an opaque QR token and records time-in or time-out.
- `GET /api/attendance/today` returns active students in the current school year with today's scan status.
- `GET /api/attendance/records` supports `date` or `from`/`to`, `search`, `gradeLevelId`, `sectionId`, and `status` filters.
- `GET /api/attendance/stats` returns active, timed-in, timed-out, incomplete, and not-yet-scanned counts.
- `GET /api/attendance/student/:id?from=YYYY-MM-DD&to=YYYY-MM-DD` returns one student's saved history.

## Phase 4 SMS routes and provider setup

All SMS history routes require the administrator session:

- `GET /api/sms-history` accepts `from`, `to`, `search`, `type=TIME_IN|TIME_OUT`, and `status=pending|sent|failed`.
- `POST /api/sms-history/:id/retry` queues an administrator-requested retry only for a failed attempt marked safe to retry.

To use Twilio, select `SMS_PROVIDER=twilio` and add `SMS_ACCOUNT_SID`, `SMS_AUTH_TOKEN`, and `SMS_FROM_NUMBER` to the private backend environment. Twilio needs an approved sender and account access to the recipient numbers. See the [Twilio Messages API](https://www.twilio.com/docs/messaging/api/message-resource) and [Twilio API authentication](https://www.twilio.com/docs/usage/requests-to-twilio). The current project does not configure a provider or send real SMS by default.

## Project layout

```text
frontend/  Next.js App Router application
backend/   Express REST API, database initialization, and services
```
