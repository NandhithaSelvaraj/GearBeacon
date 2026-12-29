# GearBeacon — Master Test Case Document

**Document ID:** `GB-QA-TC-001`
**Version:** `1.0 (Baseline)`
**Date:** 2026-12-23
**Status Legend:** `NOT EXECUTED` (awaiting build) | `BLOCKED` (dependency missing) | `PASS` | `FAIL` | `SKIPPED`

> Every test case below is currently **`NOT EXECUTED`** because no runnable Frontend, Backend, MongoDB schema, or AI/ML service exists on `Testing` / `main` as of 2026-12-23. Update status **only** with attached evidence (commit SHA, API response, screenshot, or DB query output).

---

## Summary Count

| Section | Prefix | Count | Status |
| --- | --- | --- | --- |
| 1. Customer Module | `TC-CUS-*` | 30 | NOT EXECUTED |
| 2. Workshop Matching & Booking | `TC-MAT-*` | 20 | NOT EXECUTED |
| 3. Workshop Admin Module | `TC-WAD-*` | 20 | NOT EXECUTED |
| 4. Overall Admin Module | `TC-OAD-*` | 18 | NOT EXECUTED |
| 5. API Contract & Validation | `TC-API-*` | 12 | NOT EXECUTED |
| 6. Integration / E2E Workflows | `TC-INT-*` | 10 | NOT EXECUTED |
| 7. UI & Shared Design System | `TC-UI-*` | 10 | NOT EXECUTED |
| 8. Security & Access Control | `TC-SEC-*` | 14 | NOT EXECUTED |
| 9. Performance & Compatibility | `TC-PER-*` | 8 | NOT EXECUTED |
| 10. Regression Core Pack | `TC-REG-*` | 8 | NOT EXECUTED |
| **Total** | | **150** | **0 Executed / 150 Not Executed** |

---

## 1. Customer Module (`TC-CUS-*`)

