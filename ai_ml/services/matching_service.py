"""Feature 1: Intelligent Workshop Matching (Configurable Multi-Factor Scoring).

Algorithm type: rule_based_weighted_scoring (deterministic, configurable, NOT a trained ML model).
Supports:
- Hard eligibility gates: vehicle category compatibility, requested services compatibility,
  active/approved status, optional max distance.
- Weighted scoring across: vehicle specialization, service coverage, distance, slot availability,
  capacity headroom, price-vs-budget fit, rating, service quality, reliability, and customer preferences.
- Explainable factor-by-factor breakdown, human-readable match reasons, excluded workshop reasons,
  and alternative recommendations.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional, Tuple

from ai_ml.config import MODEL_VERSIONS
from ai_ml.services.reliability_service import compute_workshop_reliability

ALGORITHM_TYPE = "rule_based_weighted_scoring"

DEFAULT_WEIGHTS: Dict[str, float] = {
    "vehicle_compatibility": 0.12,
    "service_compatibility": 0.13,
    "distance": 0.16,
    "availability": 0.12,
    "capacity": 0.08,
    "price_budget": 0.13,
    "rating": 0.08,
    "service_quality": 0.06,
    "reliability": 0.07,
    "preferences": 0.05,
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance between two WGS-84 coordinates in kilometres."""
    r = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r * math.asin(min(1.0, math.sqrt(a)))


def normalize_weights(custom_weights: Optional[Dict[str, float]]) -> Tuple[Dict[str, float], bool]:
    """Merge optional custom weights with defaults and normalize to sum to 1.0."""
    if not custom_weights:
        return dict(DEFAULT_WEIGHTS), False
    unknown = sorted(set(custom_weights.keys()) - set(DEFAULT_WEIGHTS.keys()))
    if unknown:
        raise ValueError(f"Unknown matching weight key(s): {unknown}. Allowed: {sorted(DEFAULT_WEIGHTS.keys())}.")
    merged: Dict[str, float] = {}
    for k in DEFAULT_WEIGHTS:
        val = float(custom_weights.get(k, DEFAULT_WEIGHTS[k]))
        if not math.isfinite(val):
            raise ValueError(f"Matching weight '{k}' must be a finite number.")
        if val < 0.0:
            raise ValueError(f"Matching weight '{k}' cannot be negative (got {val}).")
        merged[k] = val
    total = sum(merged.values())
    if total <= 0:
        raise ValueError("Custom matching weights must have a positive sum.")
    return {k: v / total for k, v in merged.items()}, True


def _resolve_distance_km(customer: Dict[str, Any], workshop: Dict[str, Any]) -> Optional[float]:
    if workshop.get("distance_km") is not None:
        return max(0.0, float(workshop["distance_km"]))
    c_lat, c_lon = customer.get("latitude"), customer.get("longitude")
    w_lat, w_lon = workshop.get("latitude"), workshop.get("longitude")
    if None not in (c_lat, c_lon, w_lat, w_lon):
        return haversine_km(float(c_lat), float(c_lon), float(w_lat), float(w_lon))
    return None


def _score_distance(distance_km: Optional[float], max_distance_km: float) -> float:
    if distance_km is None:
        return 0.5  # neutral when location coordinates unavailable
    if distance_km >= max_distance_km:
        return 0.0
    # Smooth decay favoring close workshops while differentiating mid-range options
    ratio = distance_km / max(max_distance_km, 0.1)
    return max(0.0, 1.0 - (ratio ** 0.85))


def _score_price(estimated_price: Optional[float], budget: Optional[float]) -> float:
    if estimated_price is None:
        return 0.5
    price = max(0.0, float(estimated_price))
    if budget is None or float(budget) <= 0:
        return 0.7 if price > 0 else 0.5
    b = float(budget)
    if price <= b * 0.85:
        return 1.0
    if price <= b:
        return 0.85 + 0.15 * ((b - price) / max(b * 0.15, 1.0))
    # Over-budget decay: 50% over budget drops toward 0
    over_ratio = (price - b) / b
    return max(0.0, 0.85 * (1.0 - over_ratio / 0.5))


def _score_capacity(current_load: int, max_capacity: int) -> float:
    if max_capacity <= 0:
        return 0.0
    utilization = max(0.0, float(current_load)) / float(max_capacity)
    if utilization >= 1.0:
        return 0.0
    if utilization <= 0.55:
        return 1.0
    return max(0.0, 1.0 - ((utilization - 0.55) / 0.45))


def _score_availability(available_slots: int) -> float:
    if available_slots <= 0:
        return 0.0
    if available_slots >= 6:
        return 1.0
    return round(min(1.0, 0.25 + 0.15 * available_slots), 4)


