"""Feature 3: Workshop Capacity Prediction Service.

Algorithm type: trained_ml_model (loaded from joblib bundle produced by train_capacity.py).
Recursively forecasts future daily booking workload, capacity utilization (%), high-demand
periods, vehicle-wise demand breakdown, and recommended bay allocation per vehicle category.
Includes empirical 80% and 95% prediction intervals computed from holdout residuals.
"""

from __future__ import annotations

from datetime import date, timedelta
from functools import lru_cache
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd

from ai_ml.config import MODEL_VERSIONS, MODELS_DIR, VEHICLE_CATEGORIES, settings

MODEL_PATH = MODELS_DIR / "capacity_predictor.joblib"


@lru_cache(maxsize=1)
def _load_bundle() -> Optional[Dict[str, Any]]:
    if not MODEL_PATH.exists():
        return None
    return joblib.load(MODEL_PATH)


def clear_model_cache() -> None:
    """Clear cached joblib bundle (useful after retraining or during tests)."""
    _load_bundle.cache_clear()


def _demand_level(utilization_pct: float) -> str:
    if utilization_pct >= 90.0:
        return "peak"
    if utilization_pct >= 72.0:
        return "high"
    if utilization_pct >= 45.0:
        return "moderate"
    return "low"


def _allocate_capacity(total_capacity: int, mix: Dict[str, float]) -> Dict[str, int]:
    """Allocate integer workshop bays proportionally to vehicle demand mix (largest remainder)."""
    if total_capacity <= 0:
        return {c: 0 for c in VEHICLE_CATEGORIES}
    raw = {c: max(0.0, float(mix.get(c, 0.0))) * total_capacity for c in VEHICLE_CATEGORIES}
    floors = {c: int(np.floor(v)) for c, v in raw.items()}
    remainder = total_capacity - sum(floors.values())
    order = sorted(VEHICLE_CATEGORIES, key=lambda c: (raw[c] - floors[c]), reverse=True)
    for c in order[: max(0, remainder)]:
        floors[c] += 1
    return floors