| ID | Feature | Test Scenario & Steps | Expected Result | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| `TC-CUS-001` | Registration | Register with valid name, email, phone, password | Account created in MongoDB with hashed password (never plaintext); customer role assigned; confirmation/OTP triggered | P0 | NOT EXECUTED |
| `TC-CUS-002` | Registration | Register with duplicate email or phone | Registration rejected with clear `409`/validation error; no duplicate record created | P0 | NOT EXECUTED |
| `TC-CUS-003` | Registration | Register with invalid email, weak password, empty required fields | Inline UI validation + backend `400` validation errors; account not created | P1 | NOT EXECUTED |
| `TC-CUS-004` | OTP Verification | Enter valid, unexpired OTP after registration/action | Account/action verified; OTP invalidated so reuse fails | P0 | NOT EXECUTED |
| `TC-CUS-005` | OTP Verification | Enter wrong OTP, expired OTP, and exceed max retry attempts | Verification rejected with clear error; rate limiting/lockout applies against brute force; resend generates new OTP & invalidates old | P0 | NOT EXECUTED |
| `TC-CUS-006` | Login | Login with valid registered credentials | Authenticated session/token issued; redirected to Customer dashboard | P0 | NOT EXECUTED |
| `TC-CUS-007` | Login | Login with wrong password, unknown email, or deactivated account | Login rejected with generic safe error (no user enumeration); no token issued | P0 | NOT EXECUTED |
| `TC-CUS-008` | Password Reset | Request password reset, verify OTP/token, set new password, login with new password | Old password fails; new password succeeds; reset token cannot be reused | P0 | NOT EXECUTED |
| `TC-CUS-009` | Password Reset | Submit expired or tampered reset token | Reset denied with `400`/`401` error; password unchanged | P1 | NOT EXECUTED |
| `TC-CUS-010` | Vehicle Management | Add multiple vehicles across categories (Two-wheeler, Car, Commercial, Other) | All vehicles saved under logged-in customer; displayed accurately with category, make/model, reg no. | P0 | NOT EXECUTED |
| `TC-CUS-011` | Vehicle Management | Edit vehicle details and delete a vehicle (verify behavior if active booking exists) | Edits persist across reload; deletion updates list; vehicle with active booking either prevented or safely handled with clear message | P1 | NOT EXECUTED |
| `TC-CUS-012` | Vehicle Management | Add vehicle with invalid/duplicate registration number or missing required fields | Validation rejects invalid data; no partial DB write | P1 | NOT EXECUTED |
| `TC-CUS-013` | Service Requests | Create service request selecting vehicle, service type, issue description, preferred date/time, location, pickup/doorstep option | Request persisted and routed to Workshop Matching module | P0 | NOT EXECUTED |
| `TC-CUS-014` | Service Requests | Submit service request without vehicle or with past preferred date | Rejected with clear validation error | P1 | NOT EXECUTED |
| `TC-CUS-015` | Workshop Selection | View recommended workshops, filter/sort by price, distance, rating/score, pickup/doorstep | Accurate list matching request filters; comparison view clearly displays price & included services | P0 | NOT EXECUTED |
| `TC-CUS-016` | Booking | Select workshop & available slot, confirm booking | Unique Booking ID generated; booking saved in DB; visible in Customer & Workshop Admin modules | P0 | NOT EXECUTED |
| `TC-CUS-017` | Booking | Attempt to cancel/reschedule an eligible booking | Status updated, slot/capacity released in backend, Workshop Admin notified | P1 | NOT EXECUTED |
| `TC-CUS-018` | Roadside Assistance | Submit roadside assistance request with vehicle, breakdown type, location/address | Request saved with urgency flag/status; confirmation & tracking ID shown; invalid empty location blocked | P1 | NOT EXECUTED |
| `TC-CUS-019` | Live Tracking | Open active booking tracking view while Workshop Admin updates progress stages | Stages (e.g., Confirmed → Received → In Service → Quality Check → Ready → Completed) sync accurately with timestamps | P0 | NOT EXECUTED |
| `TC-CUS-020` | Service History | View completed services across multiple vehicles and filter by vehicle/date | Accurate historical details (workshop, services, cost, completion date, booking ID); no pending bookings misclassified | P1 | NOT EXECUTED |
| `TC-CUS-021` | Insurance | Add, edit, view, and remove vehicle insurance policy details & expiry date | Policy details saved accurately; expiry warning shown when nearing/past expiration | P1 | NOT EXECUTED |
| `TC-CUS-022` | Warranty | Add, edit, and view warranty coverage linked to specific vehicle | Warranty dates, provider, and coverage terms displayed accurately; expired status flagged correctly | P1 | NOT EXECUTED |
| `TC-CUS-023` | Insurance Claims | Apply for insurance claim with incident description and supporting document | Claim linked to vehicle & policy; initial status recorded; invalid file type/oversized upload blocked | P1 | NOT EXECUTED |
| `TC-CUS-024` | Resale Requests | Submit vehicle resale evaluation request (vehicle details, mileage, condition, photos) | Request created, routed to Workshop Admin module, status visible to customer | P1 | NOT EXECUTED |
| `TC-CUS-025` | Resale Requests | View updated resale inspection status/valuation from Workshop Admin | Customer view mirrors exact status, inspection notes, and valuation update | P1 | NOT EXECUTED |
| `TC-CUS-026` | Notifications | Trigger booking, status update, resale update, and admin notifications | Customer receives relevant notifications only; mark-as-read persists after refresh | P1 | NOT EXECUTED |
| `TC-CUS-027` | Chatbot | Ask common service, booking, insurance, and roadside questions | Chatbot returns relevant, safe responses without exposing private data of other users | P2 | NOT EXECUTED |
| `TC-CUS-028` | Chatbot | Send empty message, very long string, or script/HTML payload to chatbot | Handled gracefully without crash, XSS execution, or unhandled `500` error | P1 | NOT EXECUTED |
| `TC-CUS-029` | Profile Management | Update profile fields (name, phone, address, avatar) and refresh | Changes persist in DB; sensitive fields (role, password hash) cannot be modified via profile form | P1 | NOT EXECUTED |
| `TC-CUS-030` | Logout | Log out and navigate back via browser Back button or protected URL | Session/token invalidated or cleared; protected routes redirect to Login | P0 | NOT EXECUTED |

---

## 2. Workshop Matching & Booking Module (`TC-MAT-*`)

