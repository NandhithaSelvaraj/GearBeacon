"""Feature 5: Customer Preference Learning (Consent-Gated EMA / Shrinkage Model).

Algorithm type: statistical_ema_bayesian_update.
Privacy & Data Minimization:
- Strictly gated on `consent_granted == True`. If False, returns neutral defaults and
  performs zero profiling.
- Never reads or stores PII (emails, phones, addresses, names). Works purely on opaque
  `customer_ref` tokens and numeric behavioral outcomes from past bookings.
- Uses recency-weighted exponential moving average (EMA) blended with neutral priors
  (shrinkage proportional to effective sample size) so small histories remain stable.
"""

from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from ai_ml.config import MODEL_VERSIONS
from ai_ml.services.matching_service import DEFAULT_WEIGHTS

ALGORITHM_TYPE = "statistical_ema_bayesian_update"

PRIOR_PREFERENCE_WEIGHTS: Dict[str, float] = dict(DEFAULT_WEIGHTS)


def _parse_iso_dt(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def _recency_weight(booking_date: Optional[str], half_life_days: float, reference_now: datetime) -> float:
    dt = _parse_iso_dt(booking_date)
    if dt is None:
        return 1.0
    days_ago = max(0.0, (reference_now - dt).total_seconds() / 86400.0)
    return math.exp(-math.log(2.0) * (days_ago / max(1.0, half_life_days)))


def learn_customer_preferences(
    customer_ref: str,
    consent_granted: bool,
    booking_history: List[Dict[str, Any]],
    explicit_priorities: Optional[List[str]] = None,
    half_life_days: float = 120.0,
) -> Dict[str, Any]:
    """Infer personalized workshop-matching weights from consented behavioral history."""
    if not consent_granted:
        return {
            "customer_ref": customer_ref,
            "model_version": MODEL_VERSIONS["preference_learning"],
            "algorithm_type": ALGORITHM_TYPE,
            "consent_granted": False,
            "profile_updated": False,
            "confidence": {"level": "none", "effective_bookings": 0.0, "shrinkage_weight_history": 0.0},
            "learned_matching_weights": {k: round(v, 4) for k, v in PRIOR_PREFERENCE_WEIGHTS.items()},
            "behavioral_insights": {
                "pickup_preference_score": 0.5,
                "doorstep_preference_score": 0.5,
                "preferred_time_windows": [],
            },
            "explanation": [
                "Customer consent for preference learning was not granted; returned neutral default weights without profiling."
            ],
            "warnings": ["Consent required before behavioral preference learning can run."],
        }

    now = datetime.now(timezone.utc)
    total_w = 0.0
    price_pref_sum = 0.0
    dist_pref_sum = 0.0
    rating_pref_sum = 0.0
    avail_pref_sum = 0.0
    rel_pref_sum = 0.0
    pickup_sum = 0.0
    doorstep_sum = 0.0
    window_counts: Dict[str, float] = {}

    for b in booking_history:
        # Completed or positively rated bookings receive stronger weight
        status = str(b.get("status", "completed")).lower()
        if status == "cancelled":
            continue
        rw = _recency_weight(b.get("booking_date"), half_life_days, now)
        satisfaction = b.get("customer_rating")
        if satisfaction is not None:
            # Downweight selections that ended in poor satisfaction
            rw *= max(0.25, min(1.25, float(satisfaction) / 4.0))

        # Normalized behavioral signals compared to alternatives the customer saw (or defaults)
        chosen_price_pct = float(b.get("chosen_price_percentile", 0.5))  # 0=cheapest, 1=priciest
        chosen_dist_pct = float(b.get("chosen_distance_percentile", 0.5))  # 0=closest, 1=farthest
        chosen_rating = float(b.get("chosen_workshop_rating", 4.0))
        chosen_rel = float(b.get("chosen_reliability_score", 75.0))
        chosen_wait_hrs = float(b.get("lead_time_hours", 24.0))

        price_pref_sum += rw * (1.0 - max(0.0, min(1.0, chosen_price_pct)))
        dist_pref_sum += rw * (1.0 - max(0.0, min(1.0, chosen_dist_pct)))
        rating_pref_sum += rw * max(0.0, min(1.0, (chosen_rating - 2.5) / 2.5))
        rel_pref_sum += rw * max(0.0, min(1.0, chosen_rel / 100.0))
        avail_pref_sum += rw * (1.0 - max(0.0, min(1.0, chosen_wait_hrs / 72.0)))
        pickup_sum += rw * (1.0 if b.get("used_pickup", False) else 0.0)
        doorstep_sum += rw * (1.0 if b.get("used_doorstep", False) else 0.0)

        window = b.get("time_window")
        if window:
            w_key = str(window).strip().lower()
            window_counts[w_key] = window_counts.get(w_key, 0.0) + rw

        total_w += rw

    # Shrinkage factor lambda = n_eff / (n_eff + k), k=4 pseudo-observations
    shrinkage_k = 4.0
    history_alpha = total_w / (total_w + shrinkage_k) if total_w > 0 else 0.0

    # Explicit user-stated priorities (optional gentle boost)
    explicit_set = {p.strip().lower() for p in (explicit_priorities or [])}

    raw_weights = dict(PRIOR_PREFERENCE_WEIGHTS)
    explanations: List[str] = []

    if total_w > 0:
        avg_price_sens = price_pref_sum / total_w
        avg_dist_sens = dist_pref_sum / total_w
        avg_rating_sens = rating_pref_sum / total_w
        avg_rel_sens = rel_pref_sum / total_w
        avg_avail_sens = avail_pref_sum / total_w
        pickup_rate = pickup_sum / total_w
        doorstep_rate = doorstep_sum / total_w

        # Map observed sensitivities [0, 1] into bounded multipliers [0.6, 1.8]
        def _blend(key: str, signal: float) -> float:
            mult = 0.6 + 1.2 * signal
            return PRIOR_PREFERENCE_WEIGHTS[key] * ((1.0 - history_alpha) + history_alpha * mult)

        raw_weights["price_budget"] = _blend("price_budget", avg_price_sens)
        raw_weights["distance"] = _blend("distance", avg_dist_sens)
        raw_weights["rating"] = _blend("rating", avg_rating_sens)
        raw_weights["reliability"] = _blend("reliability", avg_rel_sens)
        raw_weights["availability"] = _blend("availability", avg_avail_sens)

        if avg_price_sens >= 0.65:
            explanations.append("Booking history indicates strong price sensitivity.")
        if avg_dist_sens >= 0.65:
            explanations.append("Customer consistently chooses closer workshops.")
        if avg_rating_sens >= 0.72:
            explanations.append("Customer prioritizes highly rated workshops.")
        if avg_avail_sens >= 0.72:
            explanations.append("Customer prefers shorter booking lead times.")
        if pickup_rate >= 0.55:
            explanations.append(f"Frequently uses pickup service ({pickup_rate * 100:.0f}% weighted rate).")
        if doorstep_rate >= 0.55:
            explanations.append(f"Frequently uses doorstep service ({doorstep_rate * 100:.0f}% weighted rate).")
    else:
        pickup_rate = 0.5
        doorstep_rate = 0.5
        explanations.append("No eligible completed bookings yet; retained neutral default weights.")

    # Apply explicit priorities clearly
    priority_map = {
        "price": "price_budget",
        "budget": "price_budget",
        "distance": "distance",
        "location": "distance",
        "quality": "service_quality",
        "rating": "rating",
        "reliability": "reliability",
        "speed": "availability",
        "availability": "availability",
    }
    for p in explicit_set:
        if p in priority_map:
            raw_weights[priority_map[p]] *= 1.35
            explanations.append(f"Applied explicit customer priority boost for '{p}'.")

    # Normalize to sum to 1.0
    w_sum = sum(raw_weights.values())
    learned_weights = {k: round(v / w_sum, 4) for k, v in raw_weights.items()}

    # Preferred time windows sorted by decayed count
    sorted_windows = [
        {"window": k, "preference_share": round(v / sum(window_counts.values()), 3)}
        for k, v in sorted(window_counts.items(), key=lambda kv: -kv[1])
    ] if window_counts else []

    if total_w >= 8:
        conf_level = "high"
    elif total_w >= 3:
        conf_level = "medium"
    else:
        conf_level = "low"

    return {
        "customer_ref": customer_ref,
        "model_version": MODEL_VERSIONS["preference_learning"],
        "algorithm_type": ALGORITHM_TYPE,
        "consent_granted": True,
        "profile_updated": total_w > 0 or bool(explicit_set),
        "confidence": {
            "level": conf_level,
            "effective_bookings": round(total_w, 2),
            "shrinkage_weight_history": round(history_alpha, 3),
        },
        "learned_matching_weights": learned_weights,
        "behavioral_insights": {
            "pickup_preference_score": round(pickup_rate, 3),
            "doorstep_preference_score": round(doorstep_rate, 3),
            "preferred_time_windows": sorted_windows,
        },
        "explanation": explanations or ["Balanced preferences closely aligned with platform defaults."],
        "warnings": (
            ["Small booking history; recommendations remain heavily regularized toward neutral defaults."]
            if total_w < 3
            else []
        ),
    }
