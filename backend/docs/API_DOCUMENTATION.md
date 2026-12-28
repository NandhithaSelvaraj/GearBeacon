# GearBeacon Backend API Documentation

Base URL: `http://localhost:5000/api/v1`

## Standard Response Format

### Success Response
```json
{
  "success": true,
  "message": "Human-readable message",
  "data": {},
  "meta": {
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```
(`meta` is included on paginated or notification endpoints.)

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "field": "email", "message": "Invalid email", "code": "invalid_string" }]
  }
}
```

### Authentication Header
```http
Authorization: Bearer <accessToken>
```

---

## 0. Health Check

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Returns API status, MongoDB connectivity, and AI/ML service config status. |

**Response (200):**
```json
{
  "success": true,
  "service": "gearbeacon-backend",
  "status": "ok",
  "timestamp": "2026-12-21T09:00:00.000Z",
  "dependencies": {
    "mongodb": "connected",
    "aiMlService": "not_configured"
  }
}
```

---

## 1. Authentication & Authorization (`/auth`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register/customer` | Public | Register a new customer account & send email OTP. |
| POST | `/auth/register/workshop` | Public | Register a new workshop account (`approvalStatus: "pending"`). |
| POST | `/auth/login` | Public | Login for `customer`, `workshop`, or `admin`. Returns access + refresh JWTs. |
| POST | `/auth/refresh` | Public | Rotate refresh token and issue a fresh token pair (with reuse detection). |
| POST | `/auth/logout` | Any Authenticated | Increment `tokenVersion` and revoke active refresh token. |
| GET | `/auth/me` | Any Authenticated | Return authenticated user profile & role. |
| POST | `/auth/otp/request` | Public | Request 6-digit OTP (`email_verification`, `password_reset`, `login_otp`). |
| POST | `/auth/otp/verify` | Public | Verify email using 6-digit OTP. |
| POST | `/auth/otp/login` | Public | Log in using a valid `login_otp` 6-digit code. |
| POST | `/auth/password/reset` | Public | Reset password using valid `password_reset` OTP. |
| POST | `/auth/password/change` | Any Authenticated | Change password with current password check; revokes old sessions. |

### Key Request/Response Details

**`POST /auth/register/customer`**
- Body: `{ fullName, email, phone, password, preferredServiceMode?, address? }`
- Validation: `password` >= 8 chars, upper, lower, digit; valid email; phone 7-20 chars.
- Response (201): `{ user, tokens: { accessToken, refreshToken }, otpMeta }`
- Errors: `400 VALIDATION_ERROR`, `409 ACCOUNT_EXISTS`

**`POST /auth/register/workshop`**
- Body: `{ businessName, ownerName, email, phone, password, address, location: { type: "Point", coordinates: [lng, lat] }, supportedVehicleCategories[], serviceModes?, supportsRoadsideAssistance?, supportsResaleInspection?, defaultCapacityByCategory? }`
- Response (201): `{ user (approvalStatus: "pending"), tokens, otpMeta }`
- Errors: `400 VALIDATION_ERROR`, `409 ACCOUNT_EXISTS`

**`POST /auth/login`**
- Body: `{ role: "customer"|"workshop"|"admin", email, password }`
- Response (200): `{ user, tokens: { accessToken, refreshToken } }`
- Errors: `401 INVALID_CREDENTIALS`, `403 ACCOUNT_DEACTIVATED`, `403 ACCOUNT_LOCKED`, `429 AUTH_RATE_LIMIT_EXCEEDED`

**`POST /auth/otp/request`**
- Body: `{ role, email, purpose: "email_verification"|"password_reset"|"login_otp" }`
- Response (200): `{ email, purpose, expiresAt }` (`devOtp` only included if `OTP_RETURN_IN_RESPONSE=true` in non-production)

**`POST /auth/password/reset`**
- Body: `{ role, email, otp (6 digits), newPassword }`
- Errors: `400 OTP_NOT_FOUND | OTP_EXPIRED | OTP_MAX_ATTEMPTS | OTP_INVALID`