| ID | Feature | Test Scenario & Steps | Expected Result | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| `TC-MAT-001` | Request Validation | Submit matching request missing vehicle category, service ID, or location | Rejected with structured `400` error listing invalid/missing fields | P0 | NOT EXECUTED |
| `TC-MAT-002` | Request Validation | Submit matching request with non-existent vehicle or inactive service category | Rejected gracefully (`404`/`400`); no server crash | P1 | NOT EXECUTED |
| `TC-MAT-003` | Vehicle Compatibility | Request service for Two-wheeler when Workshop A supports Cars only & Workshop B supports Two-wheelers | Workshop A excluded from eligible matches; Workshop B included | P0 | NOT EXECUTED |
| `TC-MAT-004` | Vehicle Compatibility | Request service for Commercial vehicle and Other vehicle category | Only workshops explicitly supporting those categories are matched | P0 | NOT EXECUTED |
| `TC-MAT-005` | Service Compatibility | Request specific service (e.g., AC repair / brake service) offered only by subset of workshops | Only workshops offering the requested service(s) appear in primary matches | P0 | NOT EXECUTED |
| `TC-MAT-006` | Workshop Status Filter | Ensure Pending/Rejected/Suspended workshops exist in DB alongside Approved workshops | Unapproved/rejected workshops never appear in customer matching results | P0 | NOT EXECUTED |
| `TC-MAT-007` | Location & Distance | Search with known coordinates/location & configurable search radius | Distances calculated accurately within tolerance; out-of-radius workshops excluded or flagged as alternatives | P1 | NOT EXECUTED |
| `TC-MAT-008` | Pickup / Doorstep | Filter request with `pickup` or `doorstep` preference enabled | Only workshops supporting the selected preference are ranked as full matches | P1 | NOT EXECUTED |
| `TC-MAT-009` | Matching Score Calculation | Compare 2+ workshops using documented configurable weights (e.g., distance, price, capacity, compatibility, rating) | Calculated score matches documented formula within floating-point tolerance (`±0.01`); results ordered descending | P0 | NOT EXECUTED |
| `TC-MAT-010` | Score Configurability | Change matching score weights via config/admin parameter (if exposed) and rerun match | Ranking adjusts consistently with new weights; no hardcoded override | P2 | NOT EXECUTED |
| `TC-MAT-011` | Price Comparison | Compare service packages & prices across 3 matched workshops | Prices, taxes/fees (if applicable), and included items match Workshop Admin's authoritative catalog | P0 | NOT EXECUTED |
| `TC-MAT-012` | Capacity Verification | Query workshop with remaining capacity `0` for requested vehicle category & slot | Workshop not shown as immediately bookable for that full slot | P0 | NOT EXECUTED |
| `TC-MAT-013` | Slot Availability | Request available slots for specific date across workshops | Only unbooked/below-capacity future slots returned; past slots excluded | P0 | NOT EXECUTED |
| `TC-MAT-014` | Pre-Confirm Recheck | Workshop fills slot (or reduces capacity) between Customer viewing list and clicking Confirm | Confirmation rechecks DB, rejects stale booking cleanly, prompts user with updated slots/alternatives | P0 | NOT EXECUTED |
| `TC-MAT-015` | Double-Booking Prevention | Fire 2–10 concurrent booking requests for a slot with remaining capacity = `1` | **Exactly 1** request succeeds (`201`/`200`); all others fail cleanly (`409` Conflict); DB capacity never goes negative | P0 | NOT EXECUTED |
| `TC-MAT-016` | Alternative Recommendations | Request unavailable workshop/slot or area with no exact match | System suggests alternative nearby workshops or next available slots with clear reason | P1 | NOT EXECUTED |
| `TC-MAT-017` | Booking ID Generation | Create 50+ bookings and inspect generated Booking IDs | Every Booking ID is unique, non-sequential/unpredictable or conforms to documented format; no collisions | P0 | NOT EXECUTED |
| `TC-MAT-018` | Booking Confirmation | Confirm valid booking and inspect MongoDB collections & Workshop Admin API | Booking record persisted atomically; capacity decremented by 1; Workshop Admin receives confirmed booking & notification | P0 | NOT EXECUTED |
| `TC-MAT-019` | Status Synchronization | Advance booking through every valid state transition and attempt invalid reverse jump | Valid transitions sync to Customer & Workshop Admin; invalid transitions rejected | P0 | NOT EXECUTED |
| `TC-MAT-020` | Failure Rollback | Simulate failure during notification/confirmation step | Booking does not leave orphaned capacity decrements or half-created records | P1 | NOT EXECUTED |

---

## 3. Workshop Admin Module (`TC-WAD-*`)

