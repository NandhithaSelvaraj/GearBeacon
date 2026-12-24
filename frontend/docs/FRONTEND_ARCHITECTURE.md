# GearBeacon Frontend Architecture & Documentation

## 1. Architecture Overview

The GearBeacon frontend is a single-page React 18 application built with Vite, React Router DOM v6, Axios, Chart.js (`react-chartjs-2`), and Lucide React icons.

### Directory Structure

- `src/constants/enums.js` — Shared enum constants (`ROLES`, `VEHICLE_CATEGORIES`, `BOOKING_STATUS`, `BOOKING_TRANSITIONS`, `SERVICE_CATEGORIES`, etc.) mirrored 1:1 from the backend.
- `src/context/` — Global state providers:
  - `AuthContext.jsx`: Role-isolated session state (`customer`, `workshop`, `admin`), JWT hydration, logout handler, and optional Demo Preview Mode.
  - `MatchingContext.jsx`: Shared workshop matching criteria, weight sliders, comparison selection (up to 5 workshops), and active request ID.
  - `ToastContext.jsx`: Non-blocking notification toast queue.
- `src/services/` — Isolated REST API layer:
  - `api.js`: Axios instance (`VITE_API_BASE_URL`), single-flight 401 token refresh queue, and `normalizeApiError()`.
  - `authService.js`, `customerService.js`, `matchingService.js`, `workshopAdminService.js`, `overallAdminService.js`.
- `src/styles/` — Centralized CSS variable design system (`tokens.css`, `base.css`, `components.css`, `layout.css`, `pages.css`).
- `src/components/` — Reusable UI primitives (`DataTable`, `Modal`, `StatCard`, `StatusBadge`, `ChartCard`, `StateBlock`, `PageHeader`, `PortalLayout`, `PublicLayout`, `ProtectedRoute`, `ToastContainer`, `BrandLogo`).
- `src/pages/` — Module-scoped pages:
  - `public/`: `LandingPage`, `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `NotFoundPage`
  - `customer/`: Customer Portal pages
  - `matching/`: Workshop Matching & Booking pages
  - `workshop/`: Workshop Admin Portal pages
  - `admin/`: Overall Admin Portal pages
- `src/data/mockData.js` — Isolated sample data used **only** when Demo Preview Mode is explicitly enabled.

## 2. Role Isolation & Security Rules

- Customer (`/customer/*`, `/matching/*`), Workshop (`/workshop/*`), and Admin (`/admin/*`) routes are guarded by `ProtectedRoute`.
- AI endpoints (`/customer/chatbot/query`, `/customer/resale-requests/:id/ai-estimate`, `/workshop-admin/capacity/ai-predictions`) **never** return fake predictions; when the backend returns HTTP 503 (`AI_SERVICE_NOT_CONFIGURED` / `AI_SERVICE_UNREACHABLE`), `AiUnavailableBanner` is displayed.
- Payment records and live tracking states reflect backend API responses only.
