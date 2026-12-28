"""FastAPI application entry point for GearBeacon AI/ML Service."""

from __future__ import annotations

import json
import logging
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from ai_ml.app.routers import capacity, health, maintenance, matching, preferences, reliability, resale
from ai_ml.config import SERVICE_VERSION, settings
from ai_ml.ml.preprocessing import find_forbidden_pii_keys

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("gearbeacon.ai_ml")

app = FastAPI(
    title="GearBeacon AI/ML Service",
    description=(
        "Modular AI/ML, statistical, and explainable optimization APIs for the GearBeacon "
        "multi-vehicle service management platform. Clearly distinguishes rule-based scoring, "
        "statistical estimators, and trained ML models. Enforces data minimization (no PII) "
        "and honest data-sufficiency gates."
    ),
    version=SERVICE_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-API-Key", "X-Request-ID"],
)


@app.middleware("http")
async def request_context_and_pii_guard(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    start = time.perf_counter()

    # Reject JSON POST bodies that mistakenly send forbidden customer PII fields
    if request.method == "POST" and "application/json" in request.headers.get("content-type", ""):
        raw_body = await request.body()
        if raw_body:
            try:
                parsed = json.loads(raw_body)
                pii_hits = find_forbidden_pii_keys(parsed)
                if pii_hits:
                    logger.warning("Rejected PII payload on %s [req=%s]: %s", request.url.path, request_id, pii_hits)
                    return JSONResponse(
                        status_code=400,
                        content={
                            "error": "pii_not_allowed",
                            "message": "AI/ML endpoints enforce data minimization and reject customer PII fields.",
                            "forbidden_fields_detected": pii_hits,
                            "request_id": request_id,
                        },
                        headers={"X-Request-ID": request_id},
                    )
            except json.JSONDecodeError:
                pass  # Let FastAPI handle malformed JSON cleanly

    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.2f}"
    logger.info("%s %s -> %d (%.1f ms) [req=%s]", request.method, request.url.path, response.status_code, elapsed_ms, request_id)
    return response


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "error": "validation_error",
            "message": "Request payload failed schema validation.",
            "details": jsonable_encoder(exc.errors()),
        },
    )


@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "error": "internal_server_error",
            "message": "An unexpected error occurred in the AI/ML service.",
        },
    )


# Register routers
app.include_router(health.router)
app.include_router(matching.router)
app.include_router(capacity.router)
app.include_router(preferences.router)
app.include_router(reliability.router)
app.include_router(resale.router)
app.include_router(maintenance.router)
