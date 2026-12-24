"""Router for Feature 6: Workshop Reliability Indicator."""

from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends

from ai_ml.app.schemas import ReliabilityMetricsInput, ReliabilityResponse
from ai_ml.app.security import verify_service_api_key
from ai_ml.config import API_PREFIX
from ai_ml.services.reliability_service import compute_workshop_reliability

router = APIRouter(
    prefix=f"{API_PREFIX}/workshops",
    tags=["Workshop Reliability"],
    dependencies=[Depends(verify_service_api_key)],
)


@router.post(
    "/reliability",
    response_model=ReliabilityResponse,
    summary="Compute Bayesian-smoothed workshop reliability indicator",
)
def workshop_reliability_endpoint(payload: ReliabilityMetricsInput) -> Dict[str, Any]:
    return compute_workshop_reliability(payload.model_dump())
