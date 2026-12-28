"""Router for Feature 8: Exploratory Predictive Maintenance."""

from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends

from ai_ml.app.schemas import MaintenancePredictPayload, MaintenancePredictResponse
from ai_ml.app.security import verify_service_api_key
from ai_ml.config import API_PREFIX
from ai_ml.services.maintenance_service import predict_maintenance_need

router = APIRouter(
    prefix=f"{API_PREFIX}/maintenance",
    tags=["Predictive Maintenance"],
    dependencies=[Depends(verify_service_api_key)],
)


@router.post(
    "/predict",
    response_model=MaintenancePredictResponse,
    summary="Combine rule-based checks with exploratory 30-day maintenance risk",
)
def maintenance_predict_endpoint(payload: MaintenancePredictPayload) -> Dict[str, Any]:
    return predict_maintenance_need(payload.model_dump())
