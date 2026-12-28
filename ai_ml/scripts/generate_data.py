"""Generate reproducible synthetic benchmark datasets for pipeline validation."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ai_ml.ml.synthetic_data import save_all_synthetic_benchmarks


def main() -> None:
    paths = save_all_synthetic_benchmarks()
    print(json.dumps({"data_source": "synthetic_benchmark", "generated_files": paths}, indent=2))


if __name__ == "__main__":
    main()