def _score_preferences(req: Dict[str, Any], workshop: Dict[str, Any]) -> Tuple[float, List[str]]:
    checks: List[float] = []
    notes: List[str] = []

    if req.get("pickup_required"):
        has_pickup = bool(workshop.get("pickup_available", False))
        checks.append(1.0 if has_pickup else 0.0)
        if has_pickup:
            notes.append("Supports requested vehicle pickup.")

    if req.get("doorstep_required"):
        has_doorstep = bool(workshop.get("doorstep_available", False))
        checks.append(1.0 if has_doorstep else 0.0)
        if has_doorstep:
            notes.append("Supports requested doorstep service.")

    preferred_brand = (req.get("vehicle_brand") or "").strip().lower()
    if preferred_brand:
        supported_brands = {b.strip().lower() for b in workshop.get("specialized_brands", [])}
        if supported_brands:
            brand_match = preferred_brand in supported_brands
            checks.append(1.0 if brand_match else 0.35)
            if brand_match:
                notes.append(f"Specializes in {req['vehicle_brand']} vehicles.")

    preferred_tags = {t.strip().lower() for t in req.get("preferred_tags", [])}
    if preferred_tags:
        w_tags = {t.strip().lower() for t in workshop.get("tags", [])}
        overlap = len(preferred_tags & w_tags) / len(preferred_tags)
        checks.append(overlap)
        if overlap > 0:
            notes.append(f"Matches {overlap * 100:.0f}% of preferred workshop tags.")

    if not checks:
        return 0.75, notes
    return sum(checks) / len(checks), notes