---

## 2. Customer Module (`/customer`)

All routes require `Authorization: Bearer <customerAccessToken>` (`role === "customer"`).

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/customer/profile` | Fetch authenticated customer profile. |
| PATCH | `/customer/profile` | Update profile, addresses, service mode, notification preferences. |
| GET | `/customer/vehicles` | List customer's active vehicles. |
| POST | `/customer/vehicles` | Add a new vehicle (`two_wheeler`, `car`, `commercial`, `ev`, `other`). |
| GET | `/customer/vehicles/:id` | Get single vehicle (ownership enforced). |
| PATCH | `/customer/vehicles/:id` | Update vehicle details (ownership enforced). |
| DELETE | `/customer/vehicles/:id` | Soft-delete vehicle (`isActive: false`). |
| GET | `/customer/requests` | Paginated service matching requests. |
| GET | `/customer/requests/:id` | Single service request detail with matched workshops. |
| PATCH | `/customer/requests/:id/cancel` | Cancel an `open` or `matched` service request. |
| GET | `/customer/bookings` | Paginated bookings (filter by `status`). |
| GET | `/customer/bookings/:id` | Full single booking detail (ownership enforced). |
| GET | `/customer/bookings/:id/tracking` | Live progress percentage, stage note, timeline & mechanic info. |
| PATCH | `/customer/bookings/:id/cancel` | Cancel booking & atomically release slot + capacity. |
| POST | `/customer/roadside` | Create roadside assistance request (auto-matches nearest partner within 30 km). |
| GET | `/customer/roadside` | List customer roadside assistance requests. |
| GET | `/customer/roadside/:id` | Single roadside assistance tracking detail. |
| PATCH | `/customer/roadside/:id/cancel` | Cancel roadside request & notify assigned workshop. |
| GET | `/customer/service-history` | Paginated service history (optional `?vehicleId=`). |
| GET | `/customer/insurance` | List insurance policies (optional `?vehicleId=`). |
| POST | `/customer/insurance` | Add insurance policy for an owned vehicle. |
| PATCH | `/customer/insurance/:id` | Update insurance policy. |
| DELETE | `/customer/insurance/:id` | Delete insurance policy (ownership enforced). |
| GET | `/customer/warranties` | List warranty records. |
| POST | `/customer/warranties` | Add warranty record. |
| PATCH | `/customer/warranties/:id` | Update warranty record. |
| DELETE | `/customer/warranties/:id` | Delete warranty record (ownership enforced). |
| POST | `/customer/claims` | Submit insurance claim on an active policy. |
| GET | `/customer/claims` | List customer insurance claims. |
| GET | `/customer/claims/:id` | Single insurance claim detail. |
| PATCH | `/customer/claims/:id/cancel` | Cancel submitted/under_review claim. |
| POST | `/customer/resale-requests` | Request vehicle resale evaluation (optional approved workshop). |
| GET | `/customer/resale-requests` | List resale requests & inspection progress. |
| GET | `/customer/resale-requests/:id` | Single resale request & inspection report detail. |
| PATCH | `/customer/resale-requests/:id/respond` | Accept or reject workshop offer (`{ decision: "accept"|"reject", note? }`). |
| PATCH | `/customer/resale-requests/:id/cancel` | Cancel active resale request & notify workshop. |
| POST | `/customer/resale-requests/:id/ai-estimate` | Request AI/ML resale estimate (returns `503` if AI service unconfigured). |
| POST | `/customer/feedback` | Submit workshop `feedback` (updates avg rating) or `complaint`. |
| GET | `/customer/feedback` | List submitted feedback & complaints. |
| GET | `/customer/payments` | Paginated payment history (filter by `status`). |
| POST | `/customer/payments` | Record payment against a booking. |
| GET | `/customer/notifications` | Paginated notifications with `unreadCount` in `meta`. |
| PATCH | `/customer/notifications/read-all` | Mark all notifications as read. |
| PATCH | `/customer/notifications/:id/read` | Mark single notification as read (`404` if not found). |
| POST | `/customer/chatbot/query` | Proxy customer message to external AI/ML chatbot (`503` if unconfigured). |

### Notable Validation & Error Codes
- `POST /customer/vehicles`: `registrationNumber` unique (`409 DUPLICATE_KEY`), `year` 1950–2100.
- `PATCH /customer/bookings/:id/cancel`: `{ cancellationReason }`. Errors: `400 INVALID_STATUS_TRANSITION`, `404 BOOKING_NOT_FOUND`.
- `POST /customer/claims`: Rejects expired/cancelled policies with `400 POLICY_INACTIVE`.
- `POST /customer/chatbot/query` & `POST /customer/resale-requests/:id/ai-estimate`: Never return fabricated data; return `503 AI_SERVICE_NOT_CONFIGURED` or `503 AI_SERVICE_UNREACHABLE` when external Python AI/ML server is absent.

---

## 3. Workshop Matching & Booking Module (`/matching`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/matching/services/catalog` | Public / Optional | Browse platform catalog service templates. |
| POST | `/matching/workshops/discover` | Public / Optional | Discover nearby compatible workshops with configurable scoring weights & alternatives. |
| POST | `/matching/workshops/compare` | Public / Optional | Compare 2–5 workshops side-by-side (prices, packages, ratings, modes, capacity). |
| GET | `/matching/workshops/:id` | Public / Optional | Public profile, active services & packages for an approved workshop. |
| GET | `/matching/workshops/:id/slots` | Public / Optional | List available booking slots & daily capacity for a workshop. |
| GET | `/matching/slots/:id/availability` | Public / Optional | Recheck live slot + capacity availability before confirmation. |
| POST | `/matching/requests` | Customer | Persist a `CustomerRequest` and compute ranked matches + alternatives. |
| GET | `/matching/requests/:id/alternatives` | Customer | Recommend alternative workshops excluding selected/full workshop (`?excludeWorkshopId=&limit=`). |
| POST | `/matching/bookings` | Customer | Atomically reserve slot + daily capacity and create confirmed booking with unique ID (validates `customerRequestId` state/ownership). |

