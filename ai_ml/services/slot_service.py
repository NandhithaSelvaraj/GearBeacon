"""Feature 4: Demand-Based Slot Recommendation (Hybrid ML + Rule-Based).

Algorithm type: hybrid_ml_and_rule_based.
Combines Feature 3's predicted daily workload/utilization with real-time slot capacity,
vehicle-category bay availability, and customer time-window preferences to rank the best
appointment slots and reduce workshop congestion and customer wait time.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from ai_ml.config import MODEL_VERSIONS
from ai_ml.services.capacity_service import predict_workshop_capacity

ALGORITHM_TYPE = "hybrid_ml_and_rule_based"


def _infer_window(start_time: str) -> str:
    """Map HH:MM start time to morning / afternoon / evening."""
    try:
        hour = int(start_time.split(":")[0])
    except (ValueError, IndexError):
        return "morning"
    if hour < 12:
        return "morning"
    if hour < 16:
        return "afternoon"
    return "evening"


def recommend_booking_slots(
    workshop_id: str,
    workshop_capacity: int,
    vehicle_category: str,
    candidate_slots: List[Dict[str, Any]],
    preferred_time_window: Optional[str] = None,
    urgency: str = "normal",
    recent_daily_bookings: Optional[List[int]] = None,
    top_n: int = 5,
) -> Dict[str, Any]:
    """Rank available booking slots by predicted demand headroom, capacity, and preference fit."""
    if not candidate_slots:
        return {
            "workshop_id": workshop_id,
            "vehicle_category": vehicle_category,
            "model_version": MODEL_VERSIONS["slot_recommendation"],
            "algorithm_type": ALGORITHM_TYPE,
            "prediction_mode": "unavailable",
            "capacity_model_available": False,
            "capacity_model_data_source": "none",
            "is_production_ready": False,
            "urgency_mode": urgency.strip().lower(),
            "skipped_full_slots": 0,
            "recommendations": [],
            "warnings": ["No candidate booking slots provided."],
        }

    # Determine unique dates to query Feature 3's demand forecast once
    dates = sorted({str(s["date"]) for s in candidate_slots})
    min_dt = datetime.fromisoformat(dates[0]).date()
    max_dt = datetime.fromisoformat(dates[-1]).date()
    span_days = (max_dt - min_dt).days + 1
    horizon = max(1, min(30, span_days))

    forecast_resp = predict_workshop_capacity(
        workshop_id=workshop_id,
        workshop_capacity=workshop_capacity,
        horizon_days=horizon,
        start_date=min_dt.isoformat(),
        recent_daily_bookings=recent_daily_bookings,
    )
    cap_available = bool(forecast_resp.get("available", False))
    forecast_by_date = {f["date"]: f for f in forecast_resp.get("forecasts", [])} if cap_available else {}

    urgency_key = urgency.strip().lower()
    pref_window = preferred_time_window.strip().lower() if preferred_time_window else None

    # Adjust scoring emphasis for urgent requests vs flexible routine service
    if urgency_key == "high":
        w_earliest, w_demand, w_bay, w_pref = 0.45, 0.25, 0.20, 0.10
    else:
        w_earliest, w_demand, w_bay, w_pref = 0.15, 0.40, 0.25, 0.20

    ranked: List[Dict[str, Any]] = []
    skipped_full = 0
    slots_without_forecast = 0

    for idx, s in enumerate(candidate_slots):
        cap = max(0, int(s.get("slot_capacity", 0)))
        booked = max(0, int(s.get("booked_count", 0)))
        remaining = max(0, cap - booked)
        if remaining == 0:
            skipped_full += 1
            continue

        s_date = str(s["date"])
        s_start = str(s["start_time"])
        s_end = str(s.get("end_time") or s_start)
        s_window = str(s.get("time_window") or _infer_window(s_start)).strip().lower()

        slot_util = (booked / cap) if cap > 0 else 1.0
        day_fc = forecast_by_date.get(s_date)
        if day_fc:
            pred_day_util = day_fc["predicted_utilization_pct"] / 100.0
            demand_level = day_fc["demand_level"]
            combined_load = 0.55 * slot_util + 0.45 * min(1.0, pred_day_util)
        else:
            slots_without_forecast += 1
            pred_day_util = None
            demand_level = "unavailable"
            # When ML forecast is unavailable, score strictly on live slot utilization (no fake forecast!)
            combined_load = slot_util

        demand_score = max(0.0, 1.0 - combined_load)
        bay_score = min(1.0, remaining / max(1.0, cap * 0.5))

        # Earliest-date bonus
        dt_obj = datetime.fromisoformat(s_date).date()
        days_away = max(0, (dt_obj - min_dt).days)
        earliest_score = max(0.0, 1.0 - days_away / max(7.0, float(horizon)))

        if pref_window:
            pref_score = 1.0 if s_window == pref_window else 0.35
        else:
            pref_score = 0.75

        score = (
            w_demand * demand_score
            + w_bay * bay_score
            + w_earliest * earliest_score
            + w_pref * pref_score
        ) * 100.0

        reasons: List[str] = []
        if day_fc and pred_day_util is not None:
            if pred_day_util <= 0.55:
                reasons.append(f"Low predicted workshop demand ({day_fc['predicted_utilization_pct']}% utilization).")
            elif pred_day_util >= 0.78:
                reasons.append(f"Busy day forecasted ({day_fc['predicted_utilization_pct']}% utilization); book early.")
            else:
                reasons.append(f"Moderate predicted demand ({day_fc['predicted_utilization_pct']}% utilization).")
        else:
            reasons.append("Demand forecast unavailable for this date; ranked using real-time slot capacity only.")
        reasons.append(f"{remaining} of {cap} bay slot(s) currently open for {vehicle_category}.")
        if pref_window and s_window == pref_window:
            reasons.append(f"Matches preferred {pref_window} time window.")

        estimated_wait_min = int(round(10 + 45 * combined_load))

        ranked.append(
            {
                "slot_id": str(s.get("slot_id") or f"{s_date}_{s_start}_{idx}"),
                "date": s_date,
                "start_time": s_start,
                "end_time": s_end,
                "time_window": s_window,
                "recommendation_score": round(max(0.0, min(100.0, score)), 2),
                "remaining_capacity": remaining,
                "slot_utilization_pct": round(slot_util * 100.0, 1),
                "predicted_daily_utilization_pct": day_fc["predicted_utilization_pct"] if day_fc else None,
                "predicted_demand_level": demand_level,
                "estimated_check_in_wait_minutes": estimated_wait_min,
                "explanation": reasons,
            }
        )

    ranked.sort(key=lambda r: (-r["recommendation_score"], r["date"], r["start_time"]))
    warnings = list(forecast_resp.get("warnings", []))
    if span_days > 30 and cap_available:
        warnings.append(
            f"Candidate slot span ({span_days} days) exceeds the 30-day capacity forecast horizon; "
            f"{slots_without_forecast} slot(s) were scored using live slot capacity only."
        )
    if not ranked:
        warnings.append("All candidate slots are currently full.")

    if not cap_available:
        prediction_mode = "rule_based_live_capacity_only"
    elif forecast_resp.get("is_production_ready"):
        prediction_mode = "production_hybrid"
    else:
        prediction_mode = "synthetic_benchmark_hybrid"

    return {
        "workshop_id": workshop_id,
        "vehicle_category": vehicle_category,
        "model_version": MODEL_VERSIONS["slot_recommendation"],
        "algorithm_type": ALGORITHM_TYPE,
        "prediction_mode": prediction_mode,
        "capacity_model_available": cap_available,
        "capacity_model_data_source": forecast_resp.get("data_source", "none"),
        "is_production_ready": bool(forecast_resp.get("is_production_ready", False)),
        "urgency_mode": urgency_key,
        "skipped_full_slots": skipped_full,
        "recommendations": ranked[: max(1, int(top_n))],
        "warnings": warnings,
    }
