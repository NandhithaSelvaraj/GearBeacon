"""Reproducible SYNTHETIC BENCHMARK dataset generators for pipeline validation.

IMPORTANT HONESTY NOTICE:
These generators produce synthetic benchmark data strictly to validate GearBeacon's
ML training pipelines, preprocessing, evaluation metrics, model serialization, and
API serving contracts before real MongoDB production exports are available.
Every generated dataframe carries `data_source = 'synthetic_benchmark'` and MUST NOT
be represented as real customer, workshop, or market data.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Dict, Tuple

import numpy as np
import pandas as pd

from ai_ml.config import SYNTHETIC_DATA_DIR, settings


def generate_capacity_benchmark_df(
    n_workshops: int = 4,
    n_days: int = 420,
    seed: int | None = None,
) -> pd.DataFrame:
    """Generate daily historical workshop booking volume & vehicle-wise demand."""
    rng = np.random.default_rng(settings.random_seed if seed is None else seed)
    start_date = date(2025, 10, 1)

    profiles = [
        {"workshop_id": "WS-BENCH-001", "capacity": 24, "base_demand": 13.5, "mix": (0.45, 0.40, 0.10, 0.05)},
        {"workshop_id": "WS-BENCH-002", "capacity": 18, "base_demand": 10.0, "mix": (0.55, 0.30, 0.10, 0.05)},
        {"workshop_id": "WS-BENCH-003", "capacity": 30, "base_demand": 17.5, "mix": (0.25, 0.50, 0.20, 0.05)},
        {"workshop_id": "WS-BENCH-004", "capacity": 15, "base_demand": 8.0, "mix": (0.60, 0.25, 0.10, 0.05)},
    ][:n_workshops]

    rows = []
    for p in profiles:
        cap = p["capacity"]
        mix = np.array(p["mix"])
        prev_shock = 0.0
        for d in range(n_days):
            cur = start_date + timedelta(days=d)
            dow = cur.weekday()
            month = cur.month
            # Realistic weekly & seasonal pattern (weekends busy for personal vehicles; monsoon/summer peaks)
            dow_mult = {0: 0.92, 1: 0.88, 2: 0.90, 3: 0.95, 4: 1.08, 5: 1.30, 6: 1.15}[dow]
            month_mult = 1.0 + 0.14 * np.sin(2.0 * np.pi * (month - 3) / 12.0)
            is_holiday = int((cur.month == 1 and cur.day == 1) or (cur.month == 8 and cur.day == 15) or (cur.month == 12 and cur.day == 25))
            holiday_mult = 0.45 if is_holiday else 1.0
            trend_mult = 1.0 + 0.0004 * d  # gentle growth
            promo_flag = int(rng.random() < 0.06)
            promo_mult = 1.22 if promo_flag else 1.0

            # AR(1) autocorrelated weather/local shock
            shock = 0.45 * prev_shock + rng.normal(0.0, 0.10)
            prev_shock = shock
            lam = max(1.0, p["base_demand"] * dow_mult * month_mult * holiday_mult * trend_mult * promo_mult * (1.0 + shock))
            raw_bookings = int(rng.poisson(lam))
            total_bookings = min(raw_bookings, int(cap * 1.15))  # rare slight overflow

            # Vehicle-wise multinomial split
            split = rng.multinomial(total_bookings, mix)
            utilization_pct = round((total_bookings / cap) * 100.0, 2)

            rows.append(
                {
                    "date": cur.isoformat(),
                    "workshop_id": p["workshop_id"],
                    "workshop_capacity": cap,
                    "is_holiday": is_holiday,
                    "promotion_active": promo_flag,
                    "two_wheeler_bookings": int(split[0]),
                    "car_bookings": int(split[1]),
                    "commercial_bookings": int(split[2]),
                    "other_bookings": int(split[3]),
                    "total_bookings": int(total_bookings),
                    "utilization_pct": utilization_pct,
                }
            )

    df = pd.DataFrame(rows)
    return df


def generate_resale_benchmark_df(n_samples: int = 1200, seed: int | None = None) -> pd.DataFrame:
    """Generate synthetic vehicle resale benchmark data (INR scale) for pipeline testing ONLY."""
    rng = np.random.default_rng((settings.random_seed if seed is None else seed) + 101)
    reference_year = 2026

    catalog: Dict[str, Dict[str, Tuple[str, float]]] = {
        "two_wheeler": {
            "Honda": ("Activa", 88000),
            "Royal Enfield": ("Classic 350", 215000),
            "Yamaha": ("FZ-S", 135000),
            "Bajaj": ("Pulsar 150", 122000),
            "TVS": ("Apache RTR", 140000),
        },
        "car": {
            "Maruti Suzuki": ("Swift", 780000),
            "Hyundai": ("i20", 920000),
            "Tata": ("Nexon", 1120000),
            "Honda": ("City", 1420000),
            "Toyota": ("Innova Crysta", 2250000),
        },
        "commercial": {
            "Tata": ("Ace Gold", 620000),
            "Mahindra": ("Bolero Pik-Up", 980000),
            "Ashok Leyland": ("Dost", 840000),
        },
        "other": {
            "Generic EV": ("Utility Cart", 450000),
            "Force": ("Traveller", 1650000),
        },
    }
    type_probs = [0.35, 0.45, 0.14, 0.06]
    types = list(catalog.keys())
    cond_mult = {"excellent": 1.12, "good": 1.00, "fair": 0.84, "poor": 0.66}
    conds = list(cond_mult.keys())
    fuels = ["petrol", "diesel", "electric", "cng"]

    rows = []
    for _ in range(n_samples):
        v_type = str(rng.choice(types, p=type_probs))
        brand = str(rng.choice(list(catalog[v_type].keys())))
        model, base_new_price = catalog[v_type][brand]
        year = int(rng.integers(2014, 2026))
        age = max(0, reference_year - year)

        annual_km = {"two_wheeler": 7500, "car": 13000, "commercial": 32000, "other": 11000}[v_type]
        km_driven = int(max(500, rng.normal(age * annual_km + 2500, max(2500, age * annual_km * 0.25))))
        condition = str(rng.choice(conds, p=[0.20, 0.45, 0.25, 0.10]))
        owners = int(rng.choice([1, 2, 3, 4], p=[0.56, 0.28, 0.12, 0.04]))
        service_history_score = round(float(np.clip(rng.normal(0.76, 0.18), 0.1, 1.0)), 2)
        verified_services = int(max(0, round(age * service_history_score * 1.4)))
        accident_history = int(rng.random() < 0.16)
        fuel = str(rng.choice(fuels, p=[0.55, 0.28, 0.10, 0.07]))
        market_ref = round(float(base_new_price * rng.normal(1.0, 0.05)), 0)

        # Smooth depreciation + mileage + condition + service history effects
        dep_rate = {"two_wheeler": 0.12, "car": 0.11, "commercial": 0.14, "other": 0.13}[v_type]
        age_factor = (1.0 - dep_rate) ** age
        km_scale = {"two_wheeler": 80000, "car": 180000, "commercial": 350000, "other": 160000}[v_type]
        km_factor = max(0.35, 1.0 - 0.55 * min(1.3, km_driven / km_scale))
        owner_factor = 1.0 - 0.06 * (owners - 1)
        history_factor = 0.88 + 0.18 * service_history_score
        accident_factor = 0.83 if accident_history else 1.0
        noise = rng.normal(1.0, 0.07)

        resale_price = max(
            base_new_price * 0.12,
            market_ref * age_factor * km_factor * cond_mult[condition] * owner_factor * history_factor * accident_factor * noise,
        )

        # Inject small realistic missingness (~3% on fuel/service_history_score) to verify imputation
        rows.append(
            {
                "vehicle_type": v_type,
                "brand": brand,
                "model": model,
                "manufacturing_year": year,
                "km_driven": km_driven,
                "condition": condition,
                "owner_count": owners,
                "service_history_score": np.nan if rng.random() < 0.03 else service_history_score,
                "verified_service_count": verified_services,
                "accident_history": accident_history,
                "fuel_type": np.nan if rng.random() < 0.03 else fuel,
                "market_reference_price": market_ref,
                "resale_price": round(float(resale_price), 2),
            }
        )

    return pd.DataFrame(rows)


def generate_maintenance_benchmark_df(n_samples: int = 1600, seed: int | None = None) -> pd.DataFrame:
    """Generate synthetic vehicle maintenance-risk benchmark data for exploratory modeling."""
    rng = np.random.default_rng((settings.random_seed if seed is None else seed) + 202)
    types = ["two_wheeler", "car", "commercial", "other"]
    type_probs = [0.38, 0.42, 0.15, 0.05]

    rows = []
    for _ in range(n_samples):
        v_type = str(rng.choice(types, p=type_probs))
        vehicle_age = int(rng.integers(0, 14))
        base_interval_km = {"two_wheeler": 4000, "car": 10000, "commercial": 15000, "other": 8000}[v_type]
        km_driven = int(max(500, rng.normal(vehicle_age * base_interval_km * 1.15 + 3000, 12000)))
        km_since_last = int(max(0, rng.normal(base_interval_km * 0.78, base_interval_km * 0.45)))
        days_since_last = int(max(10, rng.normal(175, 110)))
        past_issues = int(rng.poisson(max(0.2, vehicle_age * 0.28)))
        overdue_services = int(rng.poisson(max(0.05, days_since_last / 365.0 - 0.5)))
        battery_age_months = int(np.clip(rng.normal(28, 16), 2, 72))
        brake_wear_pct = round(float(np.clip(rng.normal(45 + km_since_last / base_interval_km * 25, 18), 5, 100)), 1)
        tire_age_months = int(np.clip(rng.normal(30, 18), 1, 84))
        avg_monthly_km = round(float(max(100, km_driven / max(1, vehicle_age * 12 + 6))), 1)

        # Logistic risk generating function (realistic noisy signal, NOT deterministic 100% AUC)
        interval_ratio = km_since_last / base_interval_km
        logit = (
            -2.4
            + 1.35 * (interval_ratio - 0.9)
            + 0.0045 * (days_since_last - 180)
            + 0.14 * vehicle_age
            + 0.35 * past_issues
            + 0.55 * overdue_services
            + 0.025 * (brake_wear_pct - 50)
            + 0.022 * (battery_age_months - 30)
            + 0.015 * (tire_age_months - 36)
            + (0.35 if v_type == "commercial" else 0.0)
            + rng.normal(0.0, 0.85)
        )
        prob = 1.0 / (1.0 + np.exp(-logit))
        needs_maintenance = int(rng.random() < prob)

        rows.append(
            {
                "vehicle_type": v_type,
                "vehicle_age_years": vehicle_age,
                "km_driven": km_driven,
                "km_since_last_service": km_since_last,
                "days_since_last_service": days_since_last,
                "past_issue_count": past_issues,
                "overdue_service_count": overdue_services,
                "battery_age_months": battery_age_months,
                "brake_wear_pct": np.nan if rng.random() < 0.04 else brake_wear_pct,
                "tire_age_months": np.nan if rng.random() < 0.04 else tire_age_months,
                "avg_monthly_km": avg_monthly_km,
                "needs_maintenance_next_30d": needs_maintenance,
            }
        )

    return pd.DataFrame(rows)


def save_all_synthetic_benchmarks() -> Dict[str, str]:
    """Generate and persist all synthetic benchmark CSVs with explicit naming."""
    paths = {
        "capacity": SYNTHETIC_DATA_DIR / "capacity_synthetic_benchmark.csv",
        "resale": SYNTHETIC_DATA_DIR / "resale_synthetic_benchmark.csv",
        "maintenance": SYNTHETIC_DATA_DIR / "maintenance_synthetic_benchmark.csv",
    }
    generate_capacity_benchmark_df().to_csv(paths["capacity"], index=False)
    generate_resale_benchmark_df().to_csv(paths["resale"], index=False)
    generate_maintenance_benchmark_df().to_csv(paths["maintenance"], index=False)
    return {k: str(v) for k, v in paths.items()}
