# GearBeacon Routes, API Contracts & Setup Guide

## 1. Route Map

### Public & Auth
- `/` — Landing Page
- `/login` — Role-tabbed Login (Password & Email OTP + optional Demo Preview)
- `/register` — Customer & Workshop Registration + OTP verification
- `/forgot-password` — OTP-based password reset

### Module 1: Customer Portal (`/customer/*`)
- `/customer/dashboard` — Overview KPIs, active bookings, garage summary
- `/customer/vehicles` — Multi-vehicle CRUD (2W, Car, Commercial, EV, Other)
- `/customer/bookings` — Booking list, filter, cancel
- `/customer/tracking`, `/customer/tracking/:bookingId` — Synchronized service progress timeline
- `/customer/roadside` — Emergency roadside assistance requests
- `/customer/history` — Completed service history + CSV export
- `/customer/insurance` — Insurance policies CRUD (add, edit, delete)
- `/customer/warranty` — Warranties CRUD (add, edit, delete)
- `/customer/claims` — Insurance claim submission & status tracking
- `/customer/resale` — Resale inspection requests, offer accept/reject, AI valuation
- `/customer/chatbot` — Customer support AI chatbot
- `/customer/profile` — Profile preferences, saved addresses CRUD, password change, feedback/complaints, recorded payments
- `/customer/notifications` — Notification inbox

### Module 2: Workshop Matching & Booking (`/matching/*`)
- `/matching/book` — Service request intake, configurable location coordinates & GPS detection, and matching weights
- `/matching/results` — Ranked workshop discovery & alternative recommendations
- `/matching/compare` — Side-by-side workshop comparison (up to 5)
- `/matching/workshops/:workshopId` — Workshop services, packages, slot selection, live availability recheck & booking confirmation
- `/matching/history` — Matching request history, booking history, status chart

### Module 3: Workshop Admin (`/workshop/*`)
- `/workshop/dashboard` — Operational KPIs & charts
- `/workshop/capacity` — Vehicle-wise capacity, slot creation, capacity history, AI predictions
- `/workshop/services` — Services & packages full CRUD (add, edit, delete)
- `/workshop/bookings` — Booking lifecycle transitions, mechanic assignment, and roadside dispatch management
- `/workshop/mechanics` — Mechanic CRUD, availability controls, and assignment status updates
- `/workshop/reports` — Revenue/status charts & CSV export
- `/workshop/resale` — Resale inspection report & offer submission
- `/workshop/customers` — Workshop customer list & feedback responses
- `/workshop/notifications` — Workshop alerts
- `/workshop/profile` — Workshop profile & service mode settings

### Module 4: Overall Admin (`/admin/*`)
- `/admin/dashboard` — Platform-wide KPIs & charts
- `/admin/users` — Customer account activation/suspension
- `/admin/workshops` — Workshop registration approvals & suspensions
- `/admin/vehicles` — Platform vehicle registry
- `/admin/services` — Master service categories & catalog CRUD (add, edit, delete)
- `/admin/bookings` — Bookings (with status updates), insurance claims review, roadside oversight, and resale requests monitoring
- `/admin/feedback` — Feedback & complaint resolution
- `/admin/reports` — Platform GMV reports & CSV export
- `/admin/notifications` — Alerts & platform-wide broadcasts
- `/admin/profile` — Admin profile & permissions

## 2. Design System (`src/styles/tokens.css`)
- **Royal Purple**: `--color-purple-950` (`#1f0d33`) through `--color-purple-50` (`#f7f3fc`)
- **Champagne Gold**: `--color-gold-700` (`#8f6b24`) through `--color-gold-50` (`#fcf8ef`)
- **Neutrals**: `--color-white` (`#ffffff`), `--color-offwhite` (`#f7f6f9`), `--color-charcoal` (`#1e1a26`)

## 3. Installation & Running
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Set `VITE_API_BASE_URL` in `.env` (default: `http://localhost:5000/api/v1`).
