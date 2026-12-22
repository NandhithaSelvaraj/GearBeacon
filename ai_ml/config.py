"""Central configuration, constants, and privacy guards for GearBeacon AI/ML."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, FrozenSet, Tuple

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
RAW_DATA_DIR = DATA_DIR / "raw"
SYNTHETIC_DATA_DIR = DATA_DIR / "synthetic"
ARTIFACTS_DIR = BASE_DIR / "artifacts"
MODELS_DIR = ARTIFACTS_DIR / "models"
REPORTS_DIR = ARTIFACTS_DIR / "reports"

# Ensure directory structure exists at runtime
for _dir in (RAW_DATA_DIR, SYNTHETIC_DATA_DIR, MODELS_DIR, REPORTS_DIR):
    _dir.mkdir(parents=True, exist_ok=True)

SERVICE_VERSION = "1.0.0"
API_PREFIX = "/api/v1"

VEHICLE_CATEGORIES: Tuple[str, ...] = ("two_wheeler", "car", "commercial", "other")
VEHICLE_CONDITIONS: Tuple[str, ...] = ("excellent", "good", "fair", "poor")

# Fields disallowed in AI/ML payloads to enforce data minimization & privacy
FORBIDDEN_PII_FIELDS: FrozenSet[str] = frozenset(
    {
        "email",
        "phone",
        "phone_number",
        "mobile",
        "full_name",
        "customer_name",
        "first_name",
        "last_name",
        "password",
        "password_hash",
        "ssn",
        "aadhaar",
        "pan",
        "license_number",
        "policy_number",
        "card_number",
        "cvv",
        "street_address",
        "home_address",
    }
)

# Minimum recommended samples to consider a real-data ML model adequately supported
MIN_CAPACITY_TRAINING_ROWS = 180
MIN_RESALE_TRAINING_ROWS = 200
MIN_MAINTENANCE_TRAINING_ROWS = 200

# Model versions for clear contract traceability
MODEL_VERSIONS: Dict[str, str] = {
    "workshop_matching": "rule-matching-1.0.0",
    "best_value": "pareto-value-1.0.0",
    "capacity_prediction": "capacity-ml-1.0.0",
    "slot_recommendation": "slot-hybrid-1.0.0",
    "preference_learning": "preference-ema-1.0.0",
    "reliability_indicator": "reliability-bayes-1.0.0",
    "resale_prediction": "resale-ml-1.0.0",
    "predictive_maintenance": "maintenance-hybrid-1.0.0",
}


@dataclass(frozen=True)
class Settings:
    env: str = field(default_factory=lambda: os.getenv("AI_ML_ENV", "development"))
    host: str = field(default_factory=lambda: os.getenv("AI_ML_HOST", "0.0.0.0"))
    port: int = field(default_factory=lambda: int(os.getenv("AI_ML_PORT", "8000")))
    log_level: str = field(default_factory=lambda: os.getenv("AI_ML_LOG_LEVEL", "INFO"))
    cors_origins: Tuple[str, ...] = field(
        default_factory=lambda: tuple(
            o.strip()
            for o in os.getenv(
                "AI_ML_CORS_ORIGINS",
                "http://localhost:3000,http://localhost:5000,http://127.0.0.1:5000",
            ).split(",")
            if o.strip()
        )
    )
    api_key: str = field(default_factory=lambda: os.getenv("AI_ML_API_KEY", "").strip())
    production_models_enabled: bool = field(
        default_factory=lambda: os.getenv("AI_ML_PRODUCTION_MODELS_ENABLED", "false").lower() == "true"
    )
    random_seed: int = field(default_factory=lambda: int(os.getenv("AI_ML_RANDOM_SEED", "42")))

    @property
    def strict_production_mode(self) -> bool:
        """True when production model enforcement is active (via env or flag)."""
        return self.production_models_enabled or self.env.strip().lower() == "production"


settings = Settings()
