"""Feature 2: Best Value Recommendation (Pareto Frontier + Value Index).

Algorithm type: rule_based_pareto_value (multi-objective deterministic optimization).
Balances five core dimensions:
- Price (minimize)
- Quality (rating + service quality, maximize)
- Distance (minimize)
- Availability (open slots & capacity headroom, maximize)
- Reliability (maximize)
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

from ai_ml.config import MODEL_VERSIONS

ALGORITHM_TYPE = "rule_based_pareto_value"

DEFAULT_VALUE_WEIGHTS: Dict[str, float] = {
    "price": 0.30,
    "quality": 0.25,
    "distance": 0.15,
    "availability": 0.15,
    "reliability": 0.15,
}


def _min_max_norm(values: List[float], higher_is_better: bool) -> List[float]:
    lo, hi = min(values), max(values)
    if hi - lo < 1e-9:
        return [1.0] * len(values)
    if higher_is_better:
        return [(v - lo) / (hi - lo) for v in values]
    return [(hi - v) / (hi - lo) for v in values]


def _is_dominated(a: Dict[str, float], b: Dict[str, float]) -> bool:
    """Return True if candidate `a` is strictly dominated by `b` (all objectives >= and >=1 strictly >)."""
    keys = ("price", "quality", "distance", "availability", "reliability")
    at_least_as_good = all(b[k] >= a[k] - 1e-9 for k in keys)
    strictly_better = any(b[k] > a[k] + 1e-9 for k in keys)
    return at_least_as_good and strictly_better


def recommend_best_value(
    candidates: List[Dict[str, Any]],
    custom_weights: Optional[Dict[str, float]] = None,
    top_n: int = 5,
) -> Dict[str, Any]:
    """Identify Pareto-optimal and highest-value workshops with transparent trade-offs."""
    if not candidates:
        return {
            "model_version": MODEL_VERSIONS["best_value"],
            "algorithm_type": ALGORITHM_TYPE,
            "weights_used": DEFAULT_VALUE_WEIGHTS,
            "total_evaluated": 0,
            "pareto_frontier_count": 0,
            "recommendations": [],
            "warnings": ["No candidate workshops provided for value comparison."],
        }

    if custom_weights:
        unknown = sorted(set(custom_weights.keys()) - set(DEFAULT_VALUE_WEIGHTS.keys()))
        if unknown:
            raise ValueError(
                f"Unknown value weight key(s): {unknown}. Allowed: {sorted(DEFAULT_VALUE_WEIGHTS.keys())}."
            )
        weights = {}
        for k in DEFAULT_VALUE_WEIGHTS:
            val = float(custom_weights.get(k, DEFAULT_VALUE_WEIGHTS[k]))
            if not math.isfinite(val):
                raise ValueError(f"Value weight '{k}' must be a finite number.")
            if val < 0.0:
                raise ValueError(f"Value weight '{k}' cannot be negative (got {val}).")
            weights[k] = val
        total = sum(weights.values())
        if total <= 0:
            raise ValueError("Custom value weights must sum to a positive number.")
        weights = {k: v / total for k, v in weights.items()}
    else:
        weights = dict(DEFAULT_VALUE_WEIGHTS)

    # Extract raw vectors
    prices = [float(c["estimated_price"]) for c in candidates]
    qualities = [
        (float(c["service_quality_score"]) if c.get("service_quality_score") is not None else float(c.get("rating", 3.5)) * 20.0)
        for c in candidates
    ]
    distances = [float(c["distance_km"]) for c in candidates]
    availabilities = [float(c["available_slots"]) for c in candidates]
    reliabilities = [float(c.get("reliability_score", 70.0)) for c in candidates]

    n_price = _min_max_norm(prices, higher_is_better=False)
    n_quality = _min_max_norm(qualities, higher_is_better=True)
    n_distance = _min_max_norm(distances, higher_is_better=False)
    n_avail = _min_max_norm(availabilities, higher_is_better=True)
    n_rel = _min_max_norm(reliabilities, higher_is_better=True)

    obj_vectors = [
        {
            "price": n_price[i],
            "quality": n_quality[i],
            "distance": n_distance[i],
            "availability": n_avail[i],
            "reliability": n_rel[i],
        }
        for i in range(len(candidates))
    ]

    # Precompute category leaders for badges
    min_price_idx = min(range(len(prices)), key=lambda i: prices[i])
    max_quality_idx = max(range(len(qualities)), key=lambda i: qualities[i])
    min_dist_idx = min(range(len(distances)), key=lambda i: distances[i])
    max_avail_idx = max(range(len(availabilities)), key=lambda i: availabilities[i])
    max_rel_idx = max(range(len(reliabilities)), key=lambda i: reliabilities[i])

    avg_price = sum(prices) / len(prices)

    results: List[Dict[str, Any]] = []
    for i, c in enumerate(candidates):
        vec = obj_vectors[i]
        pareto_optimal = not any(_is_dominated(vec, obj_vectors[j]) for j in range(len(candidates)) if j != i)
        composite = sum(vec[k] * weights[k] for k in weights) * 100.0
        # Slight tie-break appreciation for non-dominated solutions
        value_score = round(min(100.0, composite + (1.5 if pareto_optimal else 0.0)), 2)

        # Value-to-Price Index: weighted non-price benefit relative to price ratio vs group average
        benefit = (0.35 * vec["quality"] + 0.25 * vec["reliability"] + 0.20 * vec["distance"] + 0.20 * vec["availability"])
        price_ratio = max(0.25, prices[i] / max(avg_price, 1.0))
        value_index = round((benefit + 0.2) / price_ratio, 3)

        badges: List[str] = []
        if i == min_price_idx:
            badges.append("Lowest Cost")
        if i == max_quality_idx:
            badges.append("Highest Quality")
        if i == min_dist_idx:
            badges.append("Closest Location")
        if i == max_avail_idx and availabilities[i] > 0:
            badges.append("Fastest Availability")
        if i == max_rel_idx:
            badges.append("Most Reliable")
        if pareto_optimal:
            badges.append("Pareto Optimal")

        # Trade-off explanation
        strengths = [k for k, v in vec.items() if v >= 0.72]
        weaknesses = [k for k, v in vec.items() if v <= 0.30]
        reasons: List[str] = []
        if strengths:
            reasons.append(f"Strong relative performance in: {', '.join(strengths)}.")
        if weaknesses:
            reasons.append(f"Trade-off — comparatively weaker in: {', '.join(weaknesses)}.")
        if pareto_optimal:
            reasons.append("Non-dominated choice: no other option beats it on every metric.")

        results.append(
            {
                "workshop_id": str(c["workshop_id"]),
                "name": str(c.get("name", c["workshop_id"])),
                "value_score": value_score,
                "value_to_price_index": value_index,
                "is_pareto_optimal": pareto_optimal,
                "badges": badges,
                "raw_metrics": {
                    "estimated_price": round(prices[i], 2),
                    "quality_score": round(qualities[i], 2),
                    "distance_km": round(distances[i], 2),
                    "available_slots": int(availabilities[i]),
                    "reliability_score": round(reliabilities[i], 2),
                },
                "normalized_scores": {k: round(v * 100.0, 1) for k, v in vec.items()},
                "explanation": reasons,
            }
        )

    results.sort(key=lambda r: (-r["value_score"], -r["value_to_price_index"], r["workshop_id"]))
    if results:
        results[0]["badges"].insert(0, "Best Overall Value")

    return {
        "model_version": MODEL_VERSIONS["best_value"],
        "algorithm_type": ALGORITHM_TYPE,
        "weights_used": {k: round(v, 4) for k, v in weights.items()},
        "total_evaluated": len(candidates),
        "pareto_frontier_count": sum(1 for r in results if r["is_pareto_optimal"]),
        "recommendations": results[: max(1, int(top_n))],
        "warnings": [],
    }
