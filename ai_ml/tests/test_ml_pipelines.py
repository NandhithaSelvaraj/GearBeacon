"""Tests for data quality analysis, PII guards, preprocessing leakage prevention, and saved reports."""

from __future__ import annotations

import json
import unittest

import pandas as pd

from ai_ml.config import REPORTS_DIR
from ai_ml.ml.data_quality import analyze_dataframe_quality
from ai_ml.ml.preprocessing import assert_no_pii_columns, build_capacity_lag_features, find_forbidden_pii_keys


class TestDataQualityAndPrivacy(unittest.TestCase):
    def test_pii_detection_in_payload(self) -> None:
        hits = find_forbidden_pii_keys({"customer_ref": "abc", "nested": {"email": "x@y.com", "phone": "123"}})
        self.assertIn("nested.email", hits)
        self.assertIn("nested.phone", hits)

    def test_workshop_name_not_flagged_as_pii(self) -> None:
        hits = find_forbidden_pii_keys({"workshops": [{"workshop_id": "W1", "name": "Royal Motors"}]})
        self.assertEqual(hits, [])

    def test_assert_no_pii_columns_raises(self) -> None:
        df = pd.DataFrame([{"email": "a@b.com", "km_driven": 1000}])
        with self.assertRaises(ValueError):
            assert_no_pii_columns(df)

    def test_data_quality_analyzer_reports_missing_and_dupes(self) -> None:
        df = pd.DataFrame(
            [
                {"a": 1.0, "b": 10, "target": 5},
                {"a": 1.0, "b": 10, "target": 5},
                {"a": None, "b": -2, "target": 7},
            ]
        )
        rep = analyze_dataframe_quality(df, "unit_test.csv", "target", "test", numeric_non_negative_cols=["b"])
        self.assertEqual(rep["duplicate_rows"], 1)
        self.assertEqual(rep["missing_values"]["a"]["missing_count"], 1)
        self.assertEqual(rep["negative_value_violations"]["b"], 1)
        self.assertTrue(rep["passed_privacy_check"])

    def test_lag_features_have_zero_target_leakage(self) -> None:
        df = pd.DataFrame(
            [
                {"workshop_id": "W1", "date": f"2026-01-{d:02d}", "total_bookings": d * 10}
                for d in range(1, 10)
            ]
        )
        feat = build_capacity_lag_features(df)
        # Day 5 (total_bookings=50) must have lag_1 = 40 and rolling_mean_7 = mean(10,20,30,40) = 25
        day5 = feat[feat["date"] == "2026-01-05"].iloc[0]
        self.assertEqual(day5["lag_1"], 40.0)
        self.assertEqual(day5["rolling_mean_7"], 25.0)

    def test_saved_evaluation_reports_exist_and_flag_synthetic(self) -> None:
        for fname in ("capacity_evaluation.json", "resale_evaluation.json", "maintenance_evaluation.json"):
            p = REPORTS_DIR / fname
            self.assertTrue(p.exists(), f"Missing report: {fname}")
            data = json.loads(p.read_text(encoding="utf-8"))
            self.assertEqual(data["data_source"], "synthetic_benchmark")
            self.assertFalse(data["is_production_ready"])
            self.assertIn("selected_model", data)
            self.assertIn("model_comparison", data)
            self.assertIn("selection_criterion", data)

        cap = json.loads((REPORTS_DIR / "capacity_evaluation.json").read_text(encoding="utf-8"))
        self.assertTrue(len(cap["feature_importance"]) > 0)
        self.assertTrue(len(cap["model_coefficients_standardized"]) > 0)
        self.assertIn("ts_cv_5fold_mae_mean", cap["model_comparison"]["ridge_regression"])

        resale = json.loads((REPORTS_DIR / "resale_evaluation.json").read_text(encoding="utf-8"))
        self.assertEqual(resale["selection_criterion"], "cv_5fold_mae_mean")
        self.assertIsInstance(resale["reference_year"], int)

        maint = json.loads((REPORTS_DIR / "maintenance_evaluation.json").read_text(encoding="utf-8"))
        self.assertEqual(maint["selection_criterion"], "cv_5fold_roc_auc_mean")
        self.assertTrue(len(maint["feature_importance"]) > 0)


if __name__ == "__main__":
    unittest.main()
