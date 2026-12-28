"""Shared preprocessing helpers and privacy/PII enforcement guards."""

from __future__ import annotations

from typing import Any, Dict, List, Set

import numpy as np
import pandas as pd

from ai_ml.config import FORBIDDEN_PII_FIELDS


def find_forbidden_pii_keys(payload: Any, path: str = "") -> List[str]:
    """Recursively scan nested dicts/lists for forbidden PII field names."""
    hits: List[str] = []
    if isinstance(payload, dict):
        for k, v in payload.items():
            key_lower = str(k).strip().lower()
            full_path = f"{path}.{k}" if path else str(k)
            if key_lower in FORBIDDEN_PII_FIELDS:
                hits.append(full_path)
            hits.extend(find_forbidden_pii_keys(v, full_path))
    elif isinstance(payload, list):
        for idx, item in enumerate(payload[:50]):  # bound scan cost on large batches
            hits.extend(find_forbidden_pii_keys(item, f"{path}[{idx}]"))
    return hits


def strip_pii_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Drop any forbidden PII columns before training or analysis."""
    keep = [c for c in df.columns if str(c).strip().lower() not in FORBIDDEN_PII_FIELDS]
    return df[keep].copy()


def assert_no_pii_columns(df: pd.DataFrame) -> None:
    """Raise ValueError if a dataframe contains forbidden PII columns."""
    found: Set[str] = {c for c in df.columns if str(c).strip().lower() in FORBIDDEN_PII_FIELDS}
    if found:
        raise ValueError(f"Training dataset contains forbidden PII columns: {sorted(found)}")


def add_calendar_features(df: pd.DataFrame, date_col: str = "date") -> pd.DataFrame:
    """Add cyclical calendar features without mutating the caller's dataframe."""
    out = df.copy()
    dt = pd.to_datetime(out[date_col])
    out["day_of_week"] = dt.dt.dayofweek
    out["is_weekend"] = (dt.dt.dayofweek >= 5).astype(int)
    out["month"] = dt.dt.month
    out["day_of_month"] = dt.dt.day
    out["week_of_year"] = dt.dt.isocalendar().week.astype(int)

    # Cyclical encodings preserve adjacency (e.g., Dec -> Jan, Sun -> Mon)
    out["dow_sin"] = np.sin(2.0 * np.pi * out["day_of_week"] / 7.0)
    out["dow_cos"] = np.cos(2.0 * np.pi * out["day_of_week"] / 7.0)
    out["month_sin"] = np.sin(2.0 * np.pi * out["month"] / 12.0)
    out["month_cos"] = np.cos(2.0 * np.pi * out["month"] / 12.0)
    return out


def build_capacity_lag_features(df: pd.DataFrame) -> pd.DataFrame:
    """Build strictly past-looking lag and rolling features per workshop (zero leakage)."""
    out = df.sort_values(["workshop_id", "date"]).copy()
    grp = out.groupby("workshop_id")["total_bookings"]
    out["lag_1"] = grp.shift(1)
    out["lag_7"] = grp.shift(7)
    out["lag_14"] = grp.shift(14)
    # Shift(1) BEFORE rolling ensures target day is NEVER included in its own feature
    out["rolling_mean_7"] = grp.transform(lambda s: s.shift(1).rolling(7, min_periods=1).mean())
    out["rolling_std_7"] = grp.transform(lambda s: s.shift(1).rolling(7, min_periods=2).std()).fillna(0.0)
    out["rolling_mean_14"] = grp.transform(lambda s: s.shift(1).rolling(14, min_periods=1).mean())
    out = add_calendar_features(out, "date")
    return out
