# Model Evaluation Report (Computed Results)

> **HONESTY DISCLAIMER:** Every number below was copied verbatim from actual scikit-learn evaluation runs saved in `ai_ml/artifacts/reports/*.json` on **`2026-12-22`**. All three ML models are currently trained on **`synthetic_benchmark`** data (`is_production_ready = false`). **Do NOT quote these metrics as real-world GearBeacon production accuracy.** In strict production mode (`AI_ML_PRODUCTION_MODELS_ENABLED=true` or `AI_ML_ENV=production`), all three synthetic ML outputs are blocked.

---

## 1. Workshop Capacity Prediction (`capacity-ml-1.0.0`)

- **Data source:** `synthetic_benchmark` (`1,296` train rows / `328` test rows)
- **Split:** Strict chronological time split (`2025-10-15..2026-09-03` → `2026-09-04..2026-11-24`) + 5-fold `TimeSeriesSplit` CV inside train
- **Selection criterion:** `chronological_holdout_mae`
- **Selected Model:** **`ridge_regression`**

| Model | 5-Fold TimeSeries CV MAE Mean ± Std | Holdout MAE | Holdout RMSE | Holdout R² | Holdout MAPE (%) |
|---|---:|---:|---:|---:|---:|
| `rolling_7d_baseline` (naive heuristic) | — | 3.8476 | 4.8892 | 0.3605 | 33.90 |
| **`ridge_regression` (selected)** | 4.4177 ± 1.2818 | **3.2550** | **4.2185** | **0.5239** | **26.75** |
| `random_forest` | **3.5293 ± 0.3964** | 3.4970 | 4.4153 | 0.4785 | 30.54 |
| `hist_gradient_boosting` | 3.7191 ± 0.3855 | 3.5382 | 4.6404 | 0.4240 | 29.85 |

**Top Standardized Ridge Coefficients (`|coef|` share):** `workshop_capacity` (`+3.056`, `25.57%`), `is_weekend` (`+1.3652`, `11.42%`), `month_cos` (`-1.3274`, `11.11%`), `dow_sin` (`-1.0115`, `8.46%`), `dow_cos` (`-1.0113`, `8.46%`), `is_holiday` (`-0.6237`, `5.22%`).

**Empirical Residual Intervals (holdout):**
- 80% interval offsets: `[-4.085, +6.486]` bookings
- 95% interval offsets: `[-6.775, +9.433]` bookings
- Residual std: `4.074` bookings

**Notable Insight / Limitation:** Although `ridge_regression` achieved the lowest single chronological holdout MAE (`3.255`), `random_forest` showed lower and more stable `TimeSeriesSplit` CV MAE (`3.5293 ± 0.3964` vs `4.4177 ± 1.2818`), likely because early folds have fewer workshops/months for linear seasonal fitting. Re-evaluate both on real multi-workshop history before production rollout.

---

## 2. Vehicle Resale Value Prediction (`resale-ml-1.0.0`)

- **Data source:** `synthetic_benchmark` (`960` train rows / `240` test rows, INR scale, `reference_year = 2026` derived dynamically at train time)
- **Split:** 80/20 holdout + 5-fold CV
- **Selection criterion:** **`cv_5fold_mae_mean`** (prevents selection overfitting to a single holdout split)
- **Selected Model:** **`ridge_log_target`**
- **API Gate Status:** **BLOCKED by default (`blocked_unverified_data`)**, and previews are **strictly blocked (`blocked_non_production_model`)** whenever `AI_ML_PRODUCTION_MODELS_ENABLED=true` or `AI_ML_ENV=production`.

| Model | 5-Fold CV MAE Mean ± Std | Holdout MAE | Holdout RMSE | Holdout R² | Holdout MAPE (%) |
|---|---:|---:|---:|---:|---:|
| `dummy_median_baseline` | 219,530.78 ± 18,191.76 | 211,998.64 | 311,071.55 | -0.1209 | 232.21 |
| **`ridge_log_target` (selected)** | **25,028.27 ± 3,164.53** | 26,711.01 | 44,307.09 | 0.9773 | 11.95 |
| `random_forest_log_target` | 42,370.00 ± 5,809.85 | 41,034.54 | 76,623.83 | 0.9320 | 14.53 |
| `gradient_boosting_log_target` | 25,293.63 ± 2,872.03 | 21,785.21 | 39,590.02 | 0.9818 | 9.25 |

**Relative Error Band (80% holdout):** `[-17.15%, +19.26%]`

**Limitations:** Because the synthetic generator follows smooth depreciation curves, high R² (`0.9773`) is **expected on synthetic data** and does NOT imply real-market accuracy.

---

## 3. Predictive Maintenance (`maintenance-hybrid-1.0.0`)

- **Data source:** `synthetic_benchmark` (`1,280` train rows / `320` test rows; `40.0%` positive rate)
- **Split:** Stratified 80/20 holdout + 5-fold stratified CV
- **Selection criterion:** **`cv_5fold_roc_auc_mean`**
- **Selected Model:** **`logistic_regression`**

| Model | 5-Fold CV ROC-AUC Mean ± Std | Holdout ROC-AUC | PR-AUC | F1 | Precision | Recall | Brier Score |
|---|---:|---:|---:|---:|---:|---:|---:|
| `dummy_stratified_baseline` | 0.5000 ± 0.0000 | 0.5000 | 0.4000 | 0.0000 | 0.0000 | 0.0000 | 0.2400 |
| **`logistic_regression` (selected)** | **0.7998 ± 0.0213** | **0.8073** | **0.7291** | **0.6457** | **0.6508** | **0.6406** | **0.1744** |
| `random_forest` | 0.7880 ± 0.0212 | 0.7859 | 0.7038 | 0.6034 | 0.6731 | 0.5469 | 0.1847 |
| `gradient_boosting` | 0.7787 ± 0.0255 | 0.8032 | 0.7217 | 0.6116 | 0.6491 | 0.5781 | 0.1781 |

**Top Standardized Logistic Coefficients (`|coef|` share):** `cat__vehicle_type_commercial` (`-0.8059`, `15.23%`), `num__km_since_last_service` (`+0.6904`, `13.05%`), `cat__vehicle_type_two_wheeler` (`+0.6810`, `12.87%`), `num__vehicle_age_years` (`+0.6350`, `12.00%`), `num__past_issue_count` (`+0.4868`, `9.20%`), `num__days_since_last_service` (`+0.4471`, `8.45%`), `num__brake_wear_pct` (`+0.4153`, `7.85%`).

**Limitations:** Advisory only; does not replace physical inspection or OEM diagnostics. In strict production mode, ML probability is withheld until trained on real fleet service logs, while transparent rule-based interval checks remain active.

---

## 4. Non-ML Features Validation

Features 1 (Workshop Matching), 2 (Best Value), 5 (Customer Preference Learning), and 6 (Workshop Reliability) are deterministic/statistical algorithms validated via unit and API tests (**31/31 total tests passing**).
