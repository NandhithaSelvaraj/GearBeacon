# GearBeacon — Bug Tracking Report

**Document ID:** `GB-QA-BUG-001`
**Version:** `1.0 (Baseline)`
**Last Updated:** 2026-12-23

---

## 1. Defect Summary

| Severity | Open | In Progress | Ready for Retest | Closed / Verified | Reopened | Total |
| --- | --- | --- | --- | --- | --- | --- |
| Critical (S1) | 0 | 0 | 0 | 0 | 0 | 0 |
| High (S2) | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium (S3) | 0 | 0 | 0 | 0 | 0 | 0 |
| Low (S4) | 0 | 0 | 0 | 0 | 0 | 0 |
| **Total** | **0** | **0** | **0** | **0** | **0** | **0** |

> **Baseline Note (2026-12-23):** No application code exists on `Testing` / `main` yet (`origin/frontend` holds a 2-line placeholder `index.html`; `origin/Backend` and `origin/AI/ML` hold only `README.md`). Zero fake defects have been invented. Real bugs will be recorded below once executable builds are delivered.

---

## 2. Bug Lifecycle Workflow

`New` → `Triaged / Open` → `In Progress` → `Ready for Retest` → `Verified / Closed` *(or `Reopened` if retest fails)*
Special states: `Deferred` (requires team agreement), `Duplicate`, `Not a Bug` (with documented spec reference).

---

## 3. Severity & Priority Reference

| Severity | Definition | Priority | Target Fix SLA |
| --- | --- | --- | --- |
| **Critical (S1)** | Crash, data corruption, double booking, auth/RBAC bypass, secret leak | **P0** | Immediate / Release Blocker |
| **High (S2)** | Major workflow broken, no practical workaround | **P1** | Current Sprint / Pre-Release Blocker |
| **Medium (S3)** | Partial feature defect or workaround exists | **P2** | Next Scheduled Fix Drop |
| **Low (S4)** | Minor UI/copy/cosmetic issue | **P3** | Backlog / Polish Pass |

---

## 4. Defect Log

Required fields for every bug: **Bug ID, Module, Feature, Description, Steps to Reproduce, Expected Result, Actual Result, Severity, Priority, Status, Assigned Developer, Retest Result**.

| Bug ID | Module | Feature | Description | Steps to Reproduce | Expected Result | Actual Result | Severity | Priority | Status | Assigned Developer | Retest Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| *No bugs logged yet — awaiting first executable build.* | — | — | — | — | — | — | — | — | — | — | — |

### Entry Template (Copy for New Bugs)

```markdown
| GB-BUG-001 | <Customer / Matching / Workshop Admin / Overall Admin / API / AI-ML> | <Feature> | <Concise defect summary> | 1. ... 2. ... 3. ... | <Expected> | <Actual + error/screenshot/log ref> | <Critical/High/Medium/Low> | <P0/P1/P2/P3> | New | <Frontend / Backend / AI-ML> | Pending |
```
