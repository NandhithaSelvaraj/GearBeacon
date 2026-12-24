# GearBeacon AI/ML Service

Standalone, modular Python/FastAPI service providing explainable recommendation, statistical scoring, and ML forecasting capabilities for the **GearBeacon** multi-vehicle service management platform.

> **Branch & Scope Boundary:** Developed on the `AI/ML` branch under `ai_ml/`. Does not modify frontend, Node.js backend, or MongoDB code. Integrates with the Backend strictly over documented REST API contracts.

## Feature Overview & Transparency Matrix

| # | Feature | Endpoint | Algorithm Type | Model Version | Real-Data Status |
|---|---|---|---|---|---|
| 1 | Intelligent Workshop Matching | `POST /api/v1/matching/workshops` | Rule-based weighted scoring | `rule-matching-1.0.0` | Ready (deterministic) |
| 2 | Best Value Recommendation | `POST /api/v1/matching/best-value` | Pareto frontier + value index | `pareto-value-1.0.0` | Ready (deterministic) |
| 3 | Workshop Capacity Prediction | `POST /api/v1/capacity/predict` | Trained ML (`ridge_regression` selected) | `capacity-ml-1.0.0` | Synthetic benchmark only (blocked in strict prod mode)\* |
| 4 | Demand-Based Slot Recommendation | `POST /api/v1/slots/recommend` | Hybrid (ML forecast + rules) | `slot-hybrid-1.0.0` | Live capacity fallback in strict prod mode\* |
| 5 | Customer Preference Learning | `POST /api/v1/preferences/learn` | Consent-gated EMA / Bayesian shrinkage | `preference-ema-1.0.0` | Ready (consent required) |
| 6 | Workshop Reliability Indicator | `POST /api/v1/workshops/reliability` | Statistical Beta-Binomial smoothing | `reliability-bayes-1.0.0` | Ready (empirical counts) |
| 7 | Vehicle Resale Value Prediction | `POST /api/v1/resale/predict` | Data-gated ML (`ridge_log_target` selected by 5-fold CV) | `resale-ml-1.0.0` | **Blocked by default & strictly blocked in prod mode**\* |
| 8 | Predictive Maintenance | `POST /api/v1/maintenance/predict` | Hybrid (interval rules + exploratory ML) | `maintenance-hybrid-1.0.0` | Rules ready; ML blocked in strict prod mode\* |

\*Retrain on anonymized MongoDB exports via `python -m ai_ml.scripts.train_all --data-source production_export ...` before relying on ML forecasts in production.

## Quick Start

```powershell
# 1. Install dependencies (Python 3.10+)
pip install -r ai_ml/requirements.txt

# 2. (Optional) Regenerate synthetic benchmark datasets & retrain ML models
python -m ai_ml.scripts.generate_data
python -m ai_ml.scripts.train_all --data-source synthetic_benchmark

# 3. Run unit, pipeline, and API contract tests
python -m unittest discover -s ai_ml/tests -v

# 4. Start the FastAPI server
uvicorn ai_ml.app.main:app --host 0.0.0.0 --port 8000 --reload
```

Interactive OpenAPI docs: `http://localhost:8000/docs`

## Documentation Index

- [AI_ML_ARCHITECTURE.md](docs/AI_ML_ARCHITECTURE.md) — Architecture, module boundaries, privacy & security design
- [API_CONTRACT.md](docs/API_CONTRACT.md) — Complete Node.js ↔ FastAPI REST API contract
- [DATA_AND_PREPROCESSING.md](docs/DATA_AND_PREPROCESSING.md) — Schemas, data quality checks, leakage & PII controls
- [MODEL_EVALUATION_REPORT.md](docs/MODEL_EVALUATION_REPORT.md) — Exact computed evaluation & model comparison metrics
- [DEPLOYMENT_AND_SETUP.md](docs/DEPLOYMENT_AND_SETUP.md) — Environment config, Docker, and real-data retraining guide
