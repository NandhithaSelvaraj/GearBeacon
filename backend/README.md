# GearBeacon Backend

REST API backend for the **GearBeacon** multi-vehicle service management platform built with **Node.js**, **Express.js**, **MongoDB**, **Mongoose**, **Zod**, and **JWT Authentication**.

## Modules Implemented

1. **Authentication & Authorization** (`/api/v1/auth`) — Customer/Workshop registration, multi-role login, JWT access + refresh rotation with reuse detection, OTP verification, password reset/change, RBAC, brute-force account lockout.
2. **Customer Module** (`/api/v1/customer`) — Profile, vehicles, requests, bookings & tracking, cancellation, roadside assistance, service history, insurance, warranties, insurance claims, resale requests, feedback/complaints, payments, notifications, AI chatbot proxy.
3. **Workshop Matching & Booking Module** (`/api/v1/matching`) — Configurable weighted scoring engine, geospatial discovery, compatibility checks, comparison matrix, slot verification, alternative recommendations, atomic double-booking-safe booking confirmation.
4. **Workshop Admin Module** (`/api/v1/workshop-admin`) — Approval-gated operational dashboard, capacity & history management, AI capacity prediction hook, slots, services & packages, booking status sync, mechanics & assignments, resale inspections, analytics, notifications.
5. **Overall Admin Module** (`/api/v1/admin`) — Admin profile, customer management, workshop approvals, vehicle oversight, platform service catalog, bookings monitoring, feedback/complaint resolution, broadcast notifications, platform-wide analytics.

## Documentation

- [API Documentation](docs/API_DOCUMENTATION.md)
- [Frontend Integration Guide](docs/FRONTEND_INTEGRATION.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Database Schema Documentation](docs/DATABASE_SCHEMA.md)
- [AI/ML Service Integration Contracts](docs/AI_ML_INTEGRATION.md)
- [MongoDB Atlas Setup Guide](docs/MONGODB_ATLAS_SETUP.md) *(live cluster setup pending)*
- [Setup & Testing Guide](docs/SETUP_AND_TESTING.md)

## Status

- **Backend code, schemas, validation, auth, RBAC, docs, and mocked API tests:** Ready.
- **Live MongoDB Atlas integration:** Pending cluster configuration in local `backend/.env` (see [MONGODB_ATLAS_SETUP.md](docs/MONGODB_ATLAS_SETUP.md)).

## Quick Start

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MongoDB Atlas MONGODB_URI and strong JWT secrets
npm run seed
npm run dev
```

## Running Tests

```bash
npm test              # Unit + smoke + mocked-DB API route tests (no DB required)
npm run test:mocked   # Mocked-DB Express route tests for all 4 modules + Auth
npm run test:live     # Live MongoDB Atlas tests (auto-skipped until MONGODB_URI is set)
npm run test:all      # Runs all suites and shows skipped live tests explicitly
```
