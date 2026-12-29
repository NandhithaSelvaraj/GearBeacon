# GearBeacon — Software Test Plan

**Project:** GearBeacon — Multi-Vehicle Service Management Platform
**Document ID:** `GB-QA-TP-001`
**Version:** `1.0 (Baseline)`
**Prepared By:** QA Lead / Senior Software Test Engineer
**Date:** 2026-12-23
**Branch:** `Testing`
**Status:** Baseline Active — Awaiting Module Builds

---

## 1. Purpose & Objectives

This Software Test Plan defines the strategy, scope, resources, schedule, environments, entry/exit criteria, and risk controls required to verify **GearBeacon** as one integrated platform rather than four disconnected modules.

The QA objectives are to:
1. Validate functional completeness across all four modules: Customer, Workshop Matching & Booking, Workshop Admin, and Overall Admin.
2. Verify reliable backend REST APIs, MongoDB data consistency, and Python AI/ML service integration.
3. Enforce authentication, authorization (RBAC), input validation, data privacy, and protection against common web/API vulnerabilities.
4. Prevent booking integrity issues such as double booking, overbooking, stale slot confirmation, and status desynchronization.
5. Ensure consistent UI/UX aligned with the shared GearBeacon design system (Royal Purple, Champagne Gold, White, Light Off-white, Dark Charcoal) and responsive behavior across devices.
6. Provide strictly evidence-based test results and an objective release readiness assessment.

---

## 2. Scope

### 2.1 In-Scope Modules & Supported Vehicle Categories
Vehicle categories: **Two-wheelers**, **Cars**, **Commercial vehicles**, and **Other supported categories**.

| Module | Key Features Under Test |
| --- | --- |
| **Module 1: Customer** | Registration, login, OTP verification, password reset, profile management, multi-vehicle management, service requests, workshop discovery & selection, price/service comparison, booking, roadside assistance, live tracking, service history, insurance, warranty, insurance claims, resale evaluation requests, notifications, customer support chatbot |
| **Module 2: Workshop Matching & Booking** | Request validation, nearby workshop discovery (location/distance), vehicle compatibility, service compatibility, pickup/doorstep preferences, configurable matching score calculation, price comparison, capacity verification, slot availability, pre-confirmation availability recheck, double-booking/overbooking prevention, unique booking ID generation, alternative workshop recommendations, booking confirmation, status synchronization |
| **Module 3: Workshop Admin** | Workshop registration & auth, profile management, operational dashboard, capacity updates (vehicle-wise), capacity usage history, AI/ML capacity prediction integration, service management (CRUD), booking management, service progress updates, mechanic management & assignment, performance monitoring, reports & analytics, notifications, resale inspection request processing & sync, customer/vehicle detail viewing |
| **Module 4: Overall Admin** | Admin authentication, admin profile management, customer/user management, workshop management, workshop approval/rejection, vehicle information management, service category management, booking monitoring, feedback & complaint management, platform-wide reports, notifications, platform operations monitoring |

### 2.2 Testing Types in Scope
- **Unit Testing** (review/verify coverage delivered by Frontend, Backend, AI/ML teams; add QA checks where agreed)
- **Functional Testing** (positive, negative, boundary, state transitions)
- **Integration Testing** (Customer ↔ Matching/Booking ↔ Workshop Admin ↔ Overall Admin ↔ Backend/MongoDB ↔ AI/ML)
- **API Testing** (HTTP methods, schemas, auth/authz, validation, error codes, DB consistency)
- **UI & Design System Testing** (CSS variables, theme palette, typography, Lucide icons, Chart.js rendering, responsive layout)
- **End-to-End (E2E) Testing** (complete user journeys across roles)
- **Security Testing** (authN/authZ, RBAC, IDOR/privacy, injection/invalid inputs, upload validation, secret/PII exposure)
- **Performance & Compatibility Testing** (page load, API latency, concurrent bookings, DB indexes, desktop/tablet/mobile browsers)
- **Regression Testing** (smoke and core regression packs after every fix or module merge)

