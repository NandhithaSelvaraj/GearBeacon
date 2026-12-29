# GearBeacon — API Testing Report

**Document ID:** `GB-QA-API-001`
**Version:** `1.0 (Baseline Template)`
**Date:** 2026-12-23
**Target Stack:** Node.js + Express.js REST APIs + MongoDB + Python AI/ML Service
**Current Status:** **BLOCKED — No Backend or AI/ML API Implementation Delivered Yet**

> Per project rules, QA **does not invent API endpoints**. Exact HTTP paths, request payloads, and response schemas must be populated from the Backend and AI/ML teams' documented API contracts before execution.

---

## 1. Execution Summary

| Metric | Value |
| --- | --- |
| Documented Endpoints Verified | 0 *(Contract pending Backend & AI/ML delivery)* |
| Total API Verification Areas | 25 |
| Passed | 0 |
| Failed | 0 |
| Blocked / Not Executed | 25 |
| Pass Rate | N/A |

---

## 2. API Verification Matrix (Contract Pending)

| Area ID | Module | Functional Capability | Method & Route | Auth / Role Required | Checks (Validation / Error / DB Consistency) | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `API-AUTH-01` | Shared Auth | Customer registration | `TBD (Backend Doc)` | Public | Duplicate email/phone (`409`), weak password (`400`), hashed password in DB | BLOCKED | Pending Backend |
| `API-AUTH-02` | Shared Auth | OTP verification & resend | `TBD (Backend Doc)` | Public / Scoped | Valid/expired/wrong OTP, single-use invalidation, retry throttling | BLOCKED | Pending Backend |
| `API-AUTH-03` | Shared Auth | Login (Customer / Workshop / Admin) | `TBD (Backend Doc)` | Public | Valid token, wrong password (`401`), pending workshop handling, no enumeration | BLOCKED | Pending Backend |
| `API-AUTH-04` | Shared Auth | Password reset flow | `TBD (Backend Doc)` | Public / Token | Expired/reused token rejected, old password fails after reset | BLOCKED | Pending Backend |
| `API-CUS-01` | Customer | Profile get/update | `TBD (Backend Doc)` | Customer | Mass assignment blocked (`role` immutable), PII hygiene | BLOCKED | Pending Backend |
| `API-CUS-02` | Customer | Vehicle CRUD (all 4 categories) | `TBD (Backend Doc)` | Customer | Owner isolation (IDOR), duplicate reg no., active-booking delete guard | BLOCKED | Pending Backend |
| `API-CUS-03` | Customer | Service request creation/list | `TBD (Backend Doc)` | Customer | Vehicle ownership, past date rejected, routed to matching engine | BLOCKED | Pending Backend |
| `API-CUS-04` | Customer | Roadside assistance request | `TBD (Backend Doc)` | Customer | Location validation, persisted status & ID | BLOCKED | Pending Backend |
| `API-CUS-05` | Customer | Service history & live tracking | `TBD (Backend Doc)` | Customer | Accurate booking state sync, owner-only read | BLOCKED | Pending Backend |
| `API-CUS-06` | Customer | Insurance & warranty CRUD | `TBD (Backend Doc)` | Customer | Date/expiry checks, vehicle linkage, owner isolation | BLOCKED | Pending Backend |
| `API-CUS-07` | Customer | Insurance claim submission (upload) | `TBD (Backend Doc)` | Customer | File MIME/size validation, path safety, policy linkage | BLOCKED | Pending Backend |
| `API-CUS-08` | Customer | Resale evaluation request & tracking | `TBD (Backend Doc)` | Customer | Syncs with Workshop Admin, owner-only visibility | BLOCKED | Pending Backend |
| `API-CUS-09` | Customer | Notifications & chatbot | `TBD (Backend Doc)` | Customer | Scoped notifications, XSS/empty input handling in chatbot | BLOCKED | Pending Backend |
| `API-MAT-01` | Matching | Workshop discovery & scoring | `TBD (Backend Doc)` | Customer | Vehicle/service compatibility, approved-only filter, radius, pickup/doorstep, score accuracy | BLOCKED | Pending Backend |
| `API-MAT-02` | Matching | Price comparison & slot availability | `TBD (Backend Doc)` | Customer | Authoritative prices, capacity > 0, past slots excluded | BLOCKED | Pending Backend |
| `API-MAT-03` | Booking | Booking confirmation (atomic) | `TBD (Backend Doc)` | Customer | Pre-confirm recheck, double-booking prevention (`409`), unique Booking ID, capacity decrement | BLOCKED | Pending Backend |
| `API-MAT-04` | Booking | Cancel / reschedule booking | `TBD (Backend Doc)` | Customer / Workshop | State transition rules, capacity release, notification triggered | BLOCKED | Pending Backend |
| `API-WAD-01` | Workshop Admin | Workshop register & profile update | `TBD (Backend Doc)` | Public / Workshop | Defaults to `Pending`; profile updates reflect in matching | BLOCKED | Pending Backend |
| `API-WAD-02` | Workshop Admin | Vehicle-wise capacity & history | `TBD (Backend Doc)` | Workshop Admin | Negative/under-booked guards, history audit | BLOCKED | Pending Backend |
| `API-WAD-03` | Workshop Admin | Service catalog CRUD | `TBD (Backend Doc)` | Workshop Admin | Price validation, tenant isolation, booking price snapshot | BLOCKED | Pending Backend |
| `API-WAD-04` | Workshop Admin | Bookings, progress & mechanics | `TBD (Backend Doc)` | Workshop Admin | Tenant isolation, valid transitions, mechanic assignment checks | BLOCKED | Pending Backend |
| `API-WAD-05` | Workshop Admin | Resale inspection & reports | `TBD (Backend Doc)` | Workshop Admin | Status/valuation sync to Customer, report DB reconciliation | BLOCKED | Pending Backend |
| `API-OAD-01` | Overall Admin | Users, vehicles, service categories | `TBD (Backend Doc)` | Overall Admin | Non-admin returns `403`, duplicate/disable behavior | BLOCKED | Pending Backend |
| `API-OAD-02` | Overall Admin | Workshop approval / rejection | `TBD (Backend Doc)` | Overall Admin | Status transition + account activation/block + notification | BLOCKED | Pending Backend |
| `API-ML-01` | AI/ML Relay | Capacity prediction (Python ↔ Node) | `TBD (AI/ML & Backend Doc)` | Workshop Admin | Payload bounds, prediction accuracy relay, timeout/offline fallback | BLOCKED | Pending AI/ML & Backend |

---

## 3. Cross-Cutting API Checks Checklist

- [ ] Standard JSON error envelope across `400`, `401`, `403`, `404`, `409`, `500`
- [ ] No stack traces, MongoDB connection strings, OTP values, or password hashes leaked
- [ ] Strict CORS origin allowlist
- [ ] Invalid MongoDB ObjectIds return `400`/`404` (not `500`)
- [ ] Pagination bounds enforced
- [ ] Concurrency test (`N` simultaneous requests for capacity `1`) executed and captured
- [ ] MongoDB collection snapshots match API responses verbatim
- [ ] Mock vs. real endpoints explicitly flagged

---

## 4. Next Action to Unblock

Backend and AI/ML team members must share:
1. Runnable branch/commit SHA + `.env.example` + seed script.
2. Documented REST API specification (OpenAPI/Swagger or Markdown contract).
3. Python AI/ML prediction service specification and offline fallback behavior.
