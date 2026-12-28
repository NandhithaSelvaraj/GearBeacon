"""Router for Feature 7: Data-Gated Vehicle Resale Value Prediction."""

from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends

from ai_ml.app.schemas import ResalePredictPayload, ResalePredictResponse
from ai_ml.app.security import verify_service_api_key
from ai_ml.config import API_PREFIX
from ai_ml.services.resale_service import predict_resale_value

router = APIRouter(
    prefix=f"{API_PREFIX}/resale",
    tags=["Vehicle Resale Prediction"],
    dependencies=[Depends(verify_service_api_key)],
)


@router.post(
    "/predict",
    response_model=ResalePredictResponse,
    summary="Predict vehicle resale value (guarded by verified-data and production gates)",
)
def resale_predict_endpoint(payload: ResalePredictPayload) -> Dict[str, Any]:
    return predict_resale_value(
        payload=payload.model_dump(),
        allow_benchmark_preview=payload.allow_benchmark_preview,
    )
