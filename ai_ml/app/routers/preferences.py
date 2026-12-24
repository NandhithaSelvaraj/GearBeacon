"""Router for Feature 5: Consent-Gated Customer Preference Learning."""

from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends

from ai_ml.app.schemas import PreferenceLearnPayload, PreferenceLearnResponse
from ai_ml.app.security import verify_service_api_key
from ai_ml.config import API_PREFIX
from ai_ml.services.preference_service import learn_customer_preferences

router = APIRouter(
    prefix=f"{API_PREFIX}/preferences",
    tags=["Customer Preference Learning"],
    dependencies=[Depends(verify_service_api_key)],
)


@router.post(
    "/learn",
    response_model=PreferenceLearnResponse,
    summary="Compute personalized matching weights from consented history",
)
def learn_preferences_endpoint(payload: PreferenceLearnPayload) -> Dict[str, Any]:
    return learn_customer_preferences(
        customer_ref=payload.customer_ref,
        consent_granted=payload.consent_granted,
        booking_history=[b.model_dump() for b in payload.booking_history],
        explicit_priorities=payload.explicit_priorities,
        half_life_days=payload.half_life_days,
    )
