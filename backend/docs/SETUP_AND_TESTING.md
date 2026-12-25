# GearBeacon Backend Setup & Testing Guide

## Prerequisites

- **Node.js** >= 18.0.0 (tested on Node v24.13.0)
- **npm** >= 9.0.0
- **MongoDB Atlas Free (M0) Cluster** (or local MongoDB >= 6.0) — *configured and verified locally; see [MONGODB_ATLAS_SETUP.md](./MONGODB_ATLAS_SETUP.md) for teammate setup instructions*

> Note for Windows PowerShell: If script execution policy blocks `npm`, use `npm.cmd`.

## Installation

```bash
cd backend
npm install
```

## Environment Configuration

Copy the template and configure required values locally (never commit `.env`):

```bash
cp .env.example .env
```

Required environment variables for running the live server:
- `MONGODB_URI` — MongoDB Atlas connection string (replace placeholder tokens in `.env`)
- `JWT_ACCESS_SECRET` — strong random string (>= 32 chars in production)
- `JWT_REFRESH_SECRET` — distinct strong random string (>= 32 chars in production)

Optional environment variables:
- `MONGODB_DB_NAME` — database name override (default `gearbeacon`)
- `MONGODB_SERVER_SELECTION_TIMEOUT_MS` — connection timeout (default `10000`)
- `MONGODB_SOCKET_TIMEOUT_MS` — socket timeout (default `45000`)
- `AI_ML_BASE_URL` — Python AI/ML microservice URL (leave blank when running without AI/ML)
- `AI_ML_API_KEY` — shared key for AI/ML endpoints
- `OTP_RETURN_IN_RESPONSE` — `false` by default; can be set to `true` only in local dev

> Safeguard: `connectDatabase()` explicitly rejects placeholder `MONGODB_URI` values containing `<username>`, `<password>`, `<cluster-name>`, `<cluster-id>`, or `<database-name>`.

## Test Categories (Mocked vs Live MongoDB)

Tests are strictly separated so mocked test results are never confused with live database integration:

| Command | Folder | Requires MongoDB? | What It Tests |
| --- | --- | --- | --- |
| `npm run test:unit` | `tests/unit/` | No | Geo distance, ID generator, JWT/OTP hashing, matching weights/scoring, AI/ML no-mock guard, DB placeholder URI guard |
| `npm run test:smoke` | `tests/integration/` | No | Express health, root info, 401 auth guard, 400 Zod validation, 404 handler, malformed JSON |
| `npm run test:mocked` | `tests/mocked/` | No (in-memory Mongoose stubs in tests only) | All 4 modules + Auth through real Express routes, JWT auth, RBAC, approval gating, ownership checks, double-booking conflicts, capacity guards, `503` AI service guards |
| `npm run test:live` | `tests/live/` | **Yes** (`MONGODB_URI` required) | Real Atlas connectivity, `2dsphere` & unique compound indexes, real read/write/cleanup round-trip (**auto-skipped until Atlas is configured**) |
| `npm test` | `unit` + `integration` + `mocked` | No | Runs all non-live tests |
| `npm run test:all` | All 4 folders | Partial | Runs all tests; clearly reports live tests as `skipped` when Atlas is unconfigured |

## Seeding & Running (Once Atlas Is Configured)

```bash
npm run seed   # Idempotent dev seed (refuses to run in production)
npm run dev    # Start API with nodemon
npm start      # Start API in production mode
```
> **Important:** Run `npm run seed` only in a development database. It creates sample admin, workshop, customer, vehicle, service, capacity, slot, and mechanic records. Coordinate with the team before running it on a shared database. Never run it in production.
Health check: `GET http://localhost:5000/api/v1/health`
