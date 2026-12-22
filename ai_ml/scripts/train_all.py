"""Run data quality analysis, train, compare, and evaluate all GearBeacon ML pipelines.

Usage:
    python -m ai_ml.scripts.train_all
    python -m ai_ml.scripts.train_all --capacity-csv path/to/real.csv --data-source production_export
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ai_ml.config import REPORTS_DIR, SYNTHETIC_DATA_DIR
from ai_ml.ml.synthetic_data import save_all_synthetic_benchmarks
from ai_ml.ml.train_capacity import train_capacity_model
from ai_ml.ml.train_maintenance import train_maintenance_model
from ai_ml.ml.train_resale import train_resale_model


def main() -> None:
    parser = argparse.ArgumentParser(description="Train GearBeacon AI/ML models")
    parser.add_argument("--capacity-csv", type=Path, default=None)
    parser.add_argument("--resale-csv", type=Path, default=None)
    parser.add_argument("--maintenance-csv", type=Path, default=None)
    parser.add_argument(
        "--data-source",
        type=str,
        default="synthetic_benchmark",
        choices=["synthetic_benchmark", "production_export"],
        help="Explicit provenance tag for training datasets.",
    )
    args = parser.parse_args()

    if args.data_source == "synthetic_benchmark" and not (SYNTHETIC_DATA_DIR / "capacity_synthetic_benchmark.csv").exists():
        save_all_synthetic_benchmarks()

    cap_report = train_capacity_model(args.capacity_csv, data_source=args.data_source)
    resale_report = train_resale_model(args.resale_csv, data_source=args.data_source)
    maint_report = train_maintenance_model(args.maintenance_csv, data_source=args.data_source)

    summary = {
        "data_source": args.data_source,
        "capacity": {
            "selected_model": cap_report["selected_model"],
            "holdout": cap_report["model_comparison"][cap_report["selected_model"]]["metrics"],
            "is_production_ready": cap_report["is_production_ready"],
        },
        "resale": {
            "selected_model": resale_report["selected_model"],
            "holdout": resale_report["model_comparison"][resale_report["selected_model"]]["holdout_metrics"],
            "is_production_ready": resale_report["is_production_ready"],
        },
        "maintenance": {
            "selected_model": maint_report["selected_model"],
            "holdout": maint_report["model_comparison"][maint_report["selected_model"]]["holdout_metrics"],
            "is_production_ready": maint_report["is_production_ready"],
        },
    }
    (REPORTS_DIR / "training_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
