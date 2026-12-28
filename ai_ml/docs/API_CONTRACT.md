# GearBeacon AI/ML ↔ Backend API Contract

**Base URL (local):** `http://localhost:8000`  
**API Prefix:** `/api/v1`  
**Content-Type:** `application/json`  
**Service Auth (optional in dev, recommended in prod):** `X-API-Key: <AI_ML_API_KEY>`  
**Tracing Header:** `X-Request-ID` (echoed/generated on every response; plus `X-Process-Time-Ms`)

## Standard Error Responses

| HTTP Status | `error` Code | Cause |
|---|---|---|
| `400` | `pii_not_allowed` | Request payload contains disallowed customer PII fields (includes `forbidden_fields_detected`). |
| `400` | HTTPException detail | Domain logic validation error (e.g., all custom weights are zero). |
| `401` | HTTPException detail | Missing or invalid `X-API-Key` on any `/api/v1/*` endpoint (including `/api/v1/models` and `/api/v1/models/reports/*`) when `AI_ML_API_KEY` is enabled. |
| `404` | HTTPException detail | Unknown or not-yet-generated evaluation report name (`report_not_found` / `report_not_generated`). |
| `422` | `validation_error` | Pydantic v2 schema validation failure (JSON-safe `details` array), including invalid `HH:MM` times, `end_time <= start_time`, `booked_count > slot_capacity`, negative/unknown `custom_weights`, invalid embedded reliability counts, and invalid `booking_date`. |
| `500` | `internal_server_error` | Unexpected server error (stack trace logged server-side, never leaked). |

---

## System & Model Registry Endpoints

- `GET /health` → Public liveness check (`{ "status": "ok", "service": "gearbeacon-ai-ml", "version": "1.0.0" }`).
- `GET /ready` → Public readiness check including `strict_production_mode` and artifact presence flags.
- `GET /api/v1/models` *(protected by `X-API-Key` when configured)* → Lists all 8 features, `model_version`, `algorithm_type`, `data_source`, `is_production_ready`, `holdout_metrics`, and `strict_production_mode`.
- `GET /api/v1/models/reports/{report_name}` *(protected by `X-API-Key` when configured)* → Whitelisted reports only (`capacity_evaluation.json`, `resale_evaluation.json`, `maintenance_evaluation.json`, `training_summary.json`); returns HTTP `404` otherwise.

> **Strict Production Mode (`AI_ML_PRODUCTION_MODELS_ENABLED=true` or `AI_ML_ENV=production`):**  
> Non-production/synthetic ML artifacts are strictly withheld across all endpoints (`prediction_mode: "blocked_non_production_model"`): Resale ignores `allow_benchmark_preview: true`, Capacity returns `available: false` and `forecasts: []`, Slot Recommendation falls back to `rule_based_live_capacity_only`, and Maintenance suppresses `probability_next_30d` while keeping rule-based interval checks active. All endpoints declare strict Pydantic v2 `response_model` schemas in OpenAPI (`/openapi.json`).

---

## Feature Endpoints

### 1. Intelligent Workshop Matching — `POST /api/v1/matching/workshops`
Used by: **Workshop Matching & Booking Module**

**Request Body:**
```json
{
  "request": {
    "vehicle_category": "car",
    "vehicle_brand": "Honda",
    "requested_services": ["oil_change", "brake_service"],
    "latitude": 13.0827,
    "longitude": 80.2707,
    "max_distance_km": 20.0,
    "budget": 4000,
    "pickup_required": true,
    "doorstep_required": false,
    "preferred_tags": ["authorized"],
    "allow_partial_service_match": false,
    "include_full_workshops": false
  },
  "workshops": [
    {
      "workshop_id": "WS-001",
      "name": "Apex Auto Care",
      "is_active": true,
      "is_approved": true,
      "supported_vehicle_categories": ["car"],
      "supported_services": ["oil_change", "brake_service"],
      "specialized_brands": ["Honda"],
      "distance_km": 4.2,
      "available_slots": 5,
      "current_load": 4,
      "max_capacity": 10,
      "estimated_price": 3200,
      "rating": 4.6,
      "service_quality_score": 91,
      "reliability_score": 88,
      "pickup_available": true,
      "doorstep_available": false
    }
  ],
  "custom_weights": null,
  "top_n": 5,
  "include_alternatives": true
}
```
Note: Optional `reliability_metrics` object on each workshop computes reliability inline using Feature 6. Passing `custom_weights` (e.g., from Feature 5 `learned_matching_weights`) personalizes ranking deterministically.

**Response highlights:** `model_version`, `algorithm_type`, `weights_used`, `recommendations[]` (`matching_score`, `factor_scores`, `explanation`), `alternatives[]`, `excluded_workshops[]` (with exact rejection reasons), `warnings[]`.

### 2. Best Value Recommendation — `POST /api/v1/matching/best-value`
Used by: **Customer / Comparison View**

**Request:** `candidates[]` (`workshop_id`, `estimated_price`, `rating` / `service_quality_score`, `distance_km`, `available_slots`, `reliability_score`), optional `custom_weights`, `top_n`.

