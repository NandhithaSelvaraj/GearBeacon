# GearBeacon — Integration Testing Report

**Document ID:** `GB-QA-INT-001`
**Version:** `1.0 (Baseline)`
**Date:** 2026-12-23
**Current Status:** **BLOCKED — Integrated Modules Not Yet Available**

This report tracks end-to-end verification of the **five mandatory cross-module workflows** connecting the Customer Module, Workshop Matching & Booking Module, Workshop Admin Module, Overall Admin Module, Backend/MongoDB, and AI/ML Service.

---

## 1. Workflow Status Overview

| Workflow ID | Integration Flow | Linked Test Cases | Status | Environment / SHA |
| --- | --- | --- | --- | --- |
| **WF-01** | Customer Request → Workshop Matching → Workshop Recommendation → Booking Confirmation → Workshop Admin Notification | `TC-INT-001`, `TC-INT-002`, `TC-MAT-015` | BLOCKED | Pending integration build |
| **WF-02** | Workshop Admin Status Update → Backend → Customer Status Update | `TC-INT-003`, `TC-INT-004` | BLOCKED | Pending integration build |
| **WF-03** | Overall Admin Workshop Approval → Workshop Account Activation | `TC-INT-005`, `TC-INT-006` | BLOCKED | Pending integration build |
| **WF-04** | Customer Resale Request → Workshop Admin → Status Synchronization | `TC-INT-007`, `TC-INT-008` | BLOCKED | Pending integration build |
| **WF-05** | AI/ML Prediction → Backend API → Frontend Display | `TC-INT-009`, `TC-INT-010` | BLOCKED | Pending integration build |

---

## 2. Detailed Workflow Checkpoints

### WF-01: Customer Request → Matching → Recommendation → Booking → Workshop Admin Notification
- **Preconditions:** Approved workshop(s) with matching vehicle category, service, and capacity >= 1; logged-in Customer.
- **Checkpoints:**
  1. Customer submits valid service request (persisted in MongoDB).
  2. Matching engine filters out unapproved, incompatible, full, or out-of-range workshops.
  3. Matching score & price comparison match Backend catalog/config.
  4. Customer selects available slot; Backend rechecks capacity atomically before confirming.
  5. Unique Booking ID generated; capacity decremented by 1; concurrent duplicate attempt returns conflict (`409`).
  6. Workshop Admin dashboard & notification inbox immediately display the confirmed booking.
- **Negative Checkpoint:** When slot fills prior to confirmation, stale booking is rejected and alternatives are presented.
- **Result:** `BLOCKED` *(awaiting Frontend + Backend)*
- **Evidence:** *None yet*

### WF-02: Workshop Admin Status Update → Backend → Customer Status Update
- **Preconditions:** Confirmed booking exists in DB from WF-01.
- **Checkpoints:**
  1. Workshop Admin advances booking status through documented lifecycle stages.
  2. MongoDB stores updated status + transition timestamp (invalid transitions rejected).
  3. Customer live tracking reflects updated status without stale cache mismatch.
  4. On `Completed`, booking appears accurately in Customer service history.
  5. Notification delivered to Customer for key state updates.
- **Negative Checkpoint:** Cancellation restores capacity by +1 and syncs across Customer, Workshop Admin, and Overall Admin.
- **Result:** `BLOCKED` *(awaiting Frontend + Backend)*
- **Evidence:** *None yet*

### WF-03: Overall Admin Workshop Approval → Workshop Account Activation
- **Preconditions:** New workshop registered with `Pending` status; Overall Admin logged in.
- **Checkpoints:**
  1. Confirm `Pending` workshop cannot log in as active operator and does **not** appear in customer matching.
  2. Overall Admin approves workshop.
  3. DB status updates to `Approved`; workshop notification created; approval audit metadata recorded (if supported).
  4. Workshop Admin logs in successfully, updates capacity/services, and immediately appears in matching results for eligible requests.
- **Negative Checkpoint:** Overall Admin rejects a second `Pending` workshop with reason; workshop remains excluded from matching and receives rejection reason.
- **Result:** `BLOCKED` *(awaiting Frontend + Backend)*
- **Evidence:** *None yet*

### WF-04: Customer Resale Request → Workshop Admin → Status Synchronization
- **Preconditions:** Customer owns a registered vehicle; Approved workshop assigned/available for resale inspections.
- **Checkpoints:**
  1. Customer submits resale evaluation request with vehicle details/mileage/condition.
  2. Request persists in DB and appears in Workshop Admin resale queue.
  3. Workshop Admin updates inspection status, notes, and valuation estimate.
  4. Customer module displays exact synchronized status, notes, valuation, and notification.
- **Negative Checkpoint:** Unrelated Workshop B receives `403` when attempting to read/modify the resale request.
- **Result:** `BLOCKED` *(awaiting Frontend + Backend)*
- **Evidence:** *None yet*

### WF-05: AI/ML Prediction → Backend API → Frontend Display
- **Preconditions:** Python AI/ML service running with historical capacity data seeded in MongoDB.
- **Checkpoints:**
  1. Workshop Admin opens capacity prediction screen.
  2. Backend calls documented Python AI/ML endpoint with validated payload.
  3. Raw Python prediction output matches Backend API relay response.
  4. Frontend Chart.js/metric cards render exact predicted figures with clear AI/forecast labeling and timestamp.
- **Negative Checkpoint:** Stop Python AI/ML service; verify Backend returns controlled fallback/error and UI shows graceful unavailable notice (no crash, no fake silent predictions).
- **Result:** `BLOCKED` *(awaiting AI/ML + Backend + Frontend)*
- **Evidence:** *None yet*

---

## 3. Data Consistency Verification Log

| Date | Workflow | MongoDB Collections Checked | Discrepancies Found | Verified By |
| --- | --- | --- | --- | --- |
| 2026-12-23 | Baseline | N/A (no DB schema in repo) | Blocked — awaiting Backend | QA Lead |
