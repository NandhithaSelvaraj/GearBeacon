"""Pydantic v2 input/output schemas and validation contracts for GearBeacon AI/ML APIs."""

from __future__ import annotations

import math
from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

VehicleCategory = Literal["two_wheeler", "car", "commercial", "other"]
VehicleCondition = Literal["excellent", "good", "fair", "poor"]
TimeWindow = Literal["morning", "afternoon", "evening"]
UrgencyLevel = Literal["normal", "high"]
FuelType = Literal["petrol", "diesel", "electric", "cng", "hybrid"]

MATCHING_WEIGHT_KEYS = frozenset(
    {
        "vehicle_compatibility",
        "service_compatibility",
        "distance",
        "availability",
        "capacity",
        "price_budget",
        "rating",
        "service_quality",
        "reliability",
        "preferences",
    }
)
VALUE_WEIGHT_KEYS = frozenset({"price", "quality", "distance", "availability", "reliability"})


class _StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _validate_hhmm(value: str, field_name: str = "time") -> str:
    parts = value.split(":")
    if len(parts) != 2 or not (parts[0].isdigit() and parts[1].isdigit()):
        raise ValueError(f"{field_name} must be in HH:MM 24-hour format.")
    hh, mm = int(parts[0]), int(parts[1])
    if not (0 <= hh <= 23 and 0 <= mm <= 59):
        raise ValueError(f"{field_name} '{value}' is out of valid 24-hour range (00:00-23:59).")
    return value


def _validate_custom_weights(
    weights: Optional[Dict[str, float]],
    allowed_keys: frozenset[str],
    label: str,
) -> Optional[Dict[str, float]]:
    if weights is None:
        return None
    unknown = sorted(set(weights.keys()) - allowed_keys)
    if unknown:
        raise ValueError(f"Unknown {label} weight key(s): {unknown}. Allowed: {sorted(allowed_keys)}.")
    for k, v in weights.items():
        if not math.isfinite(v):
            raise ValueError(f"Weight '{k}' must be a finite number.")
        if v < 0.0:
            raise ValueError(f"Weight '{k}' cannot be negative (got {v}).")
    return weights


# ---------------------------------------------------------------------------
# Feature 6: Workshop Reliability Indicator (shared invariant base)
# ---------------------------------------------------------------------------
class _ReliabilityCountsBase(_StrictModel):
    total_requests: int = Field(..., ge=0)
    accepted_bookings: int = Field(..., ge=0)
    workshop_cancelled_bookings: int = Field(0, ge=0)
    completed_bookings: int = Field(..., ge=0)
    on_time_completed: Optional[int] = Field(None, ge=0)
    rework_or_complaint_count: Optional[int] = Field(None, ge=0)
    avg_turnaround_delay_hours: Optional[float] = Field(None, ge=0.0, le=500.0)

    @model_validator(mode="after")
    def check_counts(self) -> "_ReliabilityCountsBase":
        if self.accepted_bookings > self.total_requests:
            raise ValueError("accepted_bookings cannot exceed total_requests.")
        if self.workshop_cancelled_bookings > self.accepted_bookings:
            raise ValueError("workshop_cancelled_bookings cannot exceed accepted_bookings.")
        if self.completed_bookings > (self.accepted_bookings - self.workshop_cancelled_bookings):
            raise ValueError("completed_bookings cannot exceed (accepted_bookings - workshop_cancelled_bookings).")
        if self.on_time_completed is not None and self.on_time_completed > self.completed_bookings:
            raise ValueError("on_time_completed cannot exceed completed_bookings.")
        if self.rework_or_complaint_count is not None and self.rework_or_complaint_count > self.completed_bookings:
            raise ValueError("rework_or_complaint_count cannot exceed completed_bookings.")
        return self


class ReliabilityMetricsInput(_ReliabilityCountsBase):
    workshop_id: str = Field(..., min_length=1, max_length=100)


class ReliabilityEmbeddedMetrics(_ReliabilityCountsBase):
    """Embedded historical counts verified with identical invariants."""


# ---------------------------------------------------------------------------
# Feature 1: Intelligent Workshop Matching
# ---------------------------------------------------------------------------
class VehicleCapacitySlot(_StrictModel):
    current_load: int = Field(0, ge=0)
    max_capacity: int = Field(..., ge=1)


