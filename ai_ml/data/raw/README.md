# Raw Production Data Directory

Place anonymized CSV exports from MongoDB here when retraining models on real GearBeacon data.
Do NOT commit raw customer PII or production database dumps to Git.

Expected filenames/flags for `python -m ai_ml.scripts.train_all --data-source production_export`:
- `--capacity-csv ai_ml/data/raw/capacity_history.csv`
- `--resale-csv ai_ml/data/raw/resale_market.csv`
- `--maintenance-csv ai_ml/data/raw/maintenance_history.csv`
