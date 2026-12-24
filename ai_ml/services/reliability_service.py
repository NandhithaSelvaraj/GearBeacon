"""Feature 6: Workshop Reliability Indicator (Empirical Bayesian Smoothing).

Algorithm type: statistical_empirical_bayesian (NOT a trained black-box ML model).
Computes transparent reliability scores from genuine operational counts:
booking acceptance, workshop-initiated cancellation, completion, on-time delivery,
and rework/complaint rates. Applies Beta-Binomial (Laplace) smoothing toward a
configurable platform prior so workshops with few bookings are not unfairly
assigned extreme 0% or 100% scores.
"""

from __future__ import annotations

from typing import Any, Dict, List

from ai_ml.config import MODEL_VERSIONS

ALGORITHM_TYPE = "statistical_empirical_bayesian"

# Neutral platform priors (equivalent to pseudo-observations)
DEFAULT_PRIOR_STRENGTH = 10.0
DEFAULT_PRIORS: Dict[str, float] = {
    "acceptance_rate": 0.85,
    "non_cancellation_rate": 0.90,
    "completion_rate": 0.90,
    "on_time_rate": 0.82,
    "quality_no_rework_rate": 0.93,
}

# Component weights (must sum to 1.0)
COMPONENT_WEIGHTS: Dict[str, float] = {
    "acceptance": 0.18,
    "non_cancellation": 0.22,
    "completion": 0.25,
    "on_time": 0.20,
    "no_rework": 0.15,
}


def _beta_smooth(successes: float, trials: float, prior_mean: float, prior_strength: float) -> float:
    """Return posterior mean of Beta(prior_mean * s + successes, (1 - prior_mean) * s + failures)."""
    trials = max(0.0, float(trials))
    successes = max(0.0, min(float(successes), trials))
    return (successes + prior_mean * prior_strength) / (trials + prior_strength)


def _sample_confidence(total_bookings: int) -> str:
    if total_bookings >= 50:
        return "high"
    if total_bookings >= 15:
        return "medium"
    return "low"


def _reliability_tier(score: float, total_bookings: int) -> str:
    if total_bookings < 5:
        return "insufficient_history"
    if score >= 85.0:
        return "excellent"
    if score >= 72.0:
        return "good"
    if score >= 58.0:
        return "developing"
    return "at_risk"


