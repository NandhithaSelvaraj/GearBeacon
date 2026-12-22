"""Data quality analysis utilities for GearBeacon ML datasets."""

from __future__ import annotations

from typing import Any, Dict, List

import numpy as np
import pandas as pd

from ai_ml.config import FORBIDDEN_PII_FIELDS


def analyze_dataframe_quality(
    df: pd.DataFrame,
    dataset_name: str,
    target_column: str,
    data_source: str,
    numeric_non_negative_cols: List[str] | None = None,
) -> Dict[str, Any]:
    """Inspect a dataframe for completeness, duplicates, outliers, target stats, and PII columns."""
    n_rows, n_cols = df.shape
    duplicate_rows = int(df.duplicated().sum())

    # PII column scan
    lower_cols = {c.lower(): c for c in df.columns}
    detected_pii_cols = sorted(lower_cols[c] for c in lower_cols if c in FORBIDDEN_PII_FIELDS)

    missing_summary: Dict[str, Dict[str, Any]] = {}
    for col in df.columns:
        miss = int(df[col].isna().sum())
        if miss > 0:
            missing_summary[col] = {
                "missing_count": miss,
                "missing_pct": round((miss / max(n_rows, 1)) * 100.0, 2),
            }

    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    outlier_summary: Dict[str, Dict[str, Any]] = {}
    negative_violations: Dict[str, int] = {}

    for col in numeric_cols:
        series = df[col].dropna()
        if series.empty:
            continue
        q1 = float(series.quantile(0.25))
        q3 = float(series.quantile(0.75))
        iqr = q3 - q1
        if iqr > 0:
            lo = q1 - 1.5 * iqr
            hi = q3 + 1.5 * iqr
            outlier_count = int(((series < lo) | (series > hi)).sum())
            if outlier_count > 0:
                outlier_summary[col] = {
                    "iqr_outlier_count": outlier_count,
                    "iqr_outlier_pct": round((outlier_count / len(series)) * 100.0, 2),
                    "min": round(float(series.min()), 2),
                    "max": round(float(series.max()), 2),
                    "median": round(float(series.median()), 2),
                }
        if numeric_non_negative_cols and col in numeric_non_negative_cols:
            neg_count = int((series < 0).sum())
            if neg_count > 0:
                negative_violations[col] = neg_count

    target_info: Dict[str, Any] = {"present": target_column in df.columns}
    if target_column in df.columns:
        t = df[target_column].dropna()
        if pd.api.types.is_numeric_dtype(t) and t.nunique() > 10:
            target_info.update(
                {
                    "type": "continuous",
                    "missing_count": int(df[target_column].isna().sum()),
                    "min": round(float(t.min()), 2),
                    "max": round(float(t.max()), 2),
                    "mean": round(float(t.mean()), 2),
                    "std": round(float(t.std()), 2),
                }
            )
        else:
            counts = t.value_counts(dropna=False).to_dict()
            target_info.update(
                {
                    "type": "discrete",
                    "missing_count": int(df[target_column].isna().sum()),
                    "class_counts": {str(k): int(v) for k, v in counts.items()},
                }
            )

    issues: List[str] = []
    if detected_pii_cols:
        issues.append(f"PRIVACY WARNING: Forbidden PII columns detected: {detected_pii_cols}")
    if duplicate_rows > 0:
        issues.append(f"Found {duplicate_rows} exact duplicate row(s); deduplicated before training.")
    if negative_violations:
        issues.append(f"Negative values in non-negative columns: {negative_violations}")

    return {
        "dataset_name": dataset_name,
        "data_source": data_source,
        "row_count": n_rows,
        "column_count": n_cols,
        "columns": list(df.columns),
        "duplicate_rows": duplicate_rows,
        "detected_pii_columns": detected_pii_cols,
        "missing_values": missing_summary,
        "numeric_outliers_iqr": outlier_summary,
        "negative_value_violations": negative_violations,
        "target_summary": target_info,
        "quality_issues": issues,
        "passed_privacy_check": len(detected_pii_cols) == 0,
    }
