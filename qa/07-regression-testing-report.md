# GearBeacon — Regression Testing Report

**Document ID:** `GB-QA-REG-001`
**Version:** `1.0 (Baseline)`
**Date:** 2026-12-23
**Current Status:** **NOT EXECUTED — Awaiting First Functional Build & Fix Cycles**

---

## 1. Change-Impact Matrix

Whenever a developer merges changes, run the mapped regression subset in addition to retesting the fixed bug(s):

| Changed Area | Mandatory Regression Subset | Why |
| --- | --- | --- |
| Auth / JWT / Roles / OTP | `TC-REG-001`, `TC-REG-008`, `TC-CUS-004/005/008`, `TC-WAD-002`, `TC-OAD-002`, `TC-SEC-001..009` | Auth regressions can expose all 4 modules |
| MongoDB Schemas / Seed Data | `TC-REG-002..006`, `TC-API-007/008`, `TC-PER-005` | Schema drift breaks cross-module sync & reports |
| Workshop Matching / Capacity Logic | `TC-REG-003`, `TC-MAT-003..020`, `TC-PER-003` | Risk of wrong ranking or double booking |
| Booking Status / Resale Sync | `TC-REG-004`, `TC-REG-006`, `TC-INT-003/004/007/008` | Customer & Workshop Admin must stay synchronized |
| Workshop Approval Flow | `TC-REG-005`, `TC-MAT-006`, `TC-INT-005/006` | Unapproved workshops must never enter matching |
| AI/ML Capacity Prediction | `TC-REG-007`, `TC-WAD-009/010`, `TC-INT-009/010` | Offline ML must never crash Workshop Admin |
| Shared CSS / Components / Layout | `TC-UI-001..010`, `TC-PER-006..008` | Shared token/component edits impact every module |
| File Upload Handling | `TC-CUS-023`, `TC-SEC-010/011` | Security-sensitive attack surface |

---

## 2. Core Regression Pack Status

| Regression ID | Core Flow | Last Run Date | Build / SHA | Result | Notes |
| --- | --- | --- | --- | --- | --- |
| `TC-REG-001` | Customer register → login → logout | — | — | NOT EXECUTED | Awaiting build |
| `TC-REG-002` | Add vehicle → create service request | — | — | NOT EXECUTED | Awaiting build |
| `TC-REG-003` | Match → compare → book → double-booking check | — | — | NOT EXECUTED | Awaiting build |
| `TC-REG-004` | Workshop Admin status update → Customer sync | — | — | NOT EXECUTED | Awaiting build |
| `TC-REG-005` | Overall Admin approval → workshop activation | — | — | NOT EXECUTED | Awaiting build |
| `TC-REG-006` | Customer resale request → Workshop Admin → sync | — | — | NOT EXECUTED | Awaiting build |
| `TC-REG-007` | AI/ML prediction display + offline fallback | — | — | NOT EXECUTED | Awaiting build |
| `TC-REG-008` | Unauth + RBAC + IDOR security spot check | — | — | NOT EXECUTED | Awaiting build |

---

## 3. Regression Run History

| Run # | Date | Trigger (Bug Fix / Merge) | Commit SHA | Passed | Failed | Blocked | New Regressions |
| --- | --- | --- | --- | --- | --- | --- | --- |
| *None yet* | — | — | — | — | — | — | — |
