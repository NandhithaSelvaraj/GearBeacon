"""Feature 7: Vehicle Resale Value Prediction Service (Data-Gated).

Algorithm type: trained_ml_model_with_data_gate.
Strict honesty safeguard:
- If the loaded model artifact was trained on `synthetic_benchmark` (no verified real-world
  market resale dataset yet), the service REFUSES to emit a resale valuation by default
  (`estimate_supported = False`, `predicted_resale_value = None`).
- Integration/QA tests may explicitly pass `allow_benchmark_preview=True`, which returns an
  explicitly labeled synthetic benchmark preview carrying a prominent non-market disclaimer.
"""

from __future__ import annotations

from datetime import datetime, timezone
from functools import lru_cache
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd

from ai_ml.config import MODEL_VERSIONS, MODELS_DIR, settings

MODEL_PATH = MODELS_DIR / "resale_predictor.joblib"


@lru_cache(maxsize=1)
def _load_bundle() -> Optional[Dict[str, Any]]:
    if not MODEL_PATH.exists():
        return None
    return joblib.load(MODEL_PATH)


def clear_model_cache() -> None:
    _load_bundle.cache_clear()


def predict_resale_value(
    payload: Dict[str, Any],
    allow_benchmark_preview: bool = False,
) -> Dict[str, Any]:
    """Return a resale value estimate ONLY when backed by verified market data (or explicit preview)."""
    bundle = _load_bundle()
    if bundle is None or bundle.get("estimator") is None:
        return {
            "model_version": MODEL_VERSIONS["resale_prediction"],
            "selected_model": None,
            "algorithm_type": "trained_ml_model_with_data_gate",
            "prediction_mode": "unavailable",
            "estimate_supported": False,
            "is_production_ready": False,
            "is_experimental_benchmark": False,
            "data_source": "none",
            "predicted_resale_value": None,
            "uncertainty_interval_80": None,
            "currency": "INR",
            "reason_unsupported": "No trained resale value model artifact is available.",
            "explanation": [
                "No trained resale value model artifact is available. Supply a verified market dataset and run train_resale_model."
            ],
            "warnings": ["Resale prediction model artifact missing."],
        }

    is_prod_ready = bool(bundle.get("is_production_ready", False))
    data_source = str(bundle.get("data_source", "unknown"))
    currency = str(bundle.get("currency", "INR"))

    # Domain validity checks
    ref_year = int(bundle.get("reference_year", datetime.now(timezone.utc).year))
    mfg_year = int(payload["manufacturing_year"])
    if mfg_year > ref_year + 1 or mfg_year < 1980:
        return {
            "model_version": bundle["model_version"],
            "selected_model": bundle.get("model_name"),
            "algorithm_type": "trained_ml_model_with_data_gate",
            "prediction_mode": "rejected_out_of_range",
            "estimate_supported": False,
            "is_production_ready": is_prod_ready,
            "is_experimental_benchmark": False,
            "data_source": data_source,
            "predicted_resale_value": None,
            "uncertainty_interval_80": None,
            "currency": currency,
            "reason_unsupported": f"Manufacturing year {mfg_year} outside supported range (1980..{ref_year + 1}).",
            "explanation": [
                f"Manufacturing year {mfg_year} is outside supported valuation range (1980..{ref_year + 1})."
            ],
            "warnings": ["Out-of-range vehicle manufacturing year."],
        }

    # Strict data sufficiency & production-mode gate — never emit unsupported real-world resale estimates
    if not is_prod_ready and settings.strict_production_mode:
        return {
            "model_version": bundle["model_version"],
            "selected_model": bundle.get("model_name"),
            "algorithm_type": "trained_ml_model_with_data_gate",
            "prediction_mode": "blocked_non_production_model",
            "estimate_supported": False,
            "is_production_ready": False,
            "is_experimental_benchmark": False,
            "data_source": data_source,
            "predicted_resale_value": None,
            "uncertainty_interval_80": None,
            "currency": currency,
            "reason_unsupported": (
                "Production model enforcement is active (AI_ML_PRODUCTION_MODELS_ENABLED=true or AI_ML_ENV=production). "
                f"Benchmark previews are strictly disabled; current artifact uses '{data_source}' data."
            ),
            "how_to_enable": (
                "Supply a verified market dataset CSV (>=200 rows) and run "
                "`python -m ai_ml.scripts.train_all --resale-csv <path> --data-source production_export`."
            ),
            "explanation": [
                "Strict production gate active: synthetic benchmark predictions cannot be emitted in production mode."
            ],
            "warnings": ["Resale estimate withheld until verified market data is supplied."],
        }

    if not is_prod_ready and not allow_benchmark_preview:
        return {
            "model_version": bundle["model_version"],
            "selected_model": bundle.get("model_name"),
            "algorithm_type": "trained_ml_model_with_data_gate",
            "prediction_mode": "blocked_unverified_data",
            "estimate_supported": False,
            "is_production_ready": False,
            "is_experimental_benchmark": False,
            "data_source": data_source,
            "predicted_resale_value": None,
            "uncertainty_interval_80": None,
            "currency": currency,
            "reason_unsupported": (
                "No verified real-market resale training dataset is loaded (current artifact uses "
                f"'{data_source}'). Refusing to generate an unsupported resale valuation."
            ),
            "how_to_enable": (
                "Supply a verified market dataset CSV (>=200 rows) and run "
                "`python -m ai_ml.scripts.train_all --resale-csv <path> --data-source production_export`. "
                "For non-production API integration testing only, pass `allow_benchmark_preview: true`."
            ),
            "explanation": [
                "Data-sufficiency guardrail active: prevents unsupported resale estimates from synthetic data."
            ],
            "warnings": ["Resale estimate withheld until verified market data is supplied."],
        }

    # Build model input row
    age = max(0, ref_year - mfg_year)
    row = {
        "vehicle_type": str(payload["vehicle_type"]).strip().lower(),
        "brand": str(payload["brand"]).strip(),
        "model": str(payload["model"]).strip(),
        "condition": str(payload["condition"]).strip().lower(),
        "fuel_type": str(payload["fuel_type"]).strip().lower() if payload.get("fuel_type") else np.nan,
        "vehicle_age_years": age,
        "km_driven": float(payload["km_driven"]),
        "owner_count": int(payload.get("owner_count", 1)),
        "service_history_score": (
            float(payload["service_history_score"]) if payload.get("service_history_score") is not None else np.nan
        ),
        "verified_service_count": (
            float(payload["verified_service_count"]) if payload.get("verified_service_count") is not None else np.nan
        ),
        "accident_history": int(bool(payload.get("accident_history", False))),
        "market_reference_price": (
            float(payload["market_reference_price"]) if payload.get("market_reference_price") is not None else np.nan
        ),
    }

    all_cols = bundle["categorical_columns"] + bundle["numeric_columns"]
    X_row = pd.DataFrame([row], columns=all_cols)
    pred = float(max(0.0, bundle["estimator"].predict(X_row)[0]))

    rq = bundle["relative_error_quantiles"]
    lo = max(0.0, pred * (1.0 + rq["q10"]))
    hi = max(lo, pred * (1.0 + rq["q90"]))

    warnings: List[str] = []
    if not is_prod_ready:
        warnings.append(
            "SYNTHETIC BENCHMARK PREVIEW ONLY — NOT A REAL MARKET VALUATION. Do not display to end users as a genuine resale offer."
        )
    if row["brand"].lower() not in bundle.get("known_brands", []):
        warnings.append(
            f"Brand '{row['brand']}' was not seen in training data; uncertainty may be substantially higher."
        )
    if payload.get("market_reference_price") is None:
        warnings.append(
            "market_reference_price omitted; model imputed training median, reducing estimate specificity."
        )

    explanations = [
        f"Estimated via '{bundle['model_name']}' using vehicle age ({age} yrs), {int(row['km_driven']):,} km, condition '{row['condition']}', and service history features.",
        f"80% relative-error uncertainty band derived from holdout residuals ({rq['q10']*100:.1f}% to +{rq['q90']*100:.1f}%).",
    ]
    if row["accident_history"]:
        explanations.append("Prior accident history factored into downward valuation adjustment.")

    return {
        "model_version": bundle["model_version"],
        "selected_model": bundle["model_name"],
        "algorithm_type": "trained_ml_model_with_data_gate",
        "prediction_mode": "production_ml" if is_prod_ready else "synthetic_benchmark_preview",
        "estimate_supported": True,
        "is_production_ready": is_prod_ready,
        "is_experimental_benchmark": not is_prod_ready,
        "data_source": data_source,
        "currency": currency,
        "predicted_resale_value": round(pred, 2),
        "uncertainty_interval_80": [round(lo, 2), round(hi, 2)],
        "holdout_metrics": bundle["metrics_holdout"],
        "explanation": explanations,
        "warnings": warnings,
    }