def compute_workshop_reliability(
    metrics: Dict[str, Any],
    prior_strength: float = DEFAULT_PRIOR_STRENGTH,
) -> Dict[str, Any]:
    """Calculate a Bayesian-smoothed workshop reliability indicator from historical counts.

    Parameters
    ----------
    metrics:
        Dictionary containing genuine operational counts:
        - workshop_id (str)
        - total_requests (int)
        - accepted_bookings (int)
        - workshop_cancelled_bookings (int)
        - completed_bookings (int)
        - on_time_completed (int, optional; defaults to completed_bookings * 0.8 when absent is NOT done—
          if missing, explicitly falls back to prior and records a warning)
        - rework_or_complaint_count (int, optional)
        - avg_turnaround_delay_hours (float, optional)
    """
    workshop_id = str(metrics.get("workshop_id", "unknown"))
    total_requests = max(0, int(metrics.get("total_requests", 0)))
    accepted = max(0, min(int(metrics.get("accepted_bookings", 0)), total_requests))
    workshop_cancelled = max(0, min(int(metrics.get("workshop_cancelled_bookings", 0)), accepted))
    completed = max(0, min(int(metrics.get("completed_bookings", 0)), max(0, accepted - workshop_cancelled)))

    warnings: List[str] = []
    if total_requests == 0:
        warnings.append("No booking history available; returned neutral platform prior score.")

    # Acceptance rate: accepted / total_requests
    raw_acceptance = (accepted / total_requests) if total_requests > 0 else None
    sm_acceptance = _beta_smooth(accepted, total_requests, DEFAULT_PRIORS["acceptance_rate"], prior_strength)

    # Non-cancellation rate (workshop-initiated only; customer cancellations excluded for fairness)
    raw_non_cancel = ((accepted - workshop_cancelled) / accepted) if accepted > 0 else None
    sm_non_cancel = _beta_smooth(
        accepted - workshop_cancelled, accepted, DEFAULT_PRIORS["non_cancellation_rate"], prior_strength
    )

    # Completion rate: completed / (accepted - workshop_cancelled)
    eligible_for_completion = max(0, accepted - workshop_cancelled)
    raw_completion = (completed / eligible_for_completion) if eligible_for_completion > 0 else None
    sm_completion = _beta_smooth(
        completed, eligible_for_completion, DEFAULT_PRIORS["completion_rate"], prior_strength
    )

    # On-time completion rate (optional metric)
    on_time_raw_input = metrics.get("on_time_completed")
    if on_time_raw_input is not None and completed > 0:
        on_time = max(0, min(int(on_time_raw_input), completed))
        raw_on_time = on_time / completed
        sm_on_time = _beta_smooth(on_time, completed, DEFAULT_PRIORS["on_time_rate"], prior_strength)
    else:
        raw_on_time = None
        sm_on_time = DEFAULT_PRIORS["on_time_rate"]
        if on_time_raw_input is None:
            warnings.append("on_time_completed not provided; neutral platform prior used for on-time component.")

    # Quality / no-rework rate (optional metric)
    rework_raw_input = metrics.get("rework_or_complaint_count")
    if rework_raw_input is not None and completed > 0:
        rework = max(0, min(int(rework_raw_input), completed))
        raw_no_rework = (completed - rework) / completed
        sm_no_rework = _beta_smooth(
            completed - rework, completed, DEFAULT_PRIORS["quality_no_rework_rate"], prior_strength
        )
    else:
        raw_no_rework = None
        sm_no_rework = DEFAULT_PRIORS["quality_no_rework_rate"]
        if rework_raw_input is None:
            warnings.append(
                "rework_or_complaint_count not provided; neutral platform prior used for quality component."
            )

    composite = (
        COMPONENT_WEIGHTS["acceptance"] * sm_acceptance
        + COMPONENT_WEIGHTS["non_cancellation"] * sm_non_cancel
        + COMPONENT_WEIGHTS["completion"] * sm_completion
        + COMPONENT_WEIGHTS["on_time"] * sm_on_time
        + COMPONENT_WEIGHTS["no_rework"] * sm_no_rework
    )

    # Optional delay penalty (capped at 10 points, only when positive delay exceeds 2 hours)
    delay_penalty = 0.0
    avg_delay = metrics.get("avg_turnaround_delay_hours")
    if avg_delay is not None and float(avg_delay) > 2.0 and completed > 0:
        delay_penalty = min(10.0, (float(avg_delay) - 2.0) * 1.25)

    reliability_score = round(max(0.0, min(100.0, composite * 100.0 - delay_penalty)), 2)

    # Uncertainty half-width decreases with square root of sample size (bounded [3, 25])
    uncertainty = round(max(3.0, min(25.0, 45.0 / ((total_requests + 3.0) ** 0.5))), 2)
    confidence_level = _sample_confidence(total_requests)
    tier = _reliability_tier(reliability_score, total_requests)

    # Human-readable drivers
    reasons: List[str] = []
    if total_requests < 5:
        reasons.append(
            f"Limited history ({total_requests} requests); score is shrunk toward platform priors."
        )
    else:
        if raw_completion is not None and raw_completion >= 0.92:
            reasons.append(f"Strong completion rate ({raw_completion * 100:.1f}%).")
        elif raw_completion is not None and raw_completion < 0.78:
            reasons.append(f"Below-average completion rate ({raw_completion * 100:.1f}%).")

        if raw_non_cancel is not None and raw_non_cancel < 0.85:
            cancel_pct = (1.0 - raw_non_cancel) * 100.0
            reasons.append(f"Elevated workshop cancellation rate ({cancel_pct:.1f}%).")

        if raw_on_time is not None and raw_on_time >= 0.88:
            reasons.append(f"Consistent on-time service delivery ({raw_on_time * 100:.1f}%).")
        elif raw_on_time is not None and raw_on_time < 0.70:
            reasons.append(f"Frequent schedule overruns (on-time rate {raw_on_time * 100:.1f}%).")

        if raw_no_rework is not None and raw_no_rework < 0.88:
            reasons.append(f"Rework or complaint rate requires attention ({(1.0 - raw_no_rework) * 100:.1f}%).")

        if delay_penalty > 0:
            reasons.append(f"Turnaround delay penalty applied (-{delay_penalty:.2f} points).")

    if not reasons:
        reasons.append("Balanced operational metrics consistent with platform benchmarks.")

    return {
        "workshop_id": workshop_id,
        "model_version": MODEL_VERSIONS["reliability_indicator"],
        "algorithm_type": ALGORITHM_TYPE,
        "reliability_score": reliability_score,
        "tier": tier,
        "confidence": {
            "level": confidence_level,
            "sample_size": total_requests,
            "uncertainty_band_points": uncertainty,
            "score_interval": [
                round(max(0.0, reliability_score - uncertainty), 2),
                round(min(100.0, reliability_score + uncertainty), 2),
            ],
        },
        "raw_rates": {
            "acceptance_rate": round(raw_acceptance, 4) if raw_acceptance is not None else None,
            "non_cancellation_rate": round(raw_non_cancel, 4) if raw_non_cancel is not None else None,
            "completion_rate": round(raw_completion, 4) if raw_completion is not None else None,
            "on_time_rate": round(raw_on_time, 4) if raw_on_time is not None else None,
            "no_rework_rate": round(raw_no_rework, 4) if raw_no_rework is not None else None,
        },
        "smoothed_components": {
            "acceptance": round(sm_acceptance * 100.0, 2),
            "non_cancellation": round(sm_non_cancel * 100.0, 2),
            "completion": round(sm_completion * 100.0, 2),
            "on_time": round(sm_on_time * 100.0, 2),
            "no_rework": round(sm_no_rework * 100.0, 2),
            "delay_penalty": round(delay_penalty, 2),
        },
        "weights": COMPONENT_WEIGHTS,
        "explanation": reasons,
        "warnings": warnings,
    }
