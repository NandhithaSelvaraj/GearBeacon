"""Feature 8: Predictive Maintenance Service (Rule-Based Intervals + Exploratory ML).

Algorithm type: exploratory_hybrid_ml_and_rules.
Clearly separates:
1. Transparent rule-based interval checks (km/days/brake/battery/tire thresholds).
2. Exploratory ML classification probability for maintenance need in the next 30 days,
   explicitly labeled `synthetic_benchmark` until trained on real fleet service logs.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd

from ai_ml.config import MODEL_VERSIONS, MODELS_DIR, settings

MODEL_PATH = MODELS_DIR / "maintenance_predictor.joblib"

STANDARD_SERVICE_INTERVALS_KM: Dict[str, int] = {
    "two_wheeler": 4000,
    "car": 10000,
    "commercial": 15000,
    "other": 8000,
}


@lru_cache(maxsize=1)
def _load_bundle() -> Optional[Dict[str, Any]]:
    if not MODEL_PATH.exists():
        return None
    return joblib.load(MODEL_PATH)


def clear_model_cache() -> None:
    _load_bundle.cache_clear()


def _rule_based_checks(payload: Dict[str, Any]) -> List[Dict[str, Any]]:
    v_type = str(payload["vehicle_type"]).strip().lower()
    interval_km = STANDARD_SERVICE_INTERVALS_KM.get(v_type, 8000)
    km_since = float(payload["km_since_last_service"])
    days_since = int(payload["days_since_last_service"])
    overdue_cnt = int(payload.get("overdue_service_count", 0))
    brake_wear = payload.get("brake_wear_pct")
    battery_age = payload.get("battery_age_months")
    tire_age = payload.get("tire_age_months")

    checks: List[Dict[str, Any]] = []

    km_ratio = km_since / interval_km
    if km_ratio >= 1.0:
        checks.append(
            {
                "component": "periodic_service_km",
                "severity": "high",
                "message": f"Exceeded typical {interval_km:,} km interval ({int(km_since):,} km since last service).",
            }
        )
    elif km_ratio >= 0.85:
        checks.append(
            {
                "component": "periodic_service_km",
                "severity": "medium",
                "message": f"Approaching {interval_km:,} km service interval ({km_ratio * 100:.0f}% used).",
            }
        )

    if days_since >= 365:
        checks.append(
            {
                "component": "periodic_service_time",
                "severity": "high",
                "message": f"Over 12 months ({days_since} days) since last recorded service.",
            }
        )
    elif days_since >= 240:
        checks.append(
            {
                "component": "periodic_service_time",
                "severity": "medium",
                "message": f"{days_since} days since last service; schedule an upcoming inspection.",
            }
        )

    if overdue_cnt >= 1:
        checks.append(
            {
                "component": "overdue_history",
                "severity": "high" if overdue_cnt >= 2 else "medium",
                "message": f"{overdue_cnt} overdue service event(s) in vehicle history.",
            }
        )

    if brake_wear is not None and float(brake_wear) >= 75.0:
        checks.append(
            {
                "component": "brakes",
                "severity": "high" if float(brake_wear) >= 88.0 else "medium",
                "message": f"Brake wear reported at {float(brake_wear):.0f}%; inspect brake pads/discs.",
            }
        )

    if battery_age is not None and int(battery_age) >= 36:
        checks.append(
            {
                "component": "battery",
                "severity": "medium",
                "message": f"Battery age is {int(battery_age)} months; run a voltage/health load test.",
            }
        )

    if tire_age is not None and int(tire_age) >= 48:
        checks.append(
            {
                "component": "tires",
                "severity": "medium",
                "message": f"Tires are {int(tire_age)} months old; check tread depth and sidewall condition.",
            }
        )

    return checks


def predict_maintenance_need(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Combine rule-based maintenance checks with exploratory ML 30-day risk probability."""
    rule_checks = _rule_based_checks(payload)
    bundle = _load_bundle()

    ml_section: Dict[str, Any]
    warnings: List[str] = [
        "Advisory only: does not replace a certified mechanic inspection or OEM diagnostic scan."
    ]

    if bundle is None or bundle.get("estimator") is None:
        ml_section = {
            "available": False,
            "selected_model": None,
            "prediction_mode": "unavailable",
            "is_production_ready": False,
            "data_source": "none",
            "probability_next_30d": None,
            "risk_level": "unknown",
            "holdout_metrics": None,
            "reason_unavailable": "Exploratory ML maintenance model artifact missing.",
        }
        warnings.append("Exploratory ML maintenance model artifact missing; returned rule-based checks only.")
    elif not bool(bundle.get("is_production_ready", False)) and settings.strict_production_mode:
        data_source = str(bundle.get("data_source", "unknown"))
        ml_section = {
            "available": False,
            "selected_model": bundle.get("model_name"),
            "prediction_mode": "blocked_non_production_model",
            "is_production_ready": False,
            "data_source": data_source,
            "probability_next_30d": None,
            "risk_level": "unavailable",
            "holdout_metrics": bundle.get("metrics_holdout"),
            "reason_unavailable": (
                f"Production model enforcement is active and loaded maintenance model uses '{data_source}' data."
            ),
        }
        warnings.append(
            "ML risk probability withheld in strict production mode (model trained on non-production data); "
            "returned transparent rule-based interval checks only."
        )
    else:
        data_source = str(bundle.get("data_source", "unknown"))
        is_prod_ready = bool(bundle.get("is_production_ready", False))
        if not is_prod_ready:
            warnings.append(
                f"NON-PRODUCTION BENCHMARK OUTPUT: ML probability comes from an exploratory model trained on '{data_source}' data. "
                "Real fleet service logs are required before operational reliance."
            )

        age_years = float(payload["vehicle_age_years"])
        km_driven = float(payload["km_driven"])
        avg_monthly = payload.get("avg_monthly_km")
        if avg_monthly is None:
            avg_monthly = km_driven / max(1.0, age_years * 12.0 + 6.0)

        row = {
            "vehicle_type": str(payload["vehicle_type"]).strip().lower(),
            "vehicle_age_years": age_years,
            "km_driven": km_driven,
            "km_since_last_service": float(payload["km_since_last_service"]),
            "days_since_last_service": float(payload["days_since_last_service"]),
            "past_issue_count": float(payload.get("past_issue_count", 0)),
            "overdue_service_count": float(payload.get("overdue_service_count", 0)),
            "battery_age_months": (
                float(payload["battery_age_months"]) if payload.get("battery_age_months") is not None else np.nan
            ),
            "brake_wear_pct": (
                float(payload["brake_wear_pct"]) if payload.get("brake_wear_pct") is not None else np.nan
            ),
            "tire_age_months": (
                float(payload["tire_age_months"]) if payload.get("tire_age_months") is not None else np.nan
            ),
            "avg_monthly_km": float(avg_monthly),
        }
        cols = bundle["categorical_columns"] + bundle["numeric_columns"]
        X_row = pd.DataFrame([row], columns=cols)
        prob = float(bundle["estimator"].predict_proba(X_row)[0, 1])

        if prob >= 0.70:
            risk = "high"
        elif prob >= 0.40:
            risk = "moderate"
        else:
            risk = "low"

        ml_section = {
            "available": True,
            "selected_model": bundle["model_name"],
            "prediction_mode": "production_ml" if is_prod_ready else "synthetic_benchmark_only",
            "is_production_ready": is_prod_ready,
            "data_source": data_source,
            "probability_next_30d": round(prob, 4),
            "risk_level": risk,
            "holdout_metrics": bundle["metrics_holdout"],
            "reason_unavailable": None,
        }

    # Recommended action derived transparently
    has_high_rule = any(c["severity"] == "high" for c in rule_checks)
    ml_risk = ml_section.get("risk_level")
    if has_high_rule or ml_risk == "high":
        recommended_action = "schedule_inspection_soon"
    elif rule_checks or ml_risk == "moderate":
        recommended_action = "monitor_and_plan_service"
    else:
        recommended_action = "routine_monitoring"

    explanation: List[str] = []
    if rule_checks:
        explanation.append(f"{len(rule_checks)} rule-based maintenance reminder(s) triggered.")
    else:
        explanation.append("No rule-based interval thresholds currently exceeded.")
    if ml_section.get("available"):
        explanation.append(
            f"Exploratory ML risk estimate ({ml_section['selected_model']}): "
            f"{ml_section['probability_next_30d'] * 100:.1f}% likelihood of maintenance need within 30 days ({ml_risk} risk)."
        )

    return {
        "model_version": MODEL_VERSIONS["predictive_maintenance"],
        "algorithm_type": "exploratory_hybrid_ml_and_rules",
        "recommended_action": recommended_action,
        "rule_based_service_checks": rule_checks,
        "ml_risk_estimate": ml_section,
        "explanation": explanation,
        "warnings": warnings,
    }