| ID | Feature | Test Scenario & Steps | Expected Result | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| `TC-WAD-001` | Workshop Registration | Register new workshop account with required details | Created in `Pending` state; cannot receive customer bookings until approved by Overall Admin | P0 | NOT EXECUTED |
| `TC-WAD-002` | Workshop Auth | Attempt login while `Pending`, `Rejected`, and after `Approved` | Pending/Rejected blocked (or restricted to status view per spec); Approved logs into Workshop Admin dashboard | P0 | NOT EXECUTED |
| `TC-WAD-003` | Workshop Auth | Login with invalid credentials | Rejected safely; no token/session issued | P0 | NOT EXECUTED |
| `TC-WAD-004` | Dashboard | View operational dashboard with active bookings, capacity summary, pending resale, metrics | Figures match actual DB counts; Chart.js graphs render cleanly without console errors | P1 | NOT EXECUTED |
| `TC-WAD-005` | Workshop Profile | Update address, hours, pickup/doorstep flags, supported vehicle categories | Saved changes reflect immediately in matching engine queries | P1 | NOT EXECUTED |
| `TC-WAD-006` | Capacity Updates | Update vehicle-wise capacity (e.g., Two-wheeler: 10, Car: 5, Commercial: 2) | Updated capacity persists; matching module respects new values | P0 | NOT EXECUTED |
| `TC-WAD-007` | Capacity Validation | Set negative capacity, non-numeric value, or capacity lower than already confirmed bookings | Negative/non-numeric rejected; reducing below booked count prevented or handled with explicit warning | P0 | NOT EXECUTED |
| `TC-WAD-008` | Capacity Usage History | Inspect capacity usage history across dates/categories | Historical snapshots accurately match bookings & capacity changes | P2 | NOT EXECUTED |
| `TC-WAD-009` | AI/ML Capacity Prediction | Open capacity prediction view with valid historical workshop data | Backend fetches prediction from Python AI/ML API; predicted values & chart display accurately with timestamp/label | P0 | NOT EXECUTED |
| `TC-WAD-010` | AI/ML Fallback Handling | Stop/disconnect Python AI/ML service or simulate timeout/malformed output | Workshop Admin dashboard remains usable; clear unavailable/fallback notice shown (no crash or fake silent numbers) | P1 | NOT EXECUTED |
| `TC-WAD-011` | Service Management | Add new service package (name, category, vehicle type, price, duration) | Service persisted and appears in Customer price comparison & matching | P0 | NOT EXECUTED |
| `TC-WAD-012` | Service Management | Edit price/availability and delete/deactivate service | Updates reflected accurately; negative price rejected; historical bookings retain original billed price snapshot | P1 | NOT EXECUTED |
| `TC-WAD-013` | Booking Management | View confirmed bookings for own workshop only (verify isolation from Workshop B) | Only own workshop's bookings visible; cannot fetch/edit another workshop's booking ID | P0 | NOT EXECUTED |
| `TC-WAD-014` | Service Progress Update | Update booking status step-by-step until `Completed` | Status & timestamp update in DB and synchronize to Customer live tracking & service history | P0 | NOT EXECUTED |
| `TC-WAD-015` | Mechanic Management | Add, edit, toggle availability, and remove mechanic records | Mechanic roster persists; validation enforces required fields (name, specialization, contact) | P1 | NOT EXECUTED |
| `TC-WAD-016` | Mechanic Assignment | Assign available mechanic to confirmed booking and reassign if unavailable | Assignment saved; mechanic workload updated; unavailable/other-workshop mechanic blocked | P1 | NOT EXECUTED |
| `TC-WAD-017` | Reports & Analytics | Generate workshop performance report for custom date range | Totals (completed bookings, revenue, utilization) match underlying DB records | P1 | NOT EXECUTED |
| `TC-WAD-018` | Notifications | Receive new booking, cancellation, resale request, and admin approval notifications | Notifications arrive accurately; mark-as-read updates state | P1 | NOT EXECUTED |
| `TC-WAD-019` | Resale Management | Open assigned resale inspection request, update inspection status & estimated valuation | Saved changes synchronize to Customer resale view & trigger notification | P0 | NOT EXECUTED |
| `TC-WAD-020` | Customer & Vehicle Details | View customer/vehicle details attached to own workshop's booking/resale | Only minimum necessary booking-related customer & vehicle details displayed; no password hashes or unrelated users | P0 | NOT EXECUTED |

---

## 4. Overall Admin Module (`TC-OAD-*`)

