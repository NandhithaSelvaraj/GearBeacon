# GearBeacon Frontend Integration Guide

This guide gives the React frontend team everything needed to connect cleanly to the GearBeacon REST API.

## 1. Base URL & CORS

- **Development Base URL:** `http://localhost:5000/api/v1` (configure in React via `VITE_API_BASE_URL` or `REACT_APP_API_BASE_URL`).
- **Allowed Dev Origins:** Configured in backend `CORS_ORIGINS` (defaults to `http://localhost:3000,http://localhost:5173`).
- Requests send/receive `application/json`. `credentials: true` is enabled on CORS.
- Disallowed origins receive `403` with code `CORS_NOT_ALLOWED`.

## 2. Standard Response & Pagination Envelopes

Every endpoint returns one of two JSON structures:

### Success
```json
{
  "success": true,
  "message": "Bookings fetched",
  "data": [],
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
Notification endpoints include `unreadCount` inside `meta`.

### Error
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

## 3. Authentication & Token Refresh Flow

1. **Login / Register:** `POST /auth/login` with `{ role, email, password }` returns:
   ```json
   { "data": { "user": { ... }, "tokens": { "accessToken": "...", "refreshToken": "..." } } }
   ```
2. **Attach Access Token** on protected requests:
   ```http
   Authorization: Bearer <accessToken>
   ```
3. **Refresh on `401 TOKEN_EXPIRED`:** Call `POST /auth/refresh` with `{ refreshToken }`. Replace **both** stored tokens (refresh tokens are rotated on every use; reusing an old token triggers reuse detection and revokes the session).
4. **Logout:** Call `POST /auth/logout` with the Bearer token, then clear client storage.
5. **Workshop Approval Gate:** A newly registered workshop starts with `approvalStatus: "pending"`. Show a "Pending Approval" banner and allow only `/workshop-admin/profile` and `/workshop-admin/notifications` until Overall Admin approves the workshop (operational routes return `403 WORKSHOP_NOT_APPROVED`).

## 4. Shared Enums for Dropdowns & Status Badges

- **Roles:** `customer`, `workshop`, `admin`
- **Vehicle Categories:** `two_wheeler`, `car`, `commercial`, `ev`, `other`
- **Fuel Types:** `petrol`, `diesel`, `electric`, `hybrid`, `cng`, `lpg`
- **Service Preferences:** `walk_in`, `pickup_drop`, `doorstep`
- **Service Categories:** `periodic_maintenance`, `engine_repair`, `brake_suspension`, `electrical_battery`, `ac_heating`, `body_paint`, `tyre_wheel`, `diagnostics`, `detailing_wash`, `inspection`, `ev_service`, `emergency_repair`
- **Workshop Approval Status:** `pending`, `approved`, `rejected`, `suspended`
- **Booking Status:** `pending`, `confirmed`, `checked_in`, `in_progress`, `awaiting_parts`, `quality_check`, `ready_for_pickup`, `completed`, `cancelled`, `rejected`
- **Roadside Status:** `requested`, `assigned`, `dispatched`, `on_site`, `towing`, `resolved`, `cancelled`
- **Claim Status:** `submitted`, `under_review`, `inspection_required`, `approved`, `partially_approved`, `rejected`, `settled`, `cancelled`
- **Resale Status:** `requested`, `assigned_to_workshop`, `inspection_scheduled`, `inspecting`, `evaluated`, `offer_shared`, `accepted`, `rejected`, `cancelled`
- **Feedback Types / Status:** `feedback` | `complaint`; `open`, `in_review`, `resolved`, `dismissed`

## 5. Key Error Codes for UI Handling

| HTTP | `error.code` | Recommended UI Action |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Map `error.details[].field` to inline form errors. |
| 400 | `INVALID_STATUS_TRANSITION` | Refresh record state and show allowed transitions from `details`. |
| 400 | `POLICY_INACTIVE` | Inform customer the insurance policy is expired/cancelled. |
| 401 | `TOKEN_MISSING` / `TOKEN_INVALID` / `TOKEN_REVOKED` | Redirect to login screen. |
| 401 | `TOKEN_EXPIRED` | Trigger `POST /auth/refresh` once and retry request. |
| 403 | `FORBIDDEN_ROLE` / `INSUFFICIENT_PERMISSIONS` | Show unauthorized view. |
| 403 | `WORKSHOP_NOT_APPROVED` | Show workshop approval status notice. |
| 403 | `ACCOUNT_LOCKED` | Display temporary lockout warning after failed logins. |
| 409 | `DUPLICATE_BOOKING` / `SLOT_UNAVAILABLE` / `CAPACITY_EXCEEDED` | Call `GET /matching/requests/:id/alternatives` or reload workshop slots. |
| 409 | `CAPACITY_BELOW_BOOKED` / `SLOT_HAS_BOOKINGS` / `MECHANIC_HAS_ACTIVE_JOBS` | Show constraint explanation before retry. |
| 429 | `RATE_LIMIT_EXCEEDED` / `AUTH_RATE_LIMIT_EXCEEDED` | Disable submit temporarily and prompt user to wait. |
| 503 | `AI_SERVICE_NOT_CONFIGURED` / `AI_SERVICE_UNREACHABLE` | Show graceful "AI feature currently unavailable" state (never fake results). |

## 6. Frontend Portal → API Prefix Mapping

| Frontend Module | API Prefix |
| --- | --- |
| Login / Register / OTP / Reset Password | `/api/v1/auth` |
| Customer Portal | `/api/v1/customer` |
| Discovery, Comparison, Slots & Booking Flow | `/api/v1/matching` |
| Workshop Admin Portal | `/api/v1/workshop-admin` |
| Overall Admin Portal | `/api/v1/admin` |

## 7. Query Parameters Convention

All paginated list endpoints accept:
- `page` (default `1`)
- `limit` (default `20`, max `100`)
- `sortBy` / `sortOrder` (`asc` | `desc`) where supported
- Dates in ISO `YYYY-MM-DD` format; timestamps in ISO-8601 UTC.
- GeoJSON coordinates are **`[longitude, latitude]`** (note: longitude first!).

## 8. Sample Reusable Axios Client

```js
import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1',
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('gb_access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
```

## 9. Important Integration Notes

- **Live MongoDB Atlas** is not configured yet in this repo — backend route contracts are tested with mocked DB data (`npm run test:mocked`). Switch live once Atlas `.env` is configured.
- **AI/ML Features** (`chatbot/query`, `resale-requests/:id/ai-estimate`, `capacity/ai-predictions`) return `503` until `AI_ML_BASE_URL` points to the Python AI/ML service. Matching transparently returns `rankingSource: "rule_based_backend"` and `aiRankingApplied: false` when AI re-ranking is unavailable.
- **Email/OTP** uses console logging in development (`EMAIL_PROVIDER=console`). SMTP transport integration is pending.
