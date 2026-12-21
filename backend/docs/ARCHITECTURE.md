# GearBeacon Backend Architecture

## Layer Architecture

```
HTTP Request
   │
   ▼
Express App (`src/app.js`)
   ├── Security & Infra Middleware (helmet, cors, compression, morgan, rateLimiter)
   ├── Route Layer (`src/routes/*`)
   ├── Auth & RBAC Middleware (`src/middleware/auth.js`)
   ├── Validation Middleware (`src/middleware/validate.js` + `src/validators/*`)
   ├── Controller Layer (`src/controllers/*` + `asyncHandler`)
   ├── Service Layer (`src/services/*`)
   │      ├── Matching Engine (`matching.service.js`)
   │      ├── Atomic Booking Engine (`booking.service.js`)
   │      ├── Notifications (`notification.service.js`)
   │      ├── AI/ML HTTP Adapter (`aiMl.service.js`)
   │      └── Email Adapter (`email.service.js`)
   ├── Data Layer (`src/models/*` — 21 core + 1 supporting Mongoose schemas)
   └── Centralized Error Handler (`src/middleware/errorHandler.js`)
```

## Module Integration Map

- **Customer Module** (`/api/v1/customer`) ↔ **Workshop Matching & Booking Module** (`/api/v1/matching`)
  - Customer creates a `CustomerRequest`, compares workshops, confirms a `Booking`, tracks progress, cancels if needed.
- **Workshop Matching & Booking Module** ↔ **Workshop Admin Module** (`/api/v1/workshop-admin`)
  - Approved workshops configure `Service`, `ServicePackage`, `WorkshopCapacity`, and `AvailabilitySlot`.
  - Confirmed bookings notify the workshop immediately and synchronize status updates back to the customer.
- **Overall Admin Module** (`/api/v1/admin`) ↔ **All Modules**
  - Controls workshop approval gating (`pending` → `approved` / `rejected` / `suspended`), platform catalog services, customer account status, complaints/feedback resolution, broadcast notifications, and platform-wide analytics.
- **AI/ML Service** ↔ **Backend Services**
  - Strict documented REST integration contracts in [AI_ML_INTEGRATION.md](./AI_ML_INTEGRATION.md).

## Git Collaboration & Isolation

All backend code, documentation, and tests reside exclusively inside `backend/`, ensuring zero conflicts with the Frontend, AI/ML, and Testing branches.