### `POST /matching/workshops/discover`
- Body:
```json
{
  "vehicleCategory": "car",
  "vehicleMake": "Hyundai",
  "requestedServiceIds": [],
  "requestedServiceCategories": ["periodic_maintenance"],
  "preferredDate": "2026-12-22",
  "servicePreference": "pickup_drop",
  "coordinates": [77.6245, 12.9352],
  "maxDistanceKm": 25,
  "maxBudget": 6000,
  "weights": { "distance": 0.3, "price": 0.2, "rating": 0.2, "availability": 0.2, "compatibility": 0.1 },
  "useAiRerank": false
}
```
- Response includes `weightsUsed`, `rankingSource` (`rule_based_backend` or `ai_ml_reranked`), `aiRankingApplied`, `aiRankingReason`, `matches[]`, and `alternatives[]`.

### `POST /matching/bookings`
- Body:
```json
{
  "workshopId": "<ObjectId>",
  "vehicleId": "<ObjectId>",
  "slotId": "<ObjectId>",
  "customerRequestId": "<optional ObjectId>",
  "serviceIds": ["<ObjectId>"],
  "servicePreference": "walk_in",
  "customerNotes": "Check squeaky front brakes"
}
```
- Also accepts `servicePackageId` instead of `serviceIds`.
- Concurrency controls: MongoDB transaction (with standalone atomic fallback & compensating rollback), partial unique index preventing duplicate active bookings, atomic `$inc` guarded by `$lt: ['$bookedCount', '$maxCapacity']`.
- Errors: `403 WORKSHOP_NOT_APPROVED`, `400 VEHICLE_CATEGORY_UNSUPPORTED`, `400 SERVICE_MODE_UNSUPPORTED`, `400 SERVICE_UNAVAILABLE`, `409 DUPLICATE_BOOKING`, `409 SLOT_UNAVAILABLE`, `409 CAPACITY_EXCEEDED`.