def match_workshops(
    request: Dict[str, Any],
    workshops: List[Dict[str, Any]],
    custom_weights: Optional[Dict[str, float]] = None,
    top_n: int = 5,
    include_alternatives: bool = True,
) -> Dict[str, Any]:
    """Score, rank, and explain workshop matches for a customer service request."""
    weights, used_custom_weights = normalize_weights(custom_weights)

    vehicle_category = str(request["vehicle_category"]).strip().lower()
    requested_services = {str(s).strip().lower() for s in request.get("requested_services", []) if str(s).strip()}
    max_distance_km = float(request.get("max_distance_km", 25.0))
    customer_budget = request.get("budget")
    allow_partial_services = bool(request.get("allow_partial_service_match", False))

    ranked: List[Dict[str, Any]] = []
    excluded: List[Dict[str, Any]] = []

    for w in workshops:
        w_id = str(w["workshop_id"])
        w_name = str(w.get("name", w_id))
        rejection_reasons: List[str] = []

        if not w.get("is_active", True) or not w.get("is_approved", True):
            rejection_reasons.append("Workshop is not currently active or approved.")

        supported_vehicles = {str(v).strip().lower() for v in w.get("supported_vehicle_categories", [])}
        if vehicle_category not in supported_vehicles:
            rejection_reasons.append(f"Does not service '{vehicle_category}' vehicles.")

        supported_services = {str(s).strip().lower() for s in w.get("supported_services", [])}
        matched_services = requested_services & supported_services
        service_coverage = (len(matched_services) / len(requested_services)) if requested_services else 1.0

        if requested_services and len(matched_services) == 0:
            rejection_reasons.append("Does not offer any of the requested services.")
        elif requested_services and service_coverage < 1.0 and not allow_partial_services:
            missing = sorted(requested_services - supported_services)
            rejection_reasons.append(f"Missing requested services: {', '.join(missing)}.")

        distance_km = _resolve_distance_km(request, w)
        if distance_km is not None and distance_km > max_distance_km:
            rejection_reasons.append(
                f"Exceeds max search radius ({distance_km:.1f} km > {max_distance_km:.1f} km)."
            )

        available_slots = max(0, int(w.get("available_slots", 0)))
        if available_slots == 0 and not request.get("include_full_workshops", False):
            rejection_reasons.append("No available booking slots for the requested window.")

        if rejection_reasons:
            excluded.append(
                {
                    "workshop_id": w_id,
                    "name": w_name,
                    "distance_km": round(distance_km, 2) if distance_km is not None else None,
                    "reasons": rejection_reasons,
                }
            )
            continue

        # --- Normalized [0, 1] factor scores ---
        # Vehicle compatibility bonus for specialists (fewer supported categories = deeper focus)
        s_vehicle = 1.0 if len(supported_vehicles) <= 2 else 0.90
        s_service = service_coverage
        s_distance = _score_distance(distance_km, max_distance_km)
        s_availability = _score_availability(available_slots)

        # Vehicle-specific capacity if provided, else overall workshop capacity
        v_cap_map = w.get("vehicle_capacity") or {}
        if vehicle_category in v_cap_map:
            cap_info = v_cap_map[vehicle_category]
            cur_load = int(cap_info.get("current_load", 0))
            max_cap = int(cap_info.get("max_capacity", 0))
        else:
            cur_load = int(w.get("current_load", 0))
            max_cap = int(w.get("max_capacity", 1))
        s_capacity = _score_capacity(cur_load, max_cap)

        estimated_price = w.get("estimated_price")
        s_price = _score_price(estimated_price, customer_budget)

        rating = w.get("rating")
        s_rating = max(0.0, min(1.0, float(rating) / 5.0)) if rating is not None else 0.65

        quality = w.get("service_quality_score")
        s_quality = max(0.0, min(1.0, float(quality) / 100.0)) if quality is not None else s_rating

        # Reliability: use explicit score or compute via Feature 6 if metrics supplied
        reliability_result = None
        if w.get("reliability_score") is not None:
            rel_score = max(0.0, min(100.0, float(w["reliability_score"])))
        elif w.get("reliability_metrics") is not None:
            reliability_result = compute_workshop_reliability(
                {"workshop_id": w_id, **w["reliability_metrics"]}
            )
            rel_score = reliability_result["reliability_score"]
        else:
            rel_score = 70.0  # neutral prior when workshop has no historical counts yet
        s_reliability = rel_score / 100.0

        s_prefs, pref_notes = _score_preferences(request, w)

        factors = {
            "vehicle_compatibility": s_vehicle,
            "service_compatibility": s_service,
            "distance": s_distance,
            "availability": s_availability,
            "capacity": s_capacity,
            "price_budget": s_price,
            "rating": s_rating,
            "service_quality": s_quality,
            "reliability": s_reliability,
            "preferences": s_prefs,
        }

        weighted_score = sum(factors[k] * weights[k] for k in weights) * 100.0
        final_score = round(max(0.0, min(100.0, weighted_score)), 2)

        # Build concise explainable recommendation reasons
        reasons: List[str] = []
        if s_service == 1.0 and requested_services:
            reasons.append("Covers all requested services.")
        elif requested_services:
            reasons.append(f"Covers {service_coverage * 100:.0f}% of requested services.")

        if distance_km is not None:
            if distance_km <= max_distance_km * 0.3:
                reasons.append(f"Nearby location ({distance_km:.1f} km away).")
            else:
                reasons.append(f"Located {distance_km:.1f} km away.")

        if estimated_price is not None and customer_budget:
            if estimated_price <= customer_budget:
                diff = customer_budget - estimated_price
                reasons.append(
                    f"Within budget ({estimated_price:,.0f} vs {customer_budget:,.0f}; saves {diff:,.0f})."
                )
            else:
                over = estimated_price - customer_budget
                reasons.append(f"Above budget by {over:,.0f}.")

        if available_slots >= 4:
            reasons.append(f"High slot availability ({available_slots} open slots).")
        elif available_slots > 0:
            reasons.append(f"{available_slots} booking slot(s) currently open.")

        if rel_score >= 82:
            reasons.append(f"High operational reliability ({rel_score:.1f}/100).")
        if rating is not None and float(rating) >= 4.3:
            reasons.append(f"Strong customer rating ({float(rating):.1f}/5.0).")
        reasons.extend(pref_notes)

        utilization_pct = round((cur_load / max_cap) * 100.0, 1) if max_cap > 0 else 100.0

        ranked.append(
            {
                "workshop_id": w_id,
                "name": w_name,
                "matching_score": final_score,
                "distance_km": round(distance_km, 2) if distance_km is not None else None,
                "estimated_price": round(float(estimated_price), 2) if estimated_price is not None else None,
                "available_slots": available_slots,
                "capacity_utilization_pct": utilization_pct,
                "rating": round(float(rating), 2) if rating is not None else None,
                "reliability_score": round(rel_score, 2),
                "reliability_tier": reliability_result["tier"] if reliability_result else None,
                "factor_scores": {k: round(v * 100.0, 1) for k, v in factors.items()},
                "explanation": reasons,
            }
        )

    # Deterministic tie-breaking: higher score -> shorter distance -> lower price -> workshop_id
    ranked.sort(
        key=lambda x: (
            -x["matching_score"],
            x["distance_km"] if x["distance_km"] is not None else float("inf"),
            x["estimated_price"] if x["estimated_price"] is not None else float("inf"),
            x["workshop_id"],
        )
    )

    top_n = max(1, int(top_n))
    recommendations = ranked[:top_n]
    alternatives = ranked[top_n : top_n + 3] if include_alternatives else []

    warnings: List[str] = []
    if not recommendations:
        warnings.append(
            "No eligible workshops matched all hard constraints. Consider widening search radius or allowing partial service matches."
        )

    return {
        "model_version": MODEL_VERSIONS["workshop_matching"],
        "algorithm_type": ALGORITHM_TYPE,
        "weights_used": {k: round(v, 4) for k, v in weights.items()},
        "custom_weights_applied": used_custom_weights,
        "total_evaluated": len(workshops),
        "total_eligible": len(ranked),
        "recommendations": recommendations,
        "alternatives": alternatives,
        "excluded_workshops": excluded,
        "warnings": warnings,
    }
