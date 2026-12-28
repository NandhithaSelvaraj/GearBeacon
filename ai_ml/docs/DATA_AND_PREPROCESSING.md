# Data Schemas, Data Quality & Preprocessing

## Provenance Notice

The repository currently has no real MongoDB production exports yet. Therefore, reproducible **synthetic benchmark datasets** (`ai_ml/data/synthetic/*_synthetic_benchmark.csv`) were created **solely** to verify preprocessing, feature engineering, model comparison, serialization, and API serving end-to-end. They are explicitly tagged `data_source = "synthetic_benchmark"` and `is_production_ready = false`.

## Dataset Specifications & Observed Data Quality

All checks below were computed by `ai_ml/ml/data_quality.py` and recorded in `ai_ml/artifacts/reports/*.json`.

### 1. Workshop Capacity Dataset (`capacity_synthetic_benchmark.csv`)
- **Rows / Columns:** 1,680 rows × 11 columns (4 workshops × 420 days, `2025-10-01` onward)
- **Target:** `total_bookings` (min `1.0`, max `34.0`, mean `13.58`, std `6.15`)
- **Duplicates:** `0` | **Missing values:** `0` | **Negative violations:** `0` | **PII check:** Passed
- **Feature Engineering (Zero Leakage):**
  - Strictly past-looking lags per workshop: `lag_1`, `lag_7`, `lag_14`
  - `rolling_mean_7`, `rolling_std_7`, `rolling_mean_14` computed using `.shift(1)` **before** `.rolling()` so the target day never leaks into its own features
  - Cyclical calendar encodings: `dow_sin`, `dow_cos`, `month_sin`, `month_cos`, `day_of_week`, `is_weekend`, `month`, `day_of_month`, `week_of_year`, `is_holiday`, `promotion_active`
- **Split Strategy:** Strict chronological split (`2025-10-15`..`2026-09-03` train: 1,296 rows; `2026-09-04`..`2026-11-24` test: 328 rows).

### 2. Vehicle Resale Dataset (`resale_synthetic_benchmark.csv`)
- **Rows / Columns:** 1,200 rows × 13 columns
- **Target:** `resale_price` in INR (min `10,560.00`, max `1,863,320.51`, mean `286,575.16`, std `312,417.87`)
- **Duplicates:** `0` | **Negative violations:** `0` | **PII check:** Passed
- **Missing Values (intentionally injected to validate imputation):**
  - `service_history_score`: 31 missing (`2.58%`) → imputed with training median
  - `fuel_type`: 29 missing (`2.42%`) → imputed with most frequent category
- **IQR Outliers (retained as realistic skew across vehicle categories):**
  - `km_driven`: 66 (`5.5%`), `owner_count`: 53 (`4.42%`), `service_history_score`: 7 (`0.6%`), `resale_price`: 55 (`4.58%`)
- **Preprocessing:** `ColumnTransformer` with `SimpleImputer`, `OneHotEncoder(handle_unknown="ignore")`, `StandardScaler`, and log-target transform (`np.log1p` / `np.expm1`) inside `TransformedTargetRegressor`.
- **Split Strategy:** 80/20 holdout (960 train / 240 test) + 5-fold cross-validation.

### 3. Predictive Maintenance Dataset (`maintenance_synthetic_benchmark.csv`)
- **Rows / Columns:** 1,600 rows × 12 columns
- **Target:** `needs_maintenance_next_30d` (class `0`: 960, class `1`: 640 → `40.0%` positive rate)
- **Duplicates:** `0` | **Negative violations:** `0` | **PII check:** Passed
- **Missing Values:**
  - `brake_wear_pct`: 60 missing (`3.75%`) → median imputation
  - `tire_age_months`: 64 missing (`4.0%`) → median imputation
- **Preprocessing:** `SimpleImputer` + `OneHotEncoder(handle_unknown="ignore")` + `StandardScaler`.
- **Split Strategy:** Stratified 80/20 holdout (1,280 train / 320 test) + 5-fold stratified cross-validation.

## Minimum Real-Data Requirements Before Production

| Pipeline | Minimum Rows | Recommended Extra Columns in Real Exports |
|---|---|---|
| Capacity Prediction | `>= 180` | Regional holiday flags, unplanned workshop closure flags, bay maintenance downtime |
| Resale Value | `>= 200` (prefer `2,000+`) | Verified regional city/tier, trim/variant, real closed transaction prices (not asking prices) |
| Predictive Maintenance | `>= 200` (prefer `2,000+`) | Part-level failure logs, oil/coolant age, OBD-II fault codes, actual repair date |

## Privacy & Security Controls

1. `ai_ml/ml/preprocessing.py::assert_no_pii_columns()` blocks training on datasets containing PII columns.
2. `ai_ml/app/main.py` middleware rejects API requests containing customer PII fields (`400 pii_not_allowed`).
3. Customer preference learning requires `consent_granted: true` and uses opaque `customer_ref` identifiers only.