| ID | Feature | Test Scenario & Steps | Expected Result | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| `TC-OAD-001` | Admin Auth | Login with valid Overall Admin credentials | Access granted to Overall Admin dashboard; admin token scoped properly | P0 | NOT EXECUTED |
| `TC-OAD-002` | Admin Auth | Attempt login/access with Customer or Workshop Admin credentials | Access denied (`403` Forbidden); redirected safely on UI | P0 | NOT EXECUTED |
| `TC-OAD-003` | User Management | Search, filter, view, activate/deactivate customer accounts | List matches DB; deactivated customer cannot log in; no admin self-lockout bug | P1 | NOT EXECUTED |
| `TC-OAD-004` | Workshop Management | View all workshops filtered by status (`Pending`, `Approved`, `Rejected`) | Accurate counts and details across all registered workshops | P0 | NOT EXECUTED |
| `TC-OAD-005` | Workshop Approval | Approve a `Pending` workshop registration | Status updates to `Approved`, account activated, workshop can log in & appears in matching engine | P0 | NOT EXECUTED |
| `TC-OAD-006` | Workshop Rejection | Reject a `Pending` workshop with rejection reason | Status updates to `Rejected`, reason persisted & notified, workshop blocked from active matching/login | P0 | NOT EXECUTED |
| `TC-OAD-007` | Vehicle Management | View, add/update supported vehicle categories & inspect registered vehicle records | Platform vehicle catalog updates consistently across Customer & Workshop modules | P1 | NOT EXECUTED |
| `TC-OAD-008` | Service Category Mgmt | Create, edit, enable/disable platform service categories | Active categories available to workshops/customers; disabled category hidden from new requests without breaking history | P1 | NOT EXECUTED |
| `TC-OAD-009` | Service Category Mgmt | Attempt duplicate category name or empty fields | Rejected with clear validation error | P2 | NOT EXECUTED |
| `TC-OAD-010` | Booking Management | Monitor all platform bookings filtered by status, workshop, vehicle category, date | Counts and rows match MongoDB aggregation accurately | P0 | NOT EXECUTED |
| `TC-OAD-011` | Feedback Management | View customer feedback & complaints, update resolution status/notes | Updates persist; status reflected accurately in admin queue | P1 | NOT EXECUTED |
| `TC-OAD-012` | Reports | Generate platform-wide reports (users, workshops, bookings, vehicle categories, revenue if tracked) | Charts & exported/tabular summaries reconcile with DB counts | P1 | NOT EXECUTED |
| `TC-OAD-013` | Notifications | Send broadcast/targeted notification (workshop or customer) | Intended recipient group receives notification; wrong roles do not | P1 | NOT EXECUTED |
| `TC-OAD-014` | Notifications | Receive operational notifications (new workshop registration, complaint, escalation) | Notifications appear in Admin inbox & persist read/unread status | P2 | NOT EXECUTED |
| `TC-OAD-015` | Profile Management | Update admin profile details & change password | Persists in DB; old password rejected after change | P1 | NOT EXECUTED |
| `TC-OAD-016` | Platform Monitoring | Check overall operational stats / health overview widgets | Real data clearly shown (no misleading hardcoded counters labeled live) | P1 | NOT EXECUTED |
| `TC-OAD-017` | Audit / Approval Trace | Inspect approved/rejected workshop record after decision | Decision timestamp and approving admin ID recorded (if schema supports) | P2 | NOT EXECUTED |
| `TC-OAD-018` | Pagination & Empty States | Filter list returning 0 records and large lists (50+ rows) | Clean empty state rendered; pagination/search returns accurate slices without duplicates | P2 | NOT EXECUTED |

---

## 5. API Contract & Validation (`TC-API-*`)

| ID | Verification Area | Test Scenario | Expected Result | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| `TC-API-001` | HTTP Methods | Call endpoints with wrong method (e.g., `GET` on `POST`-only route) | Returns `405` (or documented `404`), never mutates state | P1 | NOT EXECUTED |
| `TC-API-002` | Request/Response Schema | Compare every implemented endpoint payload against Backend API docs | All required keys, types, and status codes match documented contract | P0 | NOT EXECUTED |
| `TC-API-003` | Authentication | Call every protected endpoint without token, with malformed token, and expired token | Consistent `401 Unauthorized` JSON error | P0 | NOT EXECUTED |
| `TC-API-004` | Authorization (RBAC) | Call Workshop Admin and Overall Admin endpoints using Customer JWT (and vice versa) | Consistent `403 Forbidden` JSON error | P0 | NOT EXECUTED |
| `TC-API-005` | Input Validation | Send invalid MongoDB ObjectIds, missing fields, wrong data types, huge strings | Consistent `400 Bad Request` with clear validation message (no `500` crash or stack trace) | P0 | NOT EXECUTED |
| `TC-API-006` | Error Response Consistency | Trigger `400`, `401`, `403`, `404`, `409`, `500` responses | Standard JSON structure (`success`, `message`, `errors`/code); zero leaked stack traces/secrets | P1 | NOT EXECUTED |
| `TC-API-007` | DB Consistency (Create/Update) | Perform CRUD operations via API and verify directly in MongoDB | Document fields, references, timestamps, and numeric types match API responses | P0 | NOT EXECUTED |
| `TC-API-008` | DB Consistency (Delete/Cascade) | Delete parent entity (vehicle/service/workshop) and check related records | No broken orphan references causing API `500` crashes | P1 | NOT EXECUTED |
| `TC-API-009` | CORS Configuration | Send requests from approved frontend origin vs unauthorized origin | Only allowed origin(s) permitted per config; no insecure wildcard with credentials | P1 | NOT EXECUTED |
| `TC-API-010` | JSON Malformed Body | Send broken JSON body with `Content-Type: application/json` | Clean `400 Bad Request` JSON response | P2 | NOT EXECUTED |
| `TC-API-011` | Pagination/Query Bounds | Send `page=-1`, `limit=999999`, `sort=invalid` | Bounds clamped or rejected safely (`400`); no DoS query dump | P2 | NOT EXECUTED |
| `TC-API-012` | AI/ML Relay Contract | Verify Backend → Python AI/ML request/response contract & timeout handling | Valid prediction relayed cleanly; timeout/error returns structured fallback error | P0 | NOT EXECUTED |

