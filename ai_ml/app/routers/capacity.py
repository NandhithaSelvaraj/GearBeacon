"""Routers for Feature 3 (Capacity Prediction) and Feature 4 (Slot Recommendation)."""

from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException

from ai_ml.app.schemas import (
    CapacityPredictPayload,
    CapacityPredictResponse,
    SlotRecommendPayload,
    SlotRecommendResponse,
)
from ai_ml.app.security import verify_service_api_key
from ai_ml.config import API_PREFIX
from ai_ml.services.capacity_service import predict_workshop_capacity
from ai_ml.services.slot_service import recommend_booking_slots

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Capacity & Slot Recommendation"],
    dependencies=[Depends(verify_service_api_key)],
)


@router.post(
    "/capacity/predict",
    response_model=CapacityPredictResponse,
    summary="Predict future workshop workload and capacity allocation",
)
def predict_capacity_endpoint(payload: CapacityPredictPayload) -> Dict[str, Any]:
    try:
        return predict_workshop_capacity(
            workshop_id=payload.workshop_id,
            workshop_capacity=payload.workshop_capacity,
            horizon_days=payload.horizon_days,
            start_date=payload.start_date,
            recent_daily_bookings=payload.recent_daily_bookings,
            holiday_dates=payload.holiday_dates,
            promotion_dates=payload.promotion_dates,
            custom_vehicle_mix=payload.custom_vehicle_mix,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post(
    "/slots/recommend",
    response_model=SlotRecommendResponse,
    summary="Recommend optimal booking slots using predicted demand",
)
def recommend_slots_endpoint(payload: SlotRecommendPayload) -> Dict[str, Any]:
    try:
        return recommend_booking_slots(
            workshop_id=payload.workshop_id,
            workshop_capacity=payload.workshop_capacity,
            vehicle_category=payload.vehicle_category,
            candidate_slots=[s.model_dump() for s in payload.candidate_slots],
            preferred_time_window=payload.preferred_time_window,
            urgency=payload.urgency,
            recent_daily_bookings=payload.recent_daily_bookings,
            top_n=payload.top_n,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