---

## 4. Workshop Admin Module (`/workshop-admin`)

All routes require `role === "workshop"`. Operational routes additionally enforce `approvalStatus === "approved"` (`403 WORKSHOP_NOT_APPROVED` otherwise).

### Always Available (even while `pending` approval)
| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/workshop-admin/profile` | Fetch workshop profile & approval status. |
| PATCH | `/workshop-admin/profile` | Update profile (cannot self-approve or alter ratings). |
| GET | `/workshop-admin/notifications` | Paginated workshop notifications & `unreadCount`. |
| PATCH | `/workshop-admin/notifications/read-all` | Mark all workshop notifications as read. |
| PATCH | `/workshop-admin/notifications/:id/read` | Mark notification as read (`404` if not found). |

### Approved Workshop Operational APIs
| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/workshop-admin/dashboard` | Live KPIs: active/today/completed bookings, mechanics, capacity, resale queue, revenue. |
| PUT | `/workshop-admin/capacity` | Create/update daily vehicle-wise capacity & log history snapshot. |
| GET | `/workshop-admin/capacity` | List capacity records (`?fromDate=&toDate=&vehicleCategory=`). |
| GET | `/workshop-admin/capacity/history` | Retrieve capacity usage history snapshots. |
| GET | `/workshop-admin/capacity/ai-predictions` | Request AI/ML capacity predictions (`503` if AI service unconfigured). |
| POST | `/workshop-admin/slots` | Bulk upsert time slots for a date & vehicle category. |
| GET | `/workshop-admin/slots` | List workshop slots. |
| DELETE | `/workshop-admin/slots/:id` | Deactivate slot (blocked with `409 SLOT_HAS_BOOKINGS` if `bookedCount > 0`). |
| GET | `/workshop-admin/services` | List workshop services. |
| POST | `/workshop-admin/services` | Add new workshop service. |
| PATCH | `/workshop-admin/services/:id` | Edit workshop service. |
| DELETE | `/workshop-admin/services/:id` | Soft-deactivate workshop service. |
| GET | `/workshop-admin/packages` | List bundled service packages. |
| POST | `/workshop-admin/packages` | Create bundled package (auto-calculates discount %). |
| PATCH | `/workshop-admin/packages/:id` | Edit service package. |
| DELETE | `/workshop-admin/packages/:id` | Soft-deactivate service package. |
| GET | `/workshop-admin/bookings` | Paginated bookings with customer & vehicle details. |
| GET | `/workshop-admin/bookings/:id` | Single booking detail with customer, vehicle & mechanic info. |
| PATCH | `/workshop-admin/bookings/:id/status` | Transition booking status, update progress, auto-create `ServiceHistory` on `completed`, release capacity on `cancelled`/`rejected`. |
| POST | `/workshop-admin/bookings/:id/assign-mechanic` | Assign mechanic to booking & notify customer. |
| GET | `/workshop-admin/mechanics` | List active workshop mechanics. |
| POST | `/workshop-admin/mechanics` | Add mechanic. |
| PATCH | `/workshop-admin/mechanics/:id` | Update mechanic details/availability. |
| DELETE | `/workshop-admin/mechanics/:id` | Deactivate mechanic (blocked with `409 MECHANIC_HAS_ACTIVE_JOBS` if busy). |
| GET | `/workshop-admin/assignments` | Paginated mechanic assignment log. |
| PATCH | `/workshop-admin/assignments/:id/status` | Update assignment (`completed`/`reassigned` releases mechanic workload). |
| GET | `/workshop-admin/roadside` | Paginated roadside requests assigned to this workshop. |
| PATCH | `/workshop-admin/roadside/:id/status` | Update roadside dispatch status, ETA, cost & notify customer. |
| GET | `/workshop-admin/feedback` | Paginated feedback & complaints for this workshop. |
| PATCH | `/workshop-admin/feedback/:id/respond` | Post workshop reply & notify customer. |
| GET | `/workshop-admin/customers` | Paginated scoped list of customers & vehicles served by this workshop. |
| GET | `/workshop-admin/resale-requests` | Paginated assigned resale inspection requests. |
| PATCH | `/workshop-admin/resale-requests/:id` | Schedule inspection, assign inspector, submit report & offer price (syncs notification to customer). |
| GET | `/workshop-admin/analytics` | Booking breakdown by status/category, ratings, top mechanics. |