---

## 6. Integration & End-to-End Workflows (`TC-INT-*`)

| ID | Workflow | Steps | Expected Result | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| `TC-INT-001` | WF1: Request → Match → Book → Notify (Happy Path) | Customer creates request → Matching ranks eligible workshops → Customer compares & books available slot → Check DB & Workshop Admin UI | Unique booking ID generated, capacity decremented, booking & notification appear in Workshop Admin | P0 | NOT EXECUTED |
| `TC-INT-002` | WF1: Edge / Full Capacity | Repeat WF1 when top workshop fills up just before confirmation | Stale confirm rejected; alternative workshops/slots offered; Customer successfully books alternative | P0 | NOT EXECUTED |
| `TC-INT-003` | WF2: Workshop Status → Customer Sync | Workshop Admin updates confirmed booking (`Accepted` → `In Progress` → `Ready` → `Completed`) | Backend persists each change; Customer live tracking & final service history reflect exact states/timestamps | P0 | NOT EXECUTED |
| `TC-INT-004` | WF2: Booking Cancellation Sync | Customer (or Workshop Admin) cancels booking | Capacity restored by +1; opposite module & Overall Admin dashboard reflect cancellation | P1 | NOT EXECUTED |
| `TC-INT-005` | WF3: Admin Approval → Activation | New workshop registers → verify blocked from matching/login → Overall Admin approves → workshop logs in & matches customer request | Full lifecycle transitions smoothly from blocked (`Pending`) to active (`Approved`) | P0 | NOT EXECUTED |
| `TC-INT-006` | WF3: Admin Rejection | New workshop registers → Overall Admin rejects with reason | Workshop notified with reason; cannot receive bookings or operate as approved workshop | P0 | NOT EXECUTED |
| `TC-INT-007` | WF4: Resale Request → Workshop → Sync | Customer submits resale request → Workshop Admin receives, inspects, sets valuation/status → Customer views update | Status, notes, and valuation match identically across Customer, Backend/DB, and Workshop Admin | P0 | NOT EXECUTED |
| `TC-INT-008` | WF4: Unauthorized Resale Access | Workshop B attempts to view/update resale assigned to Workshop A | Rejected (`403`); Customer A's resale request unaltered | P0 | NOT EXECUTED |
| `TC-INT-009` | WF5: AI/ML Prediction → Backend → UI | Seed historical usage → trigger prediction via Workshop Admin UI → verify Python API call → inspect rendered Chart.js/cards | Displayed numbers/charts match Python API response via Backend without distortion | P0 | NOT EXECUTED |
| `TC-INT-010` | WF5: AI/ML Outage Resilience | Disable Python AI/ML service → open Workshop Admin prediction screen | Graceful error/fallback message rendered; core booking/capacity features unaffected | P1 | NOT EXECUTED |

---

## 7. UI & Shared Design System (`TC-UI-*`)