### 2.3 Out of Scope (Unless Explicitly Added Later)
- Third-party production payment gateway settlement (sandbox/mock behavior only if implemented).
- Live SMS/email/push carrier delivery SLAs (verify provider integration & test/sandbox logs if implemented).
- Production infrastructure penetration testing beyond application-level security verification.

---

## 3. Roles & Collaboration Matrix

| Role | Git Branch | Primary Responsibility | QA Interface |
| --- | --- | --- | --- |
| **Frontend Developer** | `frontend` | React.js UI, Bootstrap/Tailwind, React Router, Chart.js, Lucide React, CSS variables | Delivers UI builds, route map, mock/real API toggle documentation |
| **Backend Developer** | `Backend` | Node.js, Express.js REST APIs, MongoDB schemas, auth/RBAC, matching/booking engine | Delivers OpenAPI/REST contract docs, seed scripts, error specs |
| **AI/ML Developer** | `AI/ML` | Python ML models (capacity prediction, chatbot/evaluation if ML-backed) & API wrapper | Delivers endpoint specs, sample payloads, model metrics, fallback rules |
| **QA Engineer / Lead** | `Testing` | Test plans, test cases, execution, API/integration/security/E2E testing, bug tracking, release assessment | Does **not** edit dev branches directly; files bugs with reproducible evidence |

---

## 4. Test Environments & Tools

> Tooling will be activated as each stack lands. Do not add unrequested dependencies into other members' packages without coordination.

| Layer | Target Environment / Stack | Planned Verification Tools |
| --- | --- | --- |
| **Frontend** | React.js + JS + HTML5/CSS3 + Bootstrap 5 / Tailwind + Chart.js + Lucide React | Browser DevTools, Responsive viewport matrix, Playwright/Cypress (once UI lands) |
| **Backend / API** | Node.js + Express.js REST APIs | Postman / Newman or curl/REST client + Jest/Supertest (coordinated with Backend) |
| **Database** | MongoDB (dedicated QA/test database — never production data) | MongoDB Compass / `mongosh` consistency queries |
| **AI/ML Service** | Python ML API service | API contract checks, pytest verification, payload boundary & fallback checks |
| **Performance / Concurrency** | Local/staging test server | Parallel request scripts (e.g., `autocannon` / `k6` / Python `asyncio` / Node `Promise.all`) |
| **Browser Matrix** | Chrome (latest), Edge (latest), Firefox (latest) | Desktop (`1440×900`, `1280×720`), Tablet (`768×1024`), Mobile (`390×844`) |

---

## 5. Incremental Testing Strategy & Milestones

Testing proceeds incrementally as modules become runnable:

| Phase | Trigger | Scope | Deliverable |
| --- | --- | --- | --- |
| **Phase 0: Baseline** | Repo initialized *(Current)* | Inspect repo, author QA plan, test cases, report templates | `qa/01`–`qa/08` initialized on `Testing` |
| **Phase 1: Backend & DB Contracts** | `Backend` branch runnable + API docs | Auth/RBAC, CRUD, validation, matching/booking logic, DB consistency, concurrency | Updated `03-api-testing-report.md`, `06-test-execution-report.md`, bugs |
| **Phase 2: AI/ML Integration** | `AI/ML` service runnable + contract | Capacity prediction API, input bounds, latency, fallback handling, backend relay | AI/ML API + Workflow 5 results in `04-integration-testing-report.md` |
| **Phase 3: Frontend UI & Module Testing** | `frontend` branch runnable | Modules 1–4 UI, design system CSS vars, validation, responsiveness, cross-browser | UI & functional results, accessibility/layout bugs |
| **Phase 4: System Integration & E2E** | All branches integrated on staging/`main` | All 5 required integration workflows, security checks, concurrent booking tests | Completed `04-integration-testing-report.md` & security findings |
| **Phase 5: Regression & Release Gate** | Bug fixes verified & retested | Smoke + Regression suite, final defect triage, Go/No-Go sign-off | Completed `07-regression-testing-report.md` & `08-final-qa-report.md` |

---

## 6. Test Data Strategy

