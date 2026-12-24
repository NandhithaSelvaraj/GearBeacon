"""Routers for Feature 1 (Workshop Matching) and Feature 2 (Best Value Recommendation)."""

from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException

from ai_ml.app.schemas import (
    BestValuePayload,
    BestValueResponse,
    MatchWorkshopsPayload,
    MatchWorkshopsResponse,
)
from ai_ml.app.security import verify_service_api_key
from ai_ml.config import API_PREFIX
from ai_ml.services.best_value_service import recommend_best_value
from ai_ml.services.matching_service import match_workshops

router = APIRouter(
    prefix=f"{API_PREFIX}/matching",
    tags=["Workshop Matching & Best Value"],
    dependencies=[Depends(verify_service_api_key)],
)


@router.post(
    "/workshops",
    response_model=MatchWorkshopsResponse,
    summary="Rank eligible workshops with explainable matching scores",
)
def match_workshops_endpoint(payload: MatchWorkshopsPayload) -> Dict[str, Any]:
    try:
        return match_workshops(
            request=payload.request.model_dump(),
            workshops=[w.model_dump() for w in payload.workshops],
            custom_weights=payload.custom_weights,
            top_n=payload.top_n,
            include_alternatives=payload.include_alternatives,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post(
    "/best-value",
    response_model=BestValueResponse,
    summary="Identify Pareto-optimal and best-value workshops",
)
def best_value_endpoint(payload: BestValuePayload) -> Dict[str, Any]:
    try:
        return recommend_best_value(
            candidates=[c.model_dump() for c in payload.candidates],
            custom_weights=payload.custom_weights,
            top_n=payload.top_n,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