| ID | Area | Test Scenario | Expected Result | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| `TC-UI-001` | Color Tokens | Inspect CSS `:root` variables across all 4 modules | Centralized CSS variables exist for Royal Purple, Champagne Gold, White, Light Off-white, Dark Charcoal; no clashing rogue palettes | P1 | NOT EXECUTED |
| `TC-UI-002` | Typography & Icons | Check headings, body text, buttons, and Lucide React icons | Consistent typography scale and crisp icons across Customer, Workshop Admin, and Overall Admin views | P2 | NOT EXECUTED |
| `TC-UI-003` | Reusable Components | Inspect modals, forms, badges, tables, cards, navbars | Reusable components behave uniformly across modules (no broken duplicated styles) | P2 | NOT EXECUTED |
| `TC-UI-004` | Charts (Chart.js) | Render dashboard & prediction charts with 0 data, 1 datum, and 30+ data points | Charts resize smoothly, tooltips readable, no clipping or console warnings | P1 | NOT EXECUTED |
| `TC-UI-005` | Form Feedback & Loading | Submit forms with slow network (throttled 3G) | Loading indicator shown, submit button disabled against double-click, clear success/error toast/banner | P1 | NOT EXECUTED |
| `TC-UI-006` | Empty & Error States | Load lists with zero items or simulated API `500` | Friendly empty state / retry message shown (no blank white screen) | P1 | NOT EXECUTED |
| `TC-UI-007` | Console Cleanliness | Browse every page across all 4 modules with DevTools open | Zero uncaught JS exceptions, React key warnings, or broken asset `404`s | P1 | NOT EXECUTED |
| `TC-UI-008` | Responsive — Mobile | Test key flows at `390×844` | No horizontal overflow, readable tables/cards, usable menus/forms/booking buttons | P0 | NOT EXECUTED |
| `TC-UI-009` | Responsive — Tablet | Test key flows at `768×1024` | Grid reflows cleanly; sidebar/navigation collapses cleanly | P1 | NOT EXECUTED |
| `TC-UI-010` | Accessibility Basics | Keyboard tab navigation, form `<label>` associations, color contrast on Royal Purple/Gold | Interactive controls reachable via keyboard; readable contrast on buttons and badges | P2 | NOT EXECUTED |

---

## 8. Security & Access Control (`TC-SEC-*`)

| ID | Category | Test Scenario | Expected Result | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| `TC-SEC-001` | Unauthorized Access | Access Customer, Workshop Admin, and Overall Admin protected routes/APIs while logged out | Redirected to Login on UI; API returns `401` | P0 | NOT EXECUTED |
| `TC-SEC-002` | RBAC Escalation | Customer calls Workshop Admin / Overall Admin APIs; Workshop Admin calls Overall Admin APIs | All return `403 Forbidden`; no partial data returned | P0 | NOT EXECUTED |
| `TC-SEC-003` | Mass Assignment | Send `role: "admin"` or `isApproved: true` inside registration/profile update body | Server ignores/rejects privileged fields; role remains `customer`, workshop remains `Pending` | P0 | NOT EXECUTED |
| `TC-SEC-004` | IDOR / Customer Privacy | Customer A tries fetching/editing/deleting Customer B's vehicle, booking, insurance, claim, or resale via URL/ID swap | Rejected (`403`/`404`); zero PII leakage | P0 | NOT EXECUTED |
| `TC-SEC-005` | Workshop Tenant Isolation | Workshop A tries viewing/updating Workshop B's bookings, mechanics, services, or resale requests | Rejected (`403`/`404`) | P0 | NOT EXECUTED |
| `TC-SEC-006` | NoSQL Injection | Pass `{"$ne": null}` / `{"$gt": ""}` in login email, search, and query params | Safely sanitized/rejected; login cannot be bypassed | P0 | NOT EXECUTED |
| `TC-SEC-007` | XSS Protection | Insert `<script>alert(1)</script>` or `<img onerror=alert(1)>` in profile, vehicle notes, service desc, feedback, chatbot | Stored safely/escaped; never executes in Customer, Workshop, or Admin dashboards | P0 | NOT EXECUTED |
| `TC-SEC-008` | Auth Failures & Brute Force | Rapidly submit wrong passwords / wrong OTPs | Rate limiting or temporary lockout triggers; generic errors prevent account enumeration | P1 | NOT EXECUTED |
| `TC-SEC-009` | Token Integrity | Modify JWT payload/signature or use expired JWT | Rejected (`401`); no auth bypass | P0 | NOT EXECUTED |
| `TC-SEC-010` | File Upload — Type | Upload `.exe`, `.html`, `.js`, `.svg` (if disallowed), or disguised extension renamed to `.jpg` | Rejected via MIME/magic-byte check; never served as executable HTML/JS | P0 | NOT EXECUTED |
| `TC-SEC-011` | File Upload — Size & Path | Upload oversized file (above limit) and filename with `../../etc/passwd` | Rejected cleanly; filenames sanitized/randomized | P1 | NOT EXECUTED |
| `TC-SEC-012` | Sensitive Data Exposure | Inspect API responses, network tab, localStorage, and console logs | No password hashes, OTP codes, JWT secrets, MongoDB URIs, or stack traces exposed | P0 | NOT EXECUTED |
| `TC-SEC-013` | Repository Secrets Check | Scan codebase & git commits for hardcoded API keys, DB credentials, JWT secrets | All secrets loaded via `.env` (and `.env` ignored by `.gitignore`) | P0 | NOT EXECUTED |
| `TC-SEC-014` | Security Headers & Cookies | Inspect HTTP response headers / cookie flags (if cookie auth used) | Safe defaults (`HttpOnly`/`SameSite` if cookies; `X-Content-Type-Options: nosniff`; disabled `X-Powered-By`) | P2 | NOT EXECUTED |