Maintain isolated, repeatable seed data in the QA MongoDB instance:
- **Users:** At least 2 Customers (`customer_a`, `customer_b` for privacy/IDOR checks), 2 Workshop Admins (`workshop_approved`, `workshop_pending`), 1 Rejected Workshop, 1 Overall Admin.
- **Vehicles:** 2 Two-wheelers, 2 Cars (petrol/EV), 1 Commercial vehicle, 1 Other-category vehicle.
- **Workshops:** At least 3 workshops varying by vehicle compatibility, offered services, distance/location, pickup/doorstep flag, pricing, and remaining capacity (normal, near-full, full = `0`).
- **Services & Slots:** Overlapping and non-overlapping slots, peak/off-peak capacity history for AI/ML prediction testing.
- **Resale & Insurance:** Valid/expired policies, warranty records, valid/invalid file types for claim/document uploads.

---

## 7. Entry & Exit Criteria

### 7.1 Entry Criteria (Per Module / Drop)
- Build installs and starts cleanly using documented setup steps.
- Required environment variables and QA seed data are available.
- API contracts and mock-vs-real status are documented.
- Smoke health check succeeds (frontend renders without fatal console crash; backend health endpoint responds; DB connects).

### 7.2 Exit Criteria (Release Readiness Gate)
- **100%** of planned Critical/High (`P0`/`P1`) test cases executed.
- **0** open `Critical` (Sev-1) or `High` (Sev-2) defects without formal team waiver.
- **>= 95%** pass rate on functional & integration test cases; **100%** pass on all 5 core cross-module workflows and double-booking prevention test.
- All security test cases for auth, RBAC, IDOR/privacy, and secret exposure pass.
- No mock data disguised as real backend data in release build.
- Final QA Report signed off with evidence links (command logs, screenshots, API responses, commit SHA).

---

## 8. Defect Severity & Priority Definitions

| Severity | Meaning | Example |
| --- | --- | --- |
| **Critical (S1)** | System unusable, data loss/corruption, security breach, double booking allowed | Two customers confirm the last workshop slot; customer accesses another user's bookings/admin routes |
| **High (S2)** | Major feature broken with no reasonable workaround | Booking confirmation fails to notify Workshop Admin; workshop approval does not activate account |
| **Medium (S3)** | Feature partially broken or workaround exists | Price filter sort wrong; capacity prediction chart tooltip overlaps; validation error message unclear |
| **Low (S4)** | Minor cosmetic/UX issue | Minor padding mismatch, typo, non-blocking icon misalignment |

Priority (`P0` Immediate, `P1` High, `P2` Normal, `P3` Low) is triaged with the module owner.

---

## 9. Risk Assessment & Mitigation

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Undocumented / changing API contracts | High | High | Freeze API contract markdown before Phase 1 testing; log mismatches as bugs immediately |
| Mock data mistaken for live MongoDB data | Medium | High | Require explicit mock-vs-real checklist per build; verify DB writes directly in MongoDB |
| Race condition causes double booking | Medium | Critical | Mandatory concurrency test (`N` parallel requests against capacity `1`) verifying atomic DB locking/transaction |
| Disconnected modules (4 standalone apps) | Medium | High | Execute all 5 cross-module integration workflows end-to-end on shared environment |
| AI/ML service unavailable breaks Workshop Admin | Medium | Medium | Test graceful fallback/error UI when Python service is offline or times out |
| OTP / Email / File upload security gaps | Medium | High | Dedicated negative security tests for OTP brute force/expiry, MIME/size checks, path traversal |
| Team members overwriting shared files | Low | High | Strict branch separation (`Testing` only for QA artifacts; coordinate before editing dev code) |

---

## 10. Deliverables

1. Software Test Plan (`qa/01-test-plan.md`)
2. Master Test Case Document (`qa/02-test-cases.md`)
3. API Testing Report (`qa/03-api-testing-report.md`)
4. Integration Testing Report (`qa/04-integration-testing-report.md`)
5. Bug Tracking Report (`qa/05-bug-tracking-report.md`)
6. Test Execution Report (`qa/06-test-execution-report.md`)
7. Regression Testing Report (`qa/07-regression-testing-report.md`)
8. Final QA Report (`qa/08-final-qa-report.md`)
