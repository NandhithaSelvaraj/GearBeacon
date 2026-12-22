# Deployment, Setup & Retraining Guide

## 1. Local Development Setup

**Prerequisites:** Python `3.10+`

```powershell
# From repository root:
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r ai_ml/requirements.txt

# Copy env template (optional for local dev)
Copy-Item ai_ml\.env.example ai_ml\.env

# Run service
uvicorn ai_ml.app.main:app --host 0.0.0.0 --port 8000 --reload
```

Verify health: `GET http://localhost:8000/health` and OpenAPI UI at `http://localhost:8000/docs`.

## 2. Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `AI_ML_ENV` | `development` | Runtime environment label |
| `AI_ML_HOST` | `0.0.0.0` | Bind host |
| `AI_ML_PORT` | `8000` | Bind port |
| `AI_ML_LOG_LEVEL` | `INFO` | Logging verbosity |
| `AI_ML_CORS_ORIGINS` | `http://localhost:3000,http://localhost:5000,http://127.0.0.1:5000` | Allowed CORS origins |
| `AI_ML_API_KEY` | *(empty)* | When set, requires matching `X-API-Key` header on all `/api/v1/*` POST endpoints |
| `AI_ML_PRODUCTION_MODELS_ENABLED` | `false` | When `true` (or when `AI_ML_ENV=production`), strictly blocks all synthetic/non-production ML outputs (including resale benchmark previews) |
| `AI_ML_RANDOM_SEED` | `42` | Reproducible seed for training pipelines |

## 3. Docker Deployment

```bash
docker build -t gearbeacon-ai-ml:1.0.0 ./ai_ml
docker run -d \
  -p 8000:8000 \
  -e AI_ML_API_KEY="replace-with-strong-secret" \
  -e AI_ML_CORS_ORIGINS="https://api.gearbeacon.example" \
  --name gearbeacon-ai-ml \
  gearbeacon-ai-ml:1.0.0
```

The container runs as a non-root user (`appuser`) and includes a built-in `/health` `HEALTHCHECK`.

## 4. Retraining on Real Anonymized MongoDB Exports

Once the Backend accumulates verified production data, export anonymized CSVs (strip all PII first!) into `ai_ml/data/raw/` and run:

```powershell
python -m ai_ml.scripts.train_all `
  --capacity-csv ai_ml/data/raw/capacity_history.csv `
  --resale-csv ai_ml/data/raw/resale_market.csv `
  --maintenance-csv ai_ml/data/raw/maintenance_history.csv `
  --data-source production_export
```

This automatically:
1. Scans for forbidden PII columns (aborts if any are found).
2. Runs data quality analysis (duplicates, missingness, IQR outliers, negative violations).
3. Trains, cross-validates, compares against naive baselines, and selects the best model per task.
4. Writes joblib bundles (`is_production_ready = true` when row thresholds are met) and updated JSON evaluation reports.
5. Unlocks default predictions on `POST /api/v1/resale/predict`.

Restart the FastAPI service (or invoke `clear_model_cache()`) after retraining to load updated artifacts.

## 5. Verification Command

```powershell
python -m unittest discover -s ai_ml/tests -v
```

Latest verified result: **31 tests ran in 1.503s — OK (0 failures, 0 errors)**.
