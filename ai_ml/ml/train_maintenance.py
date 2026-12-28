"""Training & evaluation pipeline for Feature 8: Predictive Maintenance (Exploratory).

Compares:
1. DummyClassifier (stratified baseline)
2. LogisticRegression (interpretable linear probability baseline)
3. RandomForestClassifier
4. GradientBoostingClassifier

Evaluates ROC-AUC, Average Precision (PR-AUC), F1, Precision, Recall, and Brier Score
(calibration quality) using stratified train/test split + 5-fold stratified CV.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from ai_ml.config import (
    MIN_MAINTENANCE_TRAINING_ROWS,
    MODEL_VERSIONS,
    MODELS_DIR,
    REPORTS_DIR,
    SYNTHETIC_DATA_DIR,
    settings,
)
from ai_ml.ml.data_quality import analyze_dataframe_quality
from ai_ml.ml.preprocessing import assert_no_pii_columns

CATEGORICAL_COLS: List[str] = ["vehicle_type"]
NUMERIC_COLS: List[str] = [
    "vehicle_age_years",
    "km_driven",
    "km_since_last_service",
    "days_since_last_service",
    "past_issue_count",
    "overdue_service_count",
    "battery_age_months",
    "brake_wear_pct",
    "tire_age_months",
    "avg_monthly_km",
]
TARGET_COL = "needs_maintenance_next_30d"


def _build_preprocessor() -> ColumnTransformer:
    return ColumnTransformer(
        [
            (
                "cat",
                Pipeline(
                    [
                        ("imp", SimpleImputer(strategy="most_frequent")),
                        ("ohe", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
                    ]
                ),
                CATEGORICAL_COLS,
            ),
            (
                "num",
                Pipeline(
                    [
                        ("imp", SimpleImputer(strategy="median")),
                        ("sc", StandardScaler()),
                    ]
                ),
                NUMERIC_COLS,
            ),
        ]
    )


def _clf_metrics(y_true: np.ndarray, y_prob: np.ndarray, threshold: float = 0.5) -> Dict[str, float]:
    y_pred = (y_prob >= threshold).astype(int)
    return {
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_prob)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "brier_score": round(float(brier_score_loss(y_true, y_prob)), 4),
    }


def train_maintenance_model(
    csv_path: Optional[Path] = None,
    data_source: str = "synthetic_benchmark",
    seed: int | None = None,
) -> Dict[str, Any]:
    """Train, compare, evaluate, and save the exploratory predictive maintenance model."""
    random_state = settings.random_seed if seed is None else seed
    source_path = Path(csv_path) if csv_path else (SYNTHETIC_DATA_DIR / "maintenance_synthetic_benchmark.csv")
    df_raw = pd.read_csv(source_path)

    assert_no_pii_columns(df_raw)
    dq_report = analyze_dataframe_quality(
        df_raw,
        dataset_name=source_path.name,
        target_column=TARGET_COL,
        data_source=data_source,
        numeric_non_negative_cols=[c for c in NUMERIC_COLS if c in df_raw.columns],
    )

    df = df_raw.drop_duplicates().dropna(subset=[TARGET_COL]).copy()
    for c in NUMERIC_COLS:
        if c not in df.columns:
            df[c] = np.nan

    X = df[CATEGORICAL_COLS + NUMERIC_COLS]
    y = df[TARGET_COL].astype(int).to_numpy()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=random_state
    )
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=random_state)

    models = {
        "dummy_stratified_baseline": Pipeline(
            [("prep", _build_preprocessor()), ("clf", DummyClassifier(strategy="prior"))]
        ),
        "logistic_regression": Pipeline(
            [("prep", _build_preprocessor()), ("clf", LogisticRegression(max_iter=1000, random_state=random_state))]
        ),
        "random_forest": Pipeline(
            [
                ("prep", _build_preprocessor()),
                (
                    "clf",
                    RandomForestClassifier(
                        n_estimators=220,
                        max_depth=10,
                        min_samples_leaf=5,
                        random_state=random_state,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
        "gradient_boosting": Pipeline(
            [
                ("prep", _build_preprocessor()),
                (
                    "clf",
                    GradientBoostingClassifier(
                        n_estimators=180,
                        max_depth=3,
                        learning_rate=0.05,
                        subsample=0.85,
                        random_state=random_state,
                    ),
                ),
            ]
        ),
    }

    comparison: Dict[str, Dict[str, Any]] = {}
    best_name = ""
    best_cv_auc = -1.0
    best_est = None

    for name, est in models.items():
        cv_auc = cross_val_score(est, X_train, y_train, cv=cv, scoring="roc_auc", n_jobs=-1)
        cv_auc_mean = float(cv_auc.mean())
        est.fit(X_train, y_train)
        probs = est.predict_proba(X_test)[:, 1]
        metrics = _clf_metrics(y_test, probs)
        comparison[name] = {
            "cv_5fold_roc_auc_mean": round(cv_auc_mean, 4),
            "cv_5fold_roc_auc_std": round(float(cv_auc.std()), 4),
            "holdout_metrics": metrics,
        }
        # Select by 5-fold stratified CV ROC-AUC mean
        if cv_auc_mean > best_cv_auc:
            best_cv_auc = cv_auc_mean
            best_name = name
            best_est = est

    # Extract feature importance or standardized coefficients for interpretability
    feature_importance: Dict[str, float] = {}
    model_coefficients: Dict[str, float] = {}
    if best_est is not None and isinstance(best_est, Pipeline):
        prep = best_est.named_steps["prep"]
        clf = best_est.named_steps["clf"]
        feat_names = list(prep.get_feature_names_out())
        if hasattr(clf, "feature_importances_"):
            imps = clf.feature_importances_
            feature_importance = {
                k: round(float(v), 4)
                for k, v in sorted(zip(feat_names, imps), key=lambda kv: -kv[1])
            }
        elif hasattr(clf, "coef_"):
            coefs = np.asarray(clf.coef_[0], dtype=float)
            model_coefficients = {
                k: round(float(v), 4)
                for k, v in sorted(zip(feat_names, coefs), key=lambda kv: -abs(kv[1]))
            }
            abs_sum = max(1e-9, float(np.sum(np.abs(coefs))))
            feature_importance = {
                k: round(float(abs(v) / abs_sum), 4)
                for k, v in sorted(zip(feat_names, coefs), key=lambda kv: -abs(kv[1]))
            }

    is_prod_ready = data_source != "synthetic_benchmark" and len(df) >= MIN_MAINTENANCE_TRAINING_ROWS

    bundle = {
        "model_name": best_name,
        "model_version": MODEL_VERSIONS["predictive_maintenance"],
        "algorithm_type": "exploratory_hybrid_ml_and_rules",
        "data_source": data_source,
        "is_production_ready": is_prod_ready,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "categorical_columns": CATEGORICAL_COLS,
        "numeric_columns": NUMERIC_COLS,
        "estimator": best_est,
        "metrics_holdout": comparison[best_name]["holdout_metrics"],
        "positive_class_rate_train": round(float(y_train.mean()), 4),
    }

    model_path = MODELS_DIR / "maintenance_predictor.joblib"
    joblib.dump(bundle, model_path)

    report = {
        "feature": "predictive_maintenance",
        "model_version": MODEL_VERSIONS["predictive_maintenance"],
        "data_source": data_source,
        "is_production_ready": is_prod_ready,
        "trained_at": bundle["trained_at"],
        "dataset_path": str(source_path),
        "split_strategy": "stratified_80_20_holdout_plus_5fold_cv",
        "selection_criterion": "cv_5fold_roc_auc_mean",
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "positive_rate_overall": round(float(y.mean()), 4),
        "selected_model": best_name,
        "model_comparison": comparison,
        "feature_importance": feature_importance,
        "model_coefficients_standardized": model_coefficients,
        "data_quality": dq_report,
        "model_artifact_path": str(model_path),
        "limitations": [
            "Exploratory model trained on synthetic benchmark data; real fleet failure/service logs required before clinical/safety reliance."
            if data_source == "synthetic_benchmark"
            else "Trained on supplied service history dataset; monitor calibration drift over time.",
            "Does not replace certified physical mechanic inspection or OEM diagnostic scan.",
            "Sensor telemetry (OBD-II codes, vibration, temperature) is not yet available in base records.",
        ],
    }

    report_path = REPORTS_DIR / "maintenance_evaluation.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report