def predict_workshop_capacity(
    workshop_id: str,
    workshop_capacity: int,
    horizon_days: int = 7,
    start_date: Optional[str] = None,
    recent_daily_bookings: Optional[List[int]] = None,
    holiday_dates: Optional[List[str]] = None,
    promotion_dates: Optional[List[str]] = None,
    custom_vehicle_mix: Optional[Dict[str, float]] = None,
) -> Dict[str, Any]:
    """Predict future workload, high-demand days, and recommended vehicle-wise bay allocation."""
    bundle = _load_bundle()
    if bundle is None or bundle.get("estimator") is None:
        return {
            "workshop_id": workshop_id,
            "model_version": MODEL_VERSIONS["capacity_prediction"],
            "selected_model": None,
            "algorithm_type": "trained_ml_model",
            "prediction_mode": "unavailable",
            "available": False,
            "is_production_ready": False,
            "data_source": "none",
            "horizon_days": 0,
            "average_utilization_pct": None,
            "high_demand_dates": [],
            "average_vehicle_wise_demand": {},
            "vehicle_mix_used": {},
            "recommended_capacity_allocation": {},
            "forecasts": [],
            "holdout_metrics": None,
            "reason_unavailable": "Capacity prediction model artifact not found.",
            "explanation": [],
            "warnings": ["Capacity prediction model artifact not found. Run python -m ai_ml.scripts.train_all."],
        }

    est = bundle["estimator"]
    feature_cols: List[str] = bundle["feature_columns"]
    rq = bundle["residual_quantiles"]
    data_source = bundle.get("data_source", "unknown")
    is_prod_ready = bool(bundle.get("is_production_ready", False))

    # Strict production enforcement: never emit synthetic/undertrained forecasts in production mode
    if not is_prod_ready and settings.strict_production_mode:
        return {
            "workshop_id": workshop_id,
            "model_version": bundle["model_version"],
            "selected_model": bundle.get("model_name"),
            "algorithm_type": "trained_ml_model",
            "prediction_mode": "blocked_non_production_model",
            "available": False,
            "is_production_ready": False,
            "data_source": data_source,
            "horizon_days": 0,
            "average_utilization_pct": None,
            "high_demand_dates": [],
            "average_vehicle_wise_demand": {},
            "vehicle_mix_used": {},
            "recommended_capacity_allocation": {},
            "forecasts": [],
            "holdout_metrics": bundle.get("metrics_holdout"),
            "reason_unavailable": (
                f"Production model enforcement is active (AI_ML_PRODUCTION_MODELS_ENABLED=true or AI_ML_ENV=production), "
                f"and the loaded capacity model uses '{data_source}' data (not production-ready)."
            ),
            "explanation": [
                "Synthetic/undertrained capacity forecast withheld to prevent non-production predictions from reaching end users."
            ],
            "warnings": [
                "Retrain on verified historical workshop bookings (>=180 rows) with --data-source production_export."
            ],
        }

    prediction_mode = "production_ml" if is_prod_ready else "synthetic_benchmark_only"
    warnings: List[str] = []
    if not is_prod_ready:
        warnings.append(
            f"NON-PRODUCTION BENCHMARK OUTPUT: Model trained on '{data_source}' data for development/testing only. "
            "Retrain on real workshop history before operational reliance."
        )

    # Historical daily booking buffer for strictly past-looking lag features
    if recent_daily_bookings and len(recent_daily_bookings) >= 1:
        history = [float(max(0, x)) for x in recent_daily_bookings]
        if len(history) < 14:
            pad_val = float(np.mean(history))
            warnings.append(
                f"Only {len(history)} day(s) of recent bookings supplied; padded earlier lags with historical mean ({pad_val:.1f})."
            )
            history = [pad_val] * (14 - len(history)) + history
    else:
        # Neutral cold-start estimate at 55% baseline utilization when no history supplied
        cold_val = max(1.0, round(workshop_capacity * 0.55, 1))
        history = [cold_val] * 14
        warnings.append(
            "No recent_daily_bookings supplied; initialized lag buffer with neutral 55% utilization assumption (low confidence)."
        )

    # Vehicle mix profile
    mix_profiles: Dict[str, Dict[str, float]] = bundle.get("vehicle_mix_profiles", {})
    if custom_vehicle_mix:
        s = sum(max(0.0, float(custom_vehicle_mix.get(c, 0.0))) for c in VEHICLE_CATEGORIES)
        if s > 0:
            mix = {c: max(0.0, float(custom_vehicle_mix.get(c, 0.0))) / s for c in VEHICLE_CATEGORIES}
        else:
            mix = mix_profiles.get(workshop_id, mix_profiles.get("__default__", {c: 0.25 for c in VEHICLE_CATEGORIES}))
    else:
        mix = mix_profiles.get(workshop_id, mix_profiles.get("__default__", {c: 0.25 for c in VEHICLE_CATEGORIES}))

    start_dt = date.fromisoformat(start_date) if start_date else (date.today() + timedelta(days=1))
    holiday_set = set(holiday_dates or [])
    promo_set = set(promotion_dates or [])
    cap = max(1, int(workshop_capacity))

    forecasts: List[Dict[str, Any]] = []
    high_demand_dates: List[str] = []
    avg_vehicle_demand: Dict[str, float] = {c: 0.0 for c in VEHICLE_CATEGORIES}

    for step in range(max(1, min(30, int(horizon_days)))):
        cur_dt = start_dt + timedelta(days=step)
        iso = cur_dt.isoformat()
        dow = cur_dt.weekday()
        month = cur_dt.month
        week_of_year = int(cur_dt.isocalendar().week)

        row = {
            "workshop_capacity": cap,
            "is_holiday": int(iso in holiday_set),
            "promotion_active": int(iso in promo_set),
            "day_of_week": dow,
            "is_weekend": int(dow >= 5),
            "month": month,
            "day_of_month": cur_dt.day,
            "week_of_year": week_of_year,
            "dow_sin": float(np.sin(2.0 * np.pi * dow / 7.0)),
            "dow_cos": float(np.cos(2.0 * np.pi * dow / 7.0)),
            "month_sin": float(np.sin(2.0 * np.pi * month / 12.0)),
            "month_cos": float(np.cos(2.0 * np.pi * month / 12.0)),
            "lag_1": history[-1],
            "lag_7": history[-7],
            "lag_14": history[-14],
            "rolling_mean_7": float(np.mean(history[-7:])),
            "rolling_std_7": float(np.std(history[-7:], ddof=1)) if len(history[-7:]) >= 2 else 0.0,
            "rolling_mean_14": float(np.mean(history[-14:])),
        }

        X_row = pd.DataFrame([row], columns=feature_cols)
        pred_bookings = float(max(0.0, est.predict(X_row)[0]))

        # Uncertainty grows slightly across multi-step recursive horizon
        horizon_scale = 1.0 + 0.05 * step
        p80_lo = max(0.0, pred_bookings + rq["q10"] * horizon_scale)
        p80_hi = max(p80_lo, pred_bookings + rq["q90"] * horizon_scale)
        p95_lo = max(0.0, pred_bookings + rq["q025"] * horizon_scale)
        p95_hi = max(p95_lo, pred_bookings + rq["q975"] * horizon_scale)

        util_pct = round((pred_bookings / cap) * 100.0, 1)
        level = _demand_level(util_pct)
        if level in ("high", "peak"):
            high_demand_dates.append(iso)

        v_demand = {c: round(pred_bookings * mix.get(c, 0.0), 2) for c in VEHICLE_CATEGORIES}
        for c in VEHICLE_CATEGORIES:
            avg_vehicle_demand[c] += v_demand[c]

        forecasts.append(
            {
                "date": iso,
                "day_name": cur_dt.strftime("%A"),
                "is_weekend": bool(dow >= 5),
                "is_holiday": bool(iso in holiday_set),
                "predicted_bookings": round(pred_bookings, 2),
                "predicted_utilization_pct": util_pct,
                "demand_level": level,
                "uncertainty_interval_80": [round(p80_lo, 2), round(p80_hi, 2)],
                "uncertainty_interval_95": [round(p95_lo, 2), round(p95_hi, 2)],
                "vehicle_wise_demand": v_demand,
                "over_capacity_risk": util_pct >= 95.0,
            }
        )

        # Append prediction recursively for next-day lags
        history.append(pred_bookings)

    n_days = len(forecasts)
    avg_daily = {c: round(v / max(n_days, 1), 2) for c, v in avg_vehicle_demand.items()}
    recommended_alloc = _allocate_capacity(cap, mix)
    avg_util = round(sum(f["predicted_utilization_pct"] for f in forecasts) / max(n_days, 1), 1)
    peak_day = max(forecasts, key=lambda f: f["predicted_utilization_pct"]) if forecasts else None

    explanations: List[str] = [
        f"Forecast generated by trained '{bundle['model_name']}' model (holdout MAE: {bundle['metrics_holdout']['mae']}).",
        f"Average predicted utilization over next {n_days} day(s): {avg_util}%.",
    ]
    if peak_day:
        explanations.append(
            f"Peak expected day: {peak_day['date']} ({peak_day['day_name']}) at {peak_day['predicted_utilization_pct']}% utilization."
        )
    if high_demand_dates:
        explanations.append(
            f"{len(high_demand_dates)} high/peak-demand period(s) detected; consider temporary bay or staff reallocation."
        )

    return {
        "workshop_id": workshop_id,
        "model_version": bundle["model_version"],
        "selected_model": bundle["model_name"],
        "algorithm_type": "trained_ml_model",
        "prediction_mode": prediction_mode,
        "available": True,
        "is_production_ready": is_prod_ready,
        "data_source": data_source,
        "horizon_days": n_days,
        "average_utilization_pct": avg_util,
        "high_demand_dates": high_demand_dates,
        "average_vehicle_wise_demand": avg_daily,
        "vehicle_mix_used": {c: round(mix.get(c, 0.0), 4) for c in VEHICLE_CATEGORIES},
        "recommended_capacity_allocation": recommended_alloc,
        "forecasts": forecasts,
        "holdout_metrics": bundle["metrics_holdout"],
        "explanation": explanations,
        "warnings": warnings,
    }