---

## 5. Overall Admin Module (`/admin`)

All routes require `role === "admin"`. Write actions enforce fine-grained `permissions` (`super_admin` bypasses individual checks).

| Method | Endpoint | Permission | Purpose |
| --- | --- | --- | --- |
| GET | `/admin/profile` | Any Admin | Fetch admin profile. |
| PATCH | `/admin/profile` | Any Admin | Update admin profile. |
| GET | `/admin/notifications` | Any Admin | Paginated admin notifications with `unreadCount`. |
| PATCH | `/admin/notifications/read-all` | Any Admin | Mark all admin notifications as read. |
| PATCH | `/admin/notifications/:id/read` | Any Admin | Mark single admin notification as read (`404` if not found). |
| POST | `/admin/notifications/broadcast` | Any Admin | Send announcement to `customer`, `workshop`, or `all`. |
| GET | `/admin/customers` | Any Admin | Search & paginate customer accounts. |
| PATCH | `/admin/customers/:id/status` | `manage:customers` | Activate/deactivate customer account (revokes active sessions on disable). |
| GET | `/admin/workshops` | Any Admin | Filter workshops by `approvalStatus`, `city`, `search`. |
| PATCH | `/admin/workshops/:id/approval` | `manage:workshops` | Approve, reject, or suspend workshop & notify workshop. |
| GET | `/admin/vehicles` | Any Admin | Monitor registered vehicles across platform. |
| GET | `/admin/vehicles/:id` | Any Admin | Single vehicle detail with owner info. |
| PATCH | `/admin/vehicles/:id/status` | `manage:customers` | Activate/deactivate vehicle record. |
| GET | `/admin/services` | Any Admin | List platform catalog service templates. |
| POST | `/admin/services` | `manage:services` | Create catalog service template. |
| PATCH | `/admin/services/:id` | `manage:services` | Update catalog service template. |
| DELETE | `/admin/services/:id` | `manage:services` | Soft-deactivate catalog service template. |
| GET | `/admin/bookings` | Any Admin | Monitor platform-wide bookings. |
| GET | `/admin/bookings/:id` | Any Admin | Single booking detail across platform. |
| PATCH | `/admin/bookings/:id/status` | `manage:bookings` | Admin booking status override (reuses transition/capacity logic). |
| GET | `/admin/claims` | Any Admin | Paginated insurance claims oversight. |
| PATCH | `/admin/claims/:id/review` | `manage:bookings` | Review/approve/reject/settle claim & notify customer. |
| GET | `/admin/roadside` | Any Admin | Paginated roadside assistance oversight. |
| GET | `/admin/resale-requests` | Any Admin | Paginated resale requests oversight. |
| GET | `/admin/feedback` | Any Admin | Filter feedback & complaints by `type`, `status`, `priority`. |
| PATCH | `/admin/feedback/:id` | `manage:feedback` | Update status/resolution notes & notify customer. |
| GET | `/admin/analytics` | Any Admin | Platform-wide KPIs: customers, workshops by approval, vehicles, bookings/GMV, open complaints, claims, revenue. |
| GET | `/admin/reports/summary` | Any Admin | Date-ranged booking report combined with platform snapshot (`?fromDate=&toDate=`). |