**Response highlights:** `pareto_frontier_count`, `recommendations[]` with `value_score`, `value_to_price_index`, `is_pareto_optimal`, `badges[]` (`Best Overall Value`, `Lowest Cost`, `Highest Quality`, `Closest Location`, `Fastest Availability`, `Most Reliable`, `Pareto Optimal`), `normalized_scores`, `explanation[]`.

### 3. Workshop Capacity Prediction — `POST /api/v1/capacity/predict`
Used by: **Workshop Admin Module & Overall Admin Module**

**Request:** `workshop_id`, `workshop_capacity`, `horizon_days` (1–30), optional `start_date` (`YYYY-MM-DD`), optional `recent_daily_bookings[]` (oldest → newest), optional `holiday_dates[]`, `promotion_dates[]`, `custom_vehicle_mix`.

**Response highlights:** `selected_model`, `data_source`, `is_production_ready`, `average_utilization_pct`, `high_demand_dates[]`, `average_vehicle_wise_demand`, `recommended_capacity_allocation`, `forecasts[]` (each with `predicted_bookings`, `predicted_utilization_pct`, `demand_level`, `uncertainty_interval_80`, `uncertainty_interval_95`, `vehicle_wise_demand`, `over_capacity_risk`), `holdout_metrics`, `warnings[]`.

### 4. Demand-Based Slot Recommendation — `POST /api/v1/slots/recommend`
Used by: **Workshop Matching & Booking Module**

**Request:** `workshop_id`, `workshop_capacity`, `vehicle_category`, `candidate_slots[]` (`slot_id`, `date`, `start_time` `HH:MM`, optional `end_time`, optional `time_window`, `slot_capacity`, `booked_count`), optional `preferred_time_window` (`morning`|`afternoon`|`evening`), `urgency` (`normal`|`high`), optional `recent_daily_bookings[]`, `top_n`.

**Response highlights:** `skipped_full_slots`, `recommendations[]` (`recommendation_score`, `remaining_capacity`, `slot_utilization_pct`, `predicted_daily_utilization_pct`, `predicted_demand_level`, `estimated_check_in_wait_minutes`, `explanation[]`).

### 5. Customer Preference Learning — `POST /api/v1/preferences/learn`
Used by: **Customer Module → Matching Module** (only when user opted in)

**Request:** `customer_ref` (opaque ID/hash — NO PII), `consent_granted` (`bool`), `booking_history[]`, `explicit_priorities[]`, `half_life_days` (default `120`).

**Response highlights:** If `consent_granted=false`, returns `profile_updated: false` and default neutral weights. If `true`, returns `confidence`, `learned_matching_weights` (plugs directly into `custom_weights` of Feature 1), `behavioral_insights` (`pickup_preference_score`, `doorstep_preference_score`, `preferred_time_windows[]`), `explanation[]`.

### 6. Workshop Reliability Indicator — `POST /api/v1/workshops/reliability`
Used by: **Workshop Admin, Overall Admin & Matching Modules**

**Request:** `workshop_id`, `total_requests`, `accepted_bookings`, `workshop_cancelled_bookings`, `completed_bookings`, optional `on_time_completed`, `rework_or_complaint_count`, `avg_turnaround_delay_hours`. (Server enforces count hierarchy invariants.)

**Response highlights:** `reliability_score` (0–100), `tier` (`excellent`|`good`|`developing`|`at_risk`|`insufficient_history`), `confidence` (`level`, `sample_size`, `uncertainty_band_points`, `score_interval`), `raw_rates`, `smoothed_components`, `explanation[]`.

### 7. Vehicle Resale Value Prediction — `POST /api/v1/resale/predict`
Used by: **Customer Resale Evaluation & Workshop Inspection Modules**

**Request:** `vehicle_type`, `brand`, `model`, `manufacturing_year`, `km_driven`, `condition` (`excellent`|`good`|`fair`|`poor`), `owner_count`, optional `service_history_score` (0–1), `verified_service_count`, `accident_history`, `fuel_type`, `market_reference_price`, `allow_benchmark_preview` (default `false` — keep `false` in production!).

**Response highlights:** While trained on `synthetic_benchmark`, default calls return `estimate_supported: false`, `predicted_resale_value: null`, and `reason_unsupported`. Only with verified production market data (or explicit QA `allow_benchmark_preview: true`) does it return `predicted_resale_value`, `uncertainty_interval_80`, and `currency: "INR"`.

### 8. Predictive Maintenance — `POST /api/v1/maintenance/predict`
Used by: **Customer Module & Workshop Admin Module**

**Request:** `vehicle_type`, `vehicle_age_years`, `km_driven`, `km_since_last_service`, `days_since_last_service`, optional `past_issue_count`, `overdue_service_count`, `battery_age_months`, `brake_wear_pct`, `tire_age_months`, `avg_monthly_km`.

**Response highlights:** `recommended_action`, `rule_based_service_checks[]` (transparent threshold alerts), `ml_risk_estimate` (`probability_next_30d`, `risk_level`, `is_production_ready`, `data_source`, `holdout_metrics`), `explanation[]`, `warnings[]`.
