# GearBeacon AI/ML Architecture

## High-Level Integration Flow

```mermaid
flowchart LR
    subgraph Client["React Frontend (Customer / Workshop / Admin)"]
        UI["UI Modules"]
    end

    subgraph Backend["Node.js / Express Backend + MongoDB"]
        API["REST API Gateway"]
        DB["MongoDB"]
    end

    subgraph AIML["GearBeacon AI/ML Service (Python / FastAPI)"]
        MW["Request ID + PII Guard + Optional X-API-Key"]
        Rules["Rule-Based & Statistical Services\n(Matching, Best Value, Reliability, Preferences)"]
        Hybrid["Hybrid Services\n(Slot Rec, Maintenance Checks + Risk)"]
        ML["Trained ML Artifacts (joblib)\n(Capacity, Resale [Gated], Maintenance)"]
    end

    UI <--> API
    API <--> DB
    API <--> MW
    MW --> Rules
    MW --> Hybrid
    MW --> ML
    Hybrid --> ML
    Rules --> API
```

## Directory Structure

```text
ai_ml/
├── config.py                     # Settings, model versions, PII denylist, thresholds
├── requirements.txt              # Python dependencies
├── Dockerfile                    # Non-root container image with healthcheck
├── .env.example                  # Runtime config template
├── app/
│   ├── main.py                   # FastAPI app, middleware, exception handlers
│   ├── schemas.py                # Pydantic v2 input/output validation contracts
│   ├── security.py               # Optional X-API-Key service-to-service auth
│   └── routers/                  # Feature-grouped REST endpoints
├── services/                     # Pure business/model inference logic (framework-agnostic)
│   ├── matching_service.py       # Feature 1
│   ├── best_value_service.py     # Feature 2
│   ├── capacity_service.py       # Feature 3
│   ├── slot_service.py           # Feature 4
│   ├── preference_service.py     # Feature 5
│   ├── reliability_service.py    # Feature 6
│   ├── resale_service.py         # Feature 7
│   └── maintenance_service.py    # Feature 8
├── ml/                           # Data quality, PII checks, preprocessing & training
│   ├── data_quality.py
│   ├── preprocessing.py
│   ├── synthetic_data.py
│   ├── train_capacity.py
│   ├── train_resale.py
│   └── train_maintenance.py
├── data/
│   ├── raw/                      # Drop-in folder for anonymized real CSV exports
│   └── synthetic/                # Clearly labeled *_synthetic_benchmark.csv files
├── artifacts/
│   ├── models/                   # Serialized joblib model bundles
│   └── reports/                  # Real computed JSON evaluation & data quality reports
├── scripts/
│   ├── generate_data.py
│   └── train_all.py
└── tests/                        # Unit, pipeline, privacy & API integration tests
```

## Key Design Decisions

1. **Clear Separation of Algorithm Types:** Every API response explicitly returns `algorithm_type` (`rule_based_weighted_scoring`, `rule_based_pareto_value`, `statistical_empirical_bayesian`, `statistical_ema_bayesian_update`, `trained_ml_model`, `trained_ml_model_with_data_gate`, `hybrid_ml_and_rule_based`, `exploratory_hybrid_ml_and_rules`) and `model_version`.
2. **Honest Data Provenance:** All trained ML bundles record `data_source` (`synthetic_benchmark` vs `production_export`) and `is_production_ready`. The Resale Value API actively blocks unsupported estimates by default when `is_production_ready` is `False`.
3. **Privacy & Data Minimization:**
   - Middleware rejects JSON POST bodies containing forbidden customer PII fields (`email`, `phone`, `phone_number`, `mobile`, `full_name`, `customer_name`, `first_name`, `last_name`, `password`, `aadhaar`, `pan`, `ssn`, `license_number`, `policy_number`, `card_number`, `cvv`, `street_address`, `home_address`).
   - Training pipelines call `assert_no_pii_columns()` before touching data.
   - Preference learning strictly requires `consent_granted: true` and uses only opaque `customer_ref` tokens.
4. **Zero Direct Database Coupling:** The AI/ML service is stateless at inference time. The Node.js Backend remains the single source of truth for MongoDB reads/writes, booking double-booking locks, authentication, and RBAC.
5. **Explainability & Uncertainty:** Recommendations return factor breakdowns and human-readable reasons; ML predictions return holdout residual uncertainty intervals (80% / 95%) or calibrated probabilities plus sample-size confidence levels.
