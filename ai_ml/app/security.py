"""Shared FastAPI dependencies (optional service-to-service API key verification)."""

from __future__ import annotations

import hmac
from typing import Optional

from fastapi import Header, HTTPException, status

from ai_ml.config import settings


def verify_service_api_key(x_api_key: Optional[str] = Header(default=None, alias="X-API-Key")) -> None:
    """Enforce X-API-Key when AI_ML_API_KEY is configured in the environment."""
    expected = settings.api_key
    if not expected:
        return
    if not x_api_key or not hmac.compare_digest(x_api_key, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-API-Key header for AI/ML service.",
        )