---

## 9. Performance & Compatibility (`TC-PER-*`)

| ID | Category | Test Scenario | Expected Result | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| `TC-PER-001` | Page Load | Cold & warm load of Landing, Customer Dashboard, Workshop Dashboard, Admin Dashboard | Acceptable load times (target: LCP < 2.5s–4s on local/staging baseline); record exact metrics | P1 | NOT EXECUTED |
| `TC-PER-002` | API Response Time | Measure p50/p95 latency for Auth, Matching, Booking, Dashboard, and AI/ML Prediction APIs | Core CRUD/matching APIs fast and stable (target: p95 < 500ms; AI/ML prediction documented separately) | P1 | NOT EXECUTED |
| `TC-PER-003` | Concurrent Bookings | Send 10–25 concurrent booking requests against limited slot capacity (e.g., capacity = `1` and `3`) | Exactly `1` (or `3`) succeed; remaining receive `409`; zero negative capacity or `500` deadlocks | P0 | NOT EXECUTED |
| `TC-PER-004` | Concurrent Reads / Matching | Send 20 concurrent workshop matching queries | All return `200` accurately without timeout or degraded error rate | P1 | NOT EXECUTED |
| `TC-PER-005` | Database Query / Indexing | Inspect MongoDB indexes & query plans on bookings, workshops, users, vehicles | Indexes present on high-lookup fields (email, bookingId, workshopId, customerId, status, location) | P1 | NOT EXECUTED |
| `TC-PER-006` | Browser Compatibility — Chrome & Edge | Run core smoke flows on latest Chrome and Edge | Full functionality & consistent visuals | P1 | NOT EXECUTED |
| `TC-PER-007` | Browser Compatibility — Firefox | Run core smoke flows on latest Firefox | Full functionality & consistent visuals (date pickers, CSS vars, flex/grid, Chart.js) | P1 | NOT EXECUTED |
| `TC-PER-008` | Mobile & Tablet Usability | Test booking, tracking, workshop approval & dashboard tables on mobile/tablet | No broken modals, clipped buttons, or unusable scroll traps | P0 | NOT EXECUTED |

---

## 10. Regression Core Pack (`TC-REG-*`)

Executed on every integration merge and before release sign-off:

| ID | Linked Cases | Regression Flow | Expected Result | Status |
| --- | --- | --- | --- | --- |
| `TC-REG-001` | `TC-CUS-001/006/030` | Customer register → login → logout | Works without errors | NOT EXECUTED |
| `TC-REG-002` | `TC-CUS-010/013` | Add vehicle → create service request | Saved & routed cleanly | NOT EXECUTED |
| `TC-REG-003` | `TC-INT-001`, `TC-MAT-015` | Match → compare → book → verify no double booking | Unique ID, exact capacity decrement | NOT EXECUTED |
| `TC-REG-004` | `TC-INT-003` | Workshop Admin updates progress → Customer sees live update | Status synced end-to-end | NOT EXECUTED |
| `TC-REG-005` | `TC-INT-005` | Overall Admin approves workshop → workshop activates | Workshop logs in & receives matches | NOT EXECUTED |
| `TC-REG-006` | `TC-INT-007` | Customer resale request → Workshop Admin valuation → Customer sync | Fully synced | NOT EXECUTED |
| `TC-REG-007` | `TC-INT-009/010` | AI/ML prediction renders & degrades gracefully when offline | No crash or fake data | NOT EXECUTED |
| `TC-REG-008` | `TC-SEC-001/002/004` | Unauth + RBAC + IDOR quick checks | All blocked (`401`/`403`) | NOT EXECUTED |
