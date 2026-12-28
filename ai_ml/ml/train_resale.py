"""Training & evaluation pipeline for Feature 7: Vehicle Resale Value Prediction.

Strictly tracks `data_source`. When trained on `synthetic_benchmark`, the saved bundle
sets `is_production_ready = False` so the serving API refuses to emit unsupported real-world
valuations by default unless real verified market data is supplied.

Compares:
1. Median-by-vehicle-type Dummy baseline
2. Ridge Regression (log-target regression with OneHotEncoder + StandardScaler)
3. RandomForestRegressor
4. GradientBoostingRegressor
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import KFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from ai_ml.config import (
    MIN_RESALE_TRAINING_ROWS,
    MODEL_VERSIONS,
    MODELS_DIR,
    REPORTS_DIR,
    SYNTHETIC_DATA_DIR,
    settings,
)
from ai_ml.ml.data_quality import analyze_dataframe_quality
from ai_ml.ml.preprocessing import assert_no_pii_columns

CATEGORICAL_COLS: List[str] = ["vehicle_type", "brand", "model", "condition", "fuel_type"]
NUMERIC_COLS: List[str] = [
    "vehicle_age_years",
    "km_driven",
    "owner_count",
    "service_history_score",
    "verified_service_count",
    "accident_history",
    "market_reference_price",
]
TARGET_COL = "resale_price"


def _default_reference_year() -> int:
    return datetime.now(timezone.utc).year


def _reg_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    y_pred_pos = np.maximum(0.0, y_pred)
    mae = mean_absolute_error(y_true, y_pred_pos)
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred_pos)))
    r2 = r2_score(y_true, y_pred_pos)
    mape = float(np.mean(np.abs(y_true - y_pred_pos) / np.maximum(1.0, y_true)) * 100.0)
    return {
        "mae": round(float(mae), 2),
        "rmse": round(rmse, 2),
        "r2": round(float(r2), 4),
        "mape_pct": round(mape, 2),
    }


def _build_preprocessor() -> ColumnTransformer:
    cat_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    num_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    return ColumnTransformer(
        [
            ("cat", cat_pipe, CATEGORICAL_COLS),
            ("num", num_pipe, NUMERIC_COLS),
        ]
    )


def train_resale_model(
    csv_path: Optional[Path] = None,
    data_source: str = "synthetic_benchmark",
    seed: int | None = None,
    reference_year: Optional[int] = None,
) -> Dict[str, Any]:
    """Train, cross-validate, compare, evaluate, and save the resale value model bundle."""
    random_state = settings.random_seed if seed is None else seed
    ref_year = int(reference_year) if reference_year is not None else _default_reference_year()
    source_path = Path(csv_path) if csv_path else (SYNTHETIC_DATA_DIR / "resale_synthetic_benchmark.csv")
    df_raw = pd.read_csv(source_path)

    assert_no_pii_columns(df_raw)
    dq_report = analyze_dataframe_quality(
        df_raw,
        dataset_name=source_path.name,
        target_column=TARGET_COL,
        data_source=data_source,
        numeric_non_negative_cols=["km_driven", "owner_count", "market_reference_price", TARGET_COL],
    )

    df = df_raw.drop_duplicates().dropna(subset=[TARGET_COL]).copy()
    df["vehicle_age_years"] = np.maximum(0, ref_year - df["manufacturing_year"].astype(int))
    # Fill optional absent columns cleanly so real exports remain compatible
    if "market_reference_price" not in df.columns:
        df["market_reference_price"] = np.nan
    if "fuel_type" not in df.columns:
        df["fuel_type"] = np.nan
    if "accident_history" not in df.columns:
        df["accident_history"] = 0
    if "verified_service_count" not in df.columns:
        df["verified_service_count"] = np.nan
    if "service_history_score" not in df.columns:
        df["service_history_score"] = np.nan

    X = df[CATEGORICAL_COLS + NUMERIC_COLS]
    y = df[TARGET_COL].to_numpy(dtype=float)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=random_state
    )

    cv = KFold(n_splits=5, shuffle=True, random_state=random_state)

    models = {
        "dummy_median_baseline": Pipeline(
            [("prep", _build_preprocessor()), ("reg", DummyRegressor(strategy="median"))]
        ),
        "ridge_log_target": TransformedTargetRegressor(
            regressor=Pipeline([("prep", _build_preprocessor()), ("reg", Ridge(alpha=1.0))]),
            func=np.log1p,
            inverse_func=np.expm1,
        ),
        "random_forest_log_target": TransformedTargetRegressor(
            regressor=Pipeline(
                [
                    ("prep", _build_preprocessor()),
                    (
                        "reg",
                        RandomForestRegressor(
                            n_estimators=220,
                            max_depth=16,
                            min_samples_leaf=2,
                            random_state=random_state,
                            n_jobs=-1,
                        ),
                    ),
                ]
            ),
            func=np.log1p,
            inverse_func=np.expm1,
        ),
        "gradient_boosting_log_target": TransformedTargetRegressor(
            regressor=Pipeline(
                [
                    ("prep", _build_preprocessor()),
                    (
                        "reg",
                        GradientBoostingRegressor(
                            n_estimators=220,
                            max_depth=4,
                            learning_rate=0.06,
                            subsample=0.85,
                            random_state=random_state,
                        ),
                    ),
                ]
            ),
            func=np.log1p,
            inverse_func=np.expm1,
        ),
    }

    comparison: Dict[str, Dict[str, Any]] = {}
    best_name = ""
    best_cv_mae = float("inf")
    best_est = None
    best_preds = None

    for name, est in models.items():
        cv_mae = -cross_val_score(est, X_train, y_train, cv=cv, scoring="neg_mean_absolute_error", n_jobs=-1)
        cv_mae_mean = float(cv_mae.mean())
        est.fit(X_train, y_train)
        preds = np.maximum(0.0, est.predict(X_test))
        metrics = _reg_metrics(y_test, preds)
        comparison[name] = {
            "cv_5fold_mae_mean": round(cv_mae_mean, 2),
            "cv_5fold_mae_std": round(float(cv_mae.std()), 2),
            "holdout_metrics": metrics,
        }
        # Select by 5-fold CV MAE mean to avoid overfitting selection to a single holdout split
        if cv_mae_mean < best_cv_mae:
            best_cv_mae = cv_mae_mean
            best_name = name
            best_est = est
            best_preds = preds

    # Multiplicative relative error quantiles for realistic heteroscedastic uncertainty bands
    rel_errors = (y_test - best_preds) / np.maximum(1.0, best_preds)
    rel_q10, rel_q90 = float(np.quantile(rel_errors, 0.10)), float(np.quantile(rel_errors, 0.90))

    known_brands = sorted(df["brand"].dropna().astype(str).str.lower().unique().tolist())
    known_types = sorted(df["vehicle_type"].dropna().astype(str).str.lower().unique().tolist())

    is_prod_ready = data_source != "synthetic_benchmark" and len(df) >= MIN_RESALE_TRAINING_ROWS

    bundle = {
        "model_name": best_name,
        "model_version": MODEL_VERSIONS["resale_prediction"],
        "algorithm_type": "trained_ml_model_with_data_gate",
        "data_source": data_source,
        "is_production_ready": is_prod_ready,
        "reference_year": ref_year,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "categorical_columns": CATEGORICAL_COLS,
        "numeric_columns": NUMERIC_COLS,
        "known_brands": known_brands,
        "known_vehicle_types": known_types,
        "estimator": best_est,
        "relative_error_quantiles": {"q10": rel_q10, "q90": rel_q90},
        "metrics_holdout": comparison[best_name]["holdout_metrics"],
        "currency": "INR",
    }

    model_path = MODELS_DIR / "resale_predictor.joblib"
    joblib.dump(bundle, model_path)

    report = {
        "feature": "vehicle_resale_value_prediction",
        "model_version": MODEL_VERSIONS["resale_prediction"],
        "data_source": data_source,
        "is_production_ready": is_prod_ready,
        "reference_year": ref_year,
        "currency": "INR",
        "trained_at": bundle["trained_at"],
        "dataset_path": str(source_path),
        "split_strategy": "random_80_20_holdout_plus_5fold_cv",
        "selection_criterion": "cv_5fold_mae_mean",
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "selected_model": best_name,
        "model_comparison": comparison,
        "relative_error_p80_band": {
            "lower_rel_offset": round(rel_q10, 4),
            "upper_rel_offset": round(rel_q90, 4),
        },
        "data_quality": dq_report,
        "model_artifact_path": str(model_path),
        "limitations": [
            "CRITICAL: Current artifact is trained on SYNTHETIC BENCHMARK data only; API blocks real resale estimates by default until verified market data is supplied."
            if data_source == "synthetic_benchmark"
            else "Trained on supplied market resale dataset; validate regional bias before broad rollout.",
            "Does not account for undocumented body damage, local demand spikes, or custom modifications.",
            "Requires re-training periodically to reflect vehicle market inflation/depreciation shifts.",
        ],
    }

    report_path = REPORTS_DIR / "resale_evaluation.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report
