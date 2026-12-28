"""Training & evaluation pipeline for Feature 3: Workshop Capacity Prediction.

Uses a strict chronological (time-based) train/test split to prevent temporal leakage.
Compares:
1. Rolling-7-Day Mean Baseline (naive benchmark)
2. Ridge Regression (linear baseline with scaling)
3. RandomForestRegressor
4. HistGradientBoostingRegressor

Selects the best model by holdout test MAE, saves the joblib bundle with residual
error quantiles for prediction intervals, plus a JSON evaluation report.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import TimeSeriesSplit, cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from ai_ml.config import (
    MIN_CAPACITY_TRAINING_ROWS,
    MODEL_VERSIONS,
    MODELS_DIR,
    REPORTS_DIR,
    SYNTHETIC_DATA_DIR,
    settings,
)
from ai_ml.ml.data_quality import analyze_dataframe_quality
from ai_ml.ml.preprocessing import assert_no_pii_columns, build_capacity_lag_features

FEATURE_COLS: List[str] = [
    "workshop_capacity",
    "is_holiday",
    "promotion_active",
    "day_of_week",
    "is_weekend",
    "month",
    "day_of_month",
    "week_of_year",
    "dow_sin",
    "dow_cos",
    "month_sin",
    "month_cos",
    "lag_1",
    "lag_7",
    "lag_14",
    "rolling_mean_7",
    "rolling_std_7",
    "rolling_mean_14",
]
VEHICLE_COUNT_COLS: List[str] = [
    "two_wheeler_bookings",
    "car_bookings",
    "commercial_bookings",
    "other_bookings",
]
TARGET_COL = "total_bookings"


def _compute_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    y_pred_clip = np.maximum(0.0, y_pred)
    mae = mean_absolute_error(y_true, y_pred_clip)
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred_clip)))
    r2 = r2_score(y_true, y_pred_clip)
    denom = np.maximum(1.0, np.abs(y_true))
    mape = float(np.mean(np.abs(y_true - y_pred_clip) / denom) * 100.0)
    return {
        "mae": round(float(mae), 4),
        "rmse": round(rmse, 4),
        "r2": round(float(r2), 4),
        "mape_pct": round(mape, 2),
    }


def _compute_vehicle_mix_profiles(df: pd.DataFrame) -> Dict[str, Dict[str, float]]:
    """Compute historical vehicle-type share per workshop and overall platform default."""
    profiles: Dict[str, Dict[str, float]] = {}
    if not all(c in df.columns for c in VEHICLE_COUNT_COLS):
        default = {"two_wheeler": 0.40, "car": 0.40, "commercial": 0.15, "other": 0.05}
        return {"__default__": default}

    key_map = {
        "two_wheeler_bookings": "two_wheeler",
        "car_bookings": "car",
        "commercial_bookings": "commercial",
        "other_bookings": "other",
    }
    overall_totals = df[VEHICLE_COUNT_COLS].sum()
    overall_sum = max(1.0, float(overall_totals.sum()))
    profiles["__default__"] = {
        key_map[c]: round(float(overall_totals[c] / overall_sum), 4) for c in VEHICLE_COUNT_COLS
    }

    for wid, grp in df.groupby("workshop_id"):
        totals = grp[VEHICLE_COUNT_COLS].sum()
        s = max(1.0, float(totals.sum()))
        profiles[str(wid)] = {key_map[c]: round(float(totals[c] / s), 4) for c in VEHICLE_COUNT_COLS}
    return profiles


def train_capacity_model(
    csv_path: Optional[Path] = None,
    data_source: str = "synthetic_benchmark",
    test_fraction: float = 0.20,
    seed: int | None = None,
) -> Dict[str, Any]:
    """Train, compare, evaluate, and persist the capacity forecasting model bundle."""
    random_state = settings.random_seed if seed is None else seed
    source_path = Path(csv_path) if csv_path else (SYNTHETIC_DATA_DIR / "capacity_synthetic_benchmark.csv")
    df_raw = pd.read_csv(source_path)

    assert_no_pii_columns(df_raw)
    dq_report = analyze_dataframe_quality(
        df_raw,
        dataset_name=source_path.name,
        target_column=TARGET_COL,
        data_source=data_source,
        numeric_non_negative_cols=[TARGET_COL, "workshop_capacity"] + VEHICLE_COUNT_COLS,
    )

    df = df_raw.drop_duplicates().copy()
    df["date"] = pd.to_datetime(df["date"])
    if "is_holiday" not in df.columns:
        df["is_holiday"] = 0
    if "promotion_active" not in df.columns:
        df["promotion_active"] = 0

    df_feat = build_capacity_lag_features(df)
    # Drop early lag rows where lag_14 is NaN so all models train on identical rows
    df_model = df_feat.dropna(subset=["lag_14", TARGET_COL]).sort_values("date").reset_index(drop=True)

    # Strict chronological split across unique dates (no future leakage)
    unique_dates = np.sort(df_model["date"].unique())
    split_idx = int(len(unique_dates) * (1.0 - test_fraction))
    cutoff_date = unique_dates[split_idx]
    train_df = df_model[df_model["date"] < cutoff_date]
    test_df = df_model[df_model["date"] >= cutoff_date]

    X_train, y_train = train_df[FEATURE_COLS], train_df[TARGET_COL].to_numpy(dtype=float)
    X_test, y_test = test_df[FEATURE_COLS], test_df[TARGET_COL].to_numpy(dtype=float)

    # Baseline: strictly past rolling 7-day average
    baseline_pred = test_df["rolling_mean_7"].to_numpy(dtype=float)
    comparison: Dict[str, Dict[str, Any]] = {
        "rolling_7d_baseline": {
            "metrics": _compute_regression_metrics(y_test, baseline_pred),
            "notes": "Naive heuristic using prior 7-day workshop mean bookings.",
        }
    }

    candidates = {
        "ridge_regression": Pipeline(
            [
                ("scaler", StandardScaler()),
                ("model", Ridge(alpha=1.0)),
            ]
        ),
        "random_forest": RandomForestRegressor(
            n_estimators=200,
            max_depth=12,
            min_samples_leaf=3,
            random_state=random_state,
            n_jobs=-1,
        ),
        "hist_gradient_boosting": HistGradientBoostingRegressor(
            max_iter=250,
            max_depth=6,
            learning_rate=0.05,
            min_samples_leaf=10,
            random_state=random_state,
        ),
    }

    tscv = TimeSeriesSplit(n_splits=5)
    best_name = "rolling_7d_baseline"
    best_mae = comparison[best_name]["metrics"]["mae"]
    best_estimator = None
    best_preds = baseline_pred

    for name, est in candidates.items():
        cv_mae = -cross_val_score(est, X_train, y_train, cv=tscv, scoring="neg_mean_absolute_error", n_jobs=-1)
        est.fit(X_train, y_train)
        preds = np.maximum(0.0, est.predict(X_test))
        metrics = _compute_regression_metrics(y_test, preds)
        comparison[name] = {
            "ts_cv_5fold_mae_mean": round(float(cv_mae.mean()), 4),
            "ts_cv_5fold_mae_std": round(float(cv_mae.std()), 4),
            "metrics": metrics,
        }
        if metrics["mae"] < best_mae:
            best_mae = metrics["mae"]
            best_name = name
            best_estimator = est
            best_preds = preds

    # Residual quantiles on holdout set for empirical 80% & 95% prediction intervals
    residuals = y_test - best_preds
    q10, q90 = float(np.quantile(residuals, 0.10)), float(np.quantile(residuals, 0.90))
    q025, q975 = float(np.quantile(residuals, 0.025)), float(np.quantile(residuals, 0.975))
    residual_std = float(np.std(residuals))

    # Extract feature importances (tree ensembles) OR standardized coefficients (linear models)
    feature_importance: Dict[str, float] = {}
    model_coefficients: Dict[str, float] = {}
    if best_estimator is not None:
        if hasattr(best_estimator, "feature_importances_"):
            imps = best_estimator.feature_importances_
            feature_importance = {
                k: round(float(v), 4)
                for k, v in sorted(zip(FEATURE_COLS, imps), key=lambda kv: -kv[1])
            }
        elif isinstance(best_estimator, Pipeline) and hasattr(best_estimator.named_steps.get("model"), "coef_"):
            coefs = np.asarray(best_estimator.named_steps["model"].coef_, dtype=float)
            model_coefficients = {
                k: round(float(v), 4)
                for k, v in sorted(zip(FEATURE_COLS, coefs), key=lambda kv: -abs(kv[1]))
            }
            abs_sum = max(1e-9, float(np.sum(np.abs(coefs))))
            feature_importance = {
                k: round(float(abs(v) / abs_sum), 4)
                for k, v in sorted(zip(FEATURE_COLS, coefs), key=lambda kv: -abs(kv[1]))
            }

    # Historical high-demand percentile threshold (75th pct utilization)
    mix_profiles = _compute_vehicle_mix_profiles(train_df)

    bundle = {
        "model_name": best_name,
        "model_version": MODEL_VERSIONS["capacity_prediction"],
        "algorithm_type": "trained_ml_model",
        "data_source": data_source,
        "is_production_ready": data_source != "synthetic_benchmark" and len(df_model) >= MIN_CAPACITY_TRAINING_ROWS,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "feature_columns": FEATURE_COLS,
        "estimator": best_estimator,
        "residual_quantiles": {"q10": q10, "q90": q90, "q025": q025, "q975": q975, "std": residual_std},
        "vehicle_mix_profiles": mix_profiles,
        "metrics_holdout": comparison[best_name]["metrics"],
    }

    model_path = MODELS_DIR / "capacity_predictor.joblib"
    joblib.dump(bundle, model_path)

    report = {
        "feature": "workshop_capacity_prediction",
        "model_version": MODEL_VERSIONS["capacity_prediction"],
        "data_source": data_source,
        "is_production_ready": bundle["is_production_ready"],
        "trained_at": bundle["trained_at"],
        "dataset_path": str(source_path),
        "split_strategy": "chronological_time_split_no_leakage",
        "train_rows": int(len(train_df)),
        "test_rows": int(len(test_df)),
        "train_date_range": [str(train_df["date"].min().date()), str(train_df["date"].max().date())],
        "test_date_range": [str(test_df["date"].min().date()), str(test_df["date"].max().date())],
        "selected_model": best_name,
        "model_comparison": comparison,
        "residual_intervals": {
            "p80_lower_offset": round(q10, 3),
            "p80_upper_offset": round(q90, 3),
            "p95_lower_offset": round(q025, 3),
            "p95_upper_offset": round(q975, 3),
            "residual_std": round(residual_std, 3),
        },
        "feature_importance": feature_importance,
        "model_coefficients_standardized": model_coefficients,
        "selection_criterion": "chronological_holdout_mae",
        "data_quality": dq_report,
        "model_artifact_path": str(model_path),
        "limitations": [
            "Trained on synthetic benchmark data for pipeline validation."
            if data_source == "synthetic_benchmark"
            else "Trained on exported historical workshop booking data.",
            "Accuracy may degrade on brand-new workshops with fewer than 14 days of history.",
            "External events not encoded in features (strikes, extreme weather, sudden closures) cannot be anticipated.",
        ],
    }

    report_path = REPORTS_DIR / "capacity_evaluation.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report
