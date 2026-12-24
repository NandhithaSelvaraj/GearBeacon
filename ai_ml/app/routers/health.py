"""Health, readiness, and model registry endpoints."""

from __future__ import annotations

import json
from typing import Any, Dict

import joblib
from fastapi import APIRouter, Depends, HTTPException, status

from ai_ml.app.schemas import HealthResponse, ModelsRegistryResponse, ReadinessResponse
from ai_ml.app.security import verify_service_api_key
from ai_ml.config import API_PREFIX, MODEL_VERSIONS, MODELS_DIR, REPORTS_DIR, SERVICE_VERSION, settings

router = APIRouter(tags=["System & Registry"])


def _inspect_artifact(filename: str) -> Dict[str, Any]:
    path = MODELS_DIR / filename
    if not path.exists():
        return {"artifact_present": False, "is_production_ready": False, "data_source": "none"}
    try:
        bundle = joblib.load(path)
        return {
            "artifact_present": True,
            "selected_model": bundle.get("model_name"),
            "model_version": bundle.get("model_version"),
            "algorithm_type": bundle.get("algorithm_type"),
            "data_source": bundle.get("data_source"),
            "is_production_ready": bool(bundle.get("is_production_ready", False)),
            "trained_at": bundle.get("trained_at"),
            "holdout_metrics": bundle.get("metrics_holdout"),
        }
    except Exception as exc:
        return {"artifact_present": True, "error": str(exc), "is_production_ready": False}


@router.get("/health", response_model=HealthResponse, summary="Liveness check")
def health_check() -> Dict[str, Any]:
    return {"status": "ok", "service": "gearbeacon-ai-ml", "version": SERVICE_VERSION}


@router.get("/ready", response_model=ReadinessResponse, summary="Readiness check including model artifact status")
def readiness_check() -> Dict[str, Any]:
    cap_ok = (MODELS_DIR / "capacity_predictor.joblib").exists()
    resale_ok = (MODELS_DIR / "resale_predictor.joblib").exists()
    maint_ok = (MODELS_DIR / "maintenance_predictor.joblib").exists()
    return {
        "status": "ready" if (cap_ok and maint_ok) else "degraded",
        "strict_production_mode": settings.strict_production_mode,
        "artifacts": {
            "capacity_predictor": cap_ok,
            "resale_predictor": resale_ok,
            "maintenance_predictor": maint_ok,
        },
        "note": "Rule-based and statistical endpoints remain available even if ML artifacts are missing.",
    }


@router.get(
    f"{API_PREFIX}/models",
    response_model=ModelsRegistryResponse,
    dependencies=[Depends(verify_service_api_key)],
    summary="Model & algorithm registry metadata (protected by X-API-Key when configured)",
)
def list_models() -> Dict[str, Any]:
    return {
        "service_version": SERVICE_VERSION,
        "strict_production_mode": settings.strict_production_mode,
        "features": {
            "workshop_matching": {
                "model_version": MODEL_VERSIONS["workshop_matching"],
                "algorithm_type": "rule_based_weighted_scoring",
                "is_trained_ml": False,
                "is_production_ready": True,
                "endpoint": f"{API_PREFIX}/matching/workshops",
            },
            "best_value": {
                "model_version": MODEL_VERSIONS["best_value"],
                "algorithm_type": "rule_based_pareto_value",
                "is_trained_ml": False,
                "is_production_ready": True,
                "endpoint": f"{API_PREFIX}/matching/best-value",
            },
            "capacity_prediction": {
                "is_trained_ml": True,
                "endpoint": f"{API_PREFIX}/capacity/predict",
                **_inspect_artifact("capacity_predictor.joblib"),
            },
            "slot_recommendation": {
                "model_version": MODEL_VERSIONS["slot_recommendation"],
                "algorithm_type": "hybrid_ml_and_rule_based",
                "is_trained_ml": True,
                "depends_on": "capacity_prediction",
                "endpoint": f"{API_PREFIX}/slots/recommend",
            },
            "preference_learning": {
                "model_version": MODEL_VERSIONS["preference_learning"],
                "algorithm_type": "statistical_ema_bayesian_update",
                "is_trained_ml": False,
                "is_production_ready": True,
                "consent_required": True,
                "endpoint": f"{API_PREFIX}/preferences/learn",
            },
            "reliability_indicator": {
                "model_version": MODEL_VERSIONS["reliability_indicator"],
                "algorithm_type": "statistical_empirical_bayesian",
                "is_trained_ml": False,
                "is_production_ready": True,
                "endpoint": f"{API_PREFIX}/workshops/reliability",
            },
            "resale_prediction": {
                "is_trained_ml": True,
                "data_gate_enforced": True,
                "endpoint": f"{API_PREFIX}/resale/predict",
                **_inspect_artifact("resale_predictor.joblib"),
            },
            "predictive_maintenance": {
                "is_trained_ml": True,
                "endpoint": f"{API_PREFIX}/maintenance/predict",
                **_inspect_artifact("maintenance_predictor.joblib"),
            },
        },
        "evaluation_reports_available": sorted(p.name for p in REPORTS_DIR.glob("*.json")),
    }


@router.get(
    f"{API_PREFIX}/models/reports/{{report_name}}",
    dependencies=[Depends(verify_service_api_key)],
    summary="Fetch saved JSON evaluation report (protected by X-API-Key when configured)",
)
def get_evaluation_report(report_name: str) -> Dict[str, Any]:
    allowed = {
        "capacity_evaluation.json",
        "resale_evaluation.json",
        "maintenance_evaluation.json",
        "training_summary.json",
    }
    if report_name not in allowed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "report_not_found",
                "message": f"Unknown report '{report_name}'.",
                "allowed_reports": sorted(allowed),
            },
        )
    path = REPORTS_DIR / report_name
    if not path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "report_not_generated",
                "message": f"Report '{report_name}' has not been generated yet.",
            },
        )
    return json.loads(path.read_text(encoding="utf-8"))