class WorkshopCandidate(_StrictModel):
    workshop_id: str = Field(..., min_length=1, max_length=100)
    name: Optional[str] = Field(None, max_length=200)
    is_active: bool = True
    is_approved: bool = True
    supported_vehicle_categories: List[VehicleCategory] = Field(..., min_length=1)
    supported_services: List[str] = Field(..., min_length=1)
    specialized_brands: List[str] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)
    distance_km: Optional[float] = Field(None, ge=0.0, le=1000.0)
    latitude: Optional[float] = Field(None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(None, ge=-180.0, le=180.0)
    available_slots: int = Field(..., ge=0)
    current_load: int = Field(0, ge=0)
    max_capacity: int = Field(10, ge=1)
    vehicle_capacity: Optional[Dict[VehicleCategory, VehicleCapacitySlot]] = None
    estimated_price: Optional[float] = Field(None, ge=0.0)
    rating: Optional[float] = Field(None, ge=0.0, le=5.0)
    service_quality_score: Optional[float] = Field(None, ge=0.0, le=100.0)
    reliability_score: Optional[float] = Field(None, ge=0.0, le=100.0)
    reliability_metrics: Optional[ReliabilityEmbeddedMetrics] = None
    pickup_available: bool = False
    doorstep_available: bool = False


class ServiceMatchRequest(_StrictModel):
    vehicle_category: VehicleCategory
    vehicle_brand: Optional[str] = Field(None, max_length=100)
    requested_services: List[str] = Field(..., min_length=1)
    latitude: Optional[float] = Field(None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(None, ge=-180.0, le=180.0)
    max_distance_km: float = Field(25.0, gt=0.0, le=500.0)
    budget: Optional[float] = Field(None, gt=0.0)
    pickup_required: bool = False
    doorstep_required: bool = False
    preferred_tags: List[str] = Field(default_factory=list)
    allow_partial_service_match: bool = False
    include_full_workshops: bool = False


class MatchWorkshopsPayload(_StrictModel):
    request: ServiceMatchRequest
    workshops: List[WorkshopCandidate] = Field(..., min_length=1, max_length=200)
    custom_weights: Optional[Dict[str, float]] = None
    top_n: int = Field(5, ge=1, le=50)
    include_alternatives: bool = True

    @field_validator("custom_weights")
    @classmethod
    def check_weights(cls, v: Optional[Dict[str, float]]) -> Optional[Dict[str, float]]:
        return _validate_custom_weights(v, MATCHING_WEIGHT_KEYS, "matching")


# ---------------------------------------------------------------------------
# Feature 2: Best Value Recommendation
# ---------------------------------------------------------------------------
class BestValueCandidate(_StrictModel):
    workshop_id: str = Field(..., min_length=1, max_length=100)
    name: Optional[str] = Field(None, max_length=200)
    estimated_price: float = Field(..., gt=0.0)
    rating: Optional[float] = Field(None, ge=0.0, le=5.0)
    service_quality_score: Optional[float] = Field(None, ge=0.0, le=100.0)
    distance_km: float = Field(..., ge=0.0, le=1000.0)
    available_slots: int = Field(..., ge=0)
    reliability_score: float = Field(70.0, ge=0.0, le=100.0)


class BestValuePayload(_StrictModel):
    candidates: List[BestValueCandidate] = Field(..., min_length=1, max_length=100)
    custom_weights: Optional[Dict[str, float]] = None
    top_n: int = Field(5, ge=1, le=50)

    @field_validator("custom_weights")
    @classmethod
    def check_weights(cls, v: Optional[Dict[str, float]]) -> Optional[Dict[str, float]]:
        return _validate_custom_weights(v, VALUE_WEIGHT_KEYS, "value")


# ---------------------------------------------------------------------------
# Feature 3: Workshop Capacity Prediction
# ---------------------------------------------------------------------------
class CapacityPredictPayload(_StrictModel):
    workshop_id: str = Field(..., min_length=1, max_length=100)
    workshop_capacity: int = Field(..., ge=1, le=500)
    horizon_days: int = Field(7, ge=1, le=30)
    start_date: Optional[str] = None
    recent_daily_bookings: Optional[List[int]] = Field(None, max_length=365)
    holiday_dates: List[str] = Field(default_factory=list)
    promotion_dates: List[str] = Field(default_factory=list)
    custom_vehicle_mix: Optional[Dict[VehicleCategory, float]] = None

    @field_validator("start_date")
    @classmethod
    def validate_start_date(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            date.fromisoformat(v)
        return v

    @field_validator("holiday_dates", "promotion_dates")
    @classmethod
    def validate_date_lists(cls, items: List[str]) -> List[str]:
        for d in items:
            date.fromisoformat(d)
        return items

    @field_validator("recent_daily_bookings")
    @classmethod
    def validate_non_negative_bookings(cls, items: Optional[List[int]]) -> Optional[List[int]]:
        if items is not None and any(x < 0 for x in items):
            raise ValueError("recent_daily_bookings values must be non-negative.")
        return items


# ---------------------------------------------------------------------------
# Feature 4: Demand-Based Slot Recommendation
# ---------------------------------------------------------------------------
class CandidateSlot(_StrictModel):
    slot_id: Optional[str] = None
    date: str
    start_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    end_time: Optional[str] = Field(None, pattern=r"^\d{2}:\d{2}$")
    time_window: Optional[TimeWindow] = None
    slot_capacity: int = Field(..., ge=1, le=200)
    booked_count: int = Field(0, ge=0, le=200)

    @field_validator("date")
    @classmethod
    def validate_slot_date(cls, v: str) -> str:
        date.fromisoformat(v)
        return v

    @field_validator("start_time")
    @classmethod
    def validate_start_time(cls, v: str) -> str:
        return _validate_hhmm(v, "start_time")

    @field_validator("end_time")
    @classmethod
    def validate_end_time(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return _validate_hhmm(v, "end_time")
        return v

    @model_validator(mode="after")
    def validate_slot_bounds(self) -> "CandidateSlot":
        if self.booked_count > self.slot_capacity:
            raise ValueError(
                f"booked_count ({self.booked_count}) cannot exceed slot_capacity ({self.slot_capacity})."
            )
        if self.end_time is not None and self.end_time <= self.start_time:
            raise ValueError(
                f"end_time ({self.end_time}) must be strictly after start_time ({self.start_time})."
            )
        return self


class SlotRecommendPayload(_StrictModel):
    workshop_id: str = Field(..., min_length=1, max_length=100)
    workshop_capacity: int = Field(..., ge=1, le=500)
    vehicle_category: VehicleCategory
    candidate_slots: List[CandidateSlot] = Field(..., min_length=1, max_length=200)
    preferred_time_window: Optional[TimeWindow] = None
    urgency: UrgencyLevel = "normal"
    recent_daily_bookings: Optional[List[int]] = Field(None, max_length=365)
    top_n: int = Field(5, ge=1, le=50)

    @field_validator("recent_daily_bookings")
    @classmethod
    def validate_recent_bookings(cls, items: Optional[List[int]]) -> Optional[List[int]]:
        if items is not None and any(x < 0 for x in items):
            raise ValueError("recent_daily_bookings values must be non-negative.")
        return items


# ---------------------------------------------------------------------------
# Feature 5: Customer Preference Learning
# ---------------------------------------------------------------------------
class HistoricalBookingBehavior(_StrictModel):
    booking_date: Optional[str] = None
    status: Literal["completed", "cancelled", "in_progress"] = "completed"
    customer_rating: Optional[float] = Field(None, ge=1.0, le=5.0)
    chosen_price_percentile: float = Field(0.5, ge=0.0, le=1.0)
    chosen_distance_percentile: float = Field(0.5, ge=0.0, le=1.0)
    chosen_workshop_rating: float = Field(4.0, ge=1.0, le=5.0)
    chosen_reliability_score: float = Field(75.0, ge=0.0, le=100.0)
    lead_time_hours: float = Field(24.0, ge=0.0, le=720.0)
    used_pickup: bool = False
    used_doorstep: bool = False
    time_window: Optional[TimeWindow] = None

    @field_validator("booking_date")
    @classmethod
    def validate_booking_date(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            datetime.fromisoformat(v.replace("Z", "+00:00"))
        return v


class PreferenceLearnPayload(_StrictModel):
    # Opaque reference only — never pass email, phone, or customer name
    customer_ref: str = Field(..., min_length=1, max_length=128)
    consent_granted: bool
    booking_history: List[HistoricalBookingBehavior] = Field(default_factory=list, max_length=500)
    explicit_priorities: List[str] = Field(default_factory=list, max_length=10)
    half_life_days: float = Field(120.0, ge=7.0, le=730.0)


# ---------------------------------------------------------------------------
# Feature 7: Vehicle Resale Value Prediction
# ---------------------------------------------------------------------------
class ResalePredictPayload(_StrictModel):
    vehicle_type: VehicleCategory
    brand: str = Field(..., min_length=1, max_length=80)
    model: str = Field(..., min_length=1, max_length=100)
    manufacturing_year: int = Field(..., ge=1980, le=2030)
    km_driven: float = Field(..., ge=0.0, le=2_000_000.0)
    condition: VehicleCondition
    owner_count: int = Field(1, ge=1, le=10)
    service_history_score: Optional[float] = Field(None, ge=0.0, le=1.0)
    verified_service_count: Optional[int] = Field(None, ge=0, le=200)
    accident_history: bool = False
    fuel_type: Optional[FuelType] = None
    market_reference_price: Optional[float] = Field(None, gt=0.0)
    # Disabled automatically whenever AI_ML_PRODUCTION_MODELS_ENABLED=true or AI_ML_ENV=production
    allow_benchmark_preview: bool = False


# ---------------------------------------------------------------------------
# Feature 8: Predictive Maintenance
# ---------------------------------------------------------------------------
class MaintenancePredictPayload(_StrictModel):
    vehicle_type: VehicleCategory
    vehicle_age_years: float = Field(..., ge=0.0, le=40.0)
    km_driven: float = Field(..., ge=0.0, le=2_000_000.0)
    km_since_last_service: float = Field(..., ge=0.0, le=500_000.0)
    days_since_last_service: int = Field(..., ge=0, le=3650)
    past_issue_count: int = Field(0, ge=0, le=200)
    overdue_service_count: int = Field(0, ge=0, le=100)
    battery_age_months: Optional[int] = Field(None, ge=0, le=240)
    brake_wear_pct: Optional[float] = Field(None, ge=0.0, le=100.0)
    tire_age_months: Optional[int] = Field(None, ge=0, le=240)
    avg_monthly_km: Optional[float] = Field(None, ge=0.0, le=50_000.0)


# ===========================================================================
# Response Models (complete OpenAPI contracts)
# ===========================================================================
class HealthResponse(BaseModel):
    status: str
    service: str
    version: str


class ReadinessResponse(BaseModel):
    status: str
    strict_production_mode: bool
    artifacts: Dict[str, bool]
    note: str


class ModelsRegistryResponse(BaseModel):
    service_version: str
    strict_production_mode: bool
    features: Dict[str, Dict[str, Any]]
    evaluation_reports_available: List[str]


class WorkshopMatchItem(BaseModel):
    workshop_id: str
    name: str
    matching_score: float
    distance_km: Optional[float] = None
    estimated_price: Optional[float] = None
    available_slots: int
    capacity_utilization_pct: float
    rating: Optional[float] = None
    reliability_score: float
    reliability_tier: Optional[str] = None
    factor_scores: Dict[str, float]
    explanation: List[str]


class ExcludedWorkshopItem(BaseModel):
    workshop_id: str
    name: str
    distance_km: Optional[float] = None
    reasons: List[str]


class MatchWorkshopsResponse(BaseModel):
    model_version: str
    algorithm_type: str
    weights_used: Dict[str, float]
    custom_weights_applied: bool
    total_evaluated: int
    total_eligible: int
    recommendations: List[WorkshopMatchItem]
    alternatives: List[WorkshopMatchItem]
    excluded_workshops: List[ExcludedWorkshopItem]
    warnings: List[str]


class BestValueItem(BaseModel):
    workshop_id: str
    name: str
    value_score: float
    value_to_price_index: float
    is_pareto_optimal: bool
    badges: List[str]
    raw_metrics: Dict[str, float]
    normalized_scores: Dict[str, float]
    explanation: List[str]


class BestValueResponse(BaseModel):
    model_version: str
    algorithm_type: str
    weights_used: Dict[str, float]
    total_evaluated: int
    pareto_frontier_count: int
    recommendations: List[BestValueItem]
    warnings: List[str]


class CapacityForecastDay(BaseModel):
    date: str
    day_name: str
    is_weekend: bool
    is_holiday: bool
    predicted_bookings: float
    predicted_utilization_pct: float
    demand_level: str
    uncertainty_interval_80: List[float]
    uncertainty_interval_95: List[float]
    vehicle_wise_demand: Dict[str, float]
    over_capacity_risk: bool


class CapacityPredictResponse(BaseModel):
    workshop_id: str
    model_version: str
    selected_model: Optional[str] = None
    algorithm_type: str
    prediction_mode: str
    available: bool
    is_production_ready: bool
    data_source: str
    horizon_days: int = 0
    average_utilization_pct: Optional[float] = None
    high_demand_dates: List[str] = Field(default_factory=list)
    average_vehicle_wise_demand: Dict[str, float] = Field(default_factory=dict)
    vehicle_mix_used: Dict[str, float] = Field(default_factory=dict)
    recommended_capacity_allocation: Dict[str, int] = Field(default_factory=dict)
    forecasts: List[CapacityForecastDay] = Field(default_factory=list)
    holdout_metrics: Optional[Dict[str, float]] = None
    reason_unavailable: Optional[str] = None
    explanation: List[str] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)


class SlotRecommendationItem(BaseModel):
    slot_id: str
    date: str
    start_time: str
    end_time: str
    time_window: str
    recommendation_score: float
    remaining_capacity: int
    slot_utilization_pct: float
    predicted_daily_utilization_pct: Optional[float] = None
    predicted_demand_level: str
    estimated_check_in_wait_minutes: int
    explanation: List[str]


class SlotRecommendResponse(BaseModel):
    workshop_id: str
    vehicle_category: str
    model_version: str
    algorithm_type: str
    prediction_mode: str
    capacity_model_available: bool
    capacity_model_data_source: str
    is_production_ready: bool
    urgency_mode: str
    skipped_full_slots: int
    recommendations: List[SlotRecommendationItem]
    warnings: List[str]


class PreferenceConfidence(BaseModel):
    level: str
    effective_bookings: float
    shrinkage_weight_history: float


class PreferenceWindowShare(BaseModel):
    window: str
    preference_share: float


class PreferenceBehavioralInsights(BaseModel):
    pickup_preference_score: float
    doorstep_preference_score: float
    preferred_time_windows: List[PreferenceWindowShare]


class PreferenceLearnResponse(BaseModel):
    customer_ref: str
    model_version: str
    algorithm_type: str
    consent_granted: bool
    profile_updated: bool
    confidence: PreferenceConfidence
    learned_matching_weights: Dict[str, float]
    behavioral_insights: PreferenceBehavioralInsights
    explanation: List[str]
    warnings: List[str]


class ReliabilityConfidence(BaseModel):
    level: str
    sample_size: int
    uncertainty_band_points: float
    score_interval: List[float]


class ReliabilityResponse(BaseModel):
    workshop_id: str
    model_version: str
    algorithm_type: str
    reliability_score: float
    tier: str
    confidence: ReliabilityConfidence
    raw_rates: Dict[str, Optional[float]]
    smoothed_components: Dict[str, float]
    weights: Dict[str, float]
    explanation: List[str]
    warnings: List[str]


class ResalePredictResponse(BaseModel):
    model_version: str
    selected_model: Optional[str] = None
    algorithm_type: str
    prediction_mode: str
    estimate_supported: bool
    is_production_ready: bool
    is_experimental_benchmark: bool = False
    data_source: str
    currency: str
    predicted_resale_value: Optional[float] = None
    uncertainty_interval_80: Optional[List[float]] = None
    holdout_metrics: Optional[Dict[str, float]] = None
    reason_unsupported: Optional[str] = None
    how_to_enable: Optional[str] = None
    explanation: List[str]
    warnings: List[str]


class MaintenanceRuleCheck(BaseModel):
    component: str
    severity: str
    message: str


class MaintenanceMLRisk(BaseModel):
    available: bool
    selected_model: Optional[str] = None
    prediction_mode: str
    is_production_ready: bool
    data_source: str
    probability_next_30d: Optional[float] = None
    risk_level: str
    holdout_metrics: Optional[Dict[str, float]] = None
    reason_unavailable: Optional[str] = None


class MaintenancePredictResponse(BaseModel):
    model_version: str
    algorithm_type: str
    recommended_action: str
    rule_based_service_checks: List[MaintenanceRuleCheck]
    ml_risk_estimate: MaintenanceMLRisk
    explanation: List[str]
    warnings: List[str]
