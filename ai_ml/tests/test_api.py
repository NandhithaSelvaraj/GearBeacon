"""FastAPI endpoint contract, validation, PII guard, production-gating, and auth tests."""

from __future__ import annotations

import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from ai_ml import config
from ai_ml.app.main import app


class TestFastAPIEndpoints(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)

    def test_health_ready_and_registry(self) -> None:
        r_health = self.client.get("/health")
        self.assertEqual(r_health.status_code, 200)
        self.assertEqual(r_health.json()["status"], "ok")
        self.assertIn("X-Request-ID", r_health.headers)

        r_ready = self.client.get("/ready")
        self.assertEqual(r_ready.status_code, 200)
        self.assertEqual(r_ready.json()["status"], "ready")
        self.assertIn("strict_production_mode", r_ready.json())

        r_models = self.client.get("/api/v1/models")
        self.assertEqual(r_models.status_code, 200)
        self.assertEqual(len(r_models.json()["features"]), 8)
        self.assertIn("strict_production_mode", r_models.json())

    def test_openapi_declares_response_schemas(self) -> None:
        schema = self.client.get("/openapi.json").json()
        for path, method in [
            ("/health", "get"),
            ("/ready", "get"),
            ("/api/v1/models", "get"),
            ("/api/v1/matching/workshops", "post"),
            ("/api/v1/matching/best-value", "post"),
            ("/api/v1/capacity/predict", "post"),
            ("/api/v1/slots/recommend", "post"),
            ("/api/v1/preferences/learn", "post"),
            ("/api/v1/workshops/reliability", "post"),
            ("/api/v1/resale/predict", "post"),
            ("/api/v1/maintenance/predict", "post"),
        ]:
            resp_200 = schema["paths"][path][method]["responses"]["200"]
            ref = resp_200["content"]["application/json"]["schema"].get("$ref")
            self.assertIsNotNone(ref, f"Missing response_model on {method.upper()} {path}")

    def test_matching_endpoint_and_workshop_name_allowed(self) -> None:
        payload = {
            "request": {
                "vehicle_category": "car",
                "requested_services": ["oil_change"],
                "max_distance_km": 20,
                "budget": 3500,
            },
            "workshops": [
                {
                    "workshop_id": "WS-1",
                    "name": "Apex Auto Care",
                    "supported_vehicle_categories": ["car"],
                    "supported_services": ["oil_change", "alignment"],
                    "distance_km": 4.5,
                    "available_slots": 4,
                    "current_load": 3,
                    "max_capacity": 10,
                    "estimated_price": 2900,
                    "rating": 4.5,
                }
            ],
        }
        r = self.client.post("/api/v1/matching/workshops", json=payload)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["recommendations"][0]["workshop_id"], "WS-1")

    def test_best_value_endpoint(self) -> None:
        payload = {
            "candidates": [
                {"workshop_id": "A", "estimated_price": 2500, "rating": 4.6, "distance_km": 3.0, "available_slots": 5, "reliability_score": 88},
                {"workshop_id": "B", "estimated_price": 1900, "rating": 4.0, "distance_km": 7.0, "available_slots": 2, "reliability_score": 74},
            ]
        }
        r = self.client.post("/api/v1/matching/best-value", json=payload)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["total_evaluated"], 2)

    def test_capacity_and_slots_endpoints(self) -> None:
        r_cap = self.client.post(
            "/api/v1/capacity/predict",
            json={
                "workshop_id": "WS-BENCH-001",
                "workshop_capacity": 20,
                "horizon_days": 5,
                "start_date": "2027-01-10",
                "recent_daily_bookings": [10, 12, 11, 14, 15, 18, 16],
            },
        )
        self.assertEqual(r_cap.status_code, 200)
        self.assertEqual(len(r_cap.json()["forecasts"]), 5)
        self.assertEqual(r_cap.json()["prediction_mode"], "synthetic_benchmark_only")

        r_slot = self.client.post(
            "/api/v1/slots/recommend",
            json={
                "workshop_id": "WS-BENCH-001",
                "workshop_capacity": 20,
                "vehicle_category": "car",
                "preferred_time_window": "morning",
                "candidate_slots": [
                    {"slot_id": "S1", "date": "2027-01-10", "start_time": "09:30", "end_time": "10:30", "slot_capacity": 4, "booked_count": 1},
                    {"slot_id": "S2", "date": "2027-01-10", "start_time": "16:30", "end_time": "17:30", "slot_capacity": 4, "booked_count": 3},
                ],
            },
        )
        self.assertEqual(r_slot.status_code, 200)
        self.assertEqual(r_slot.json()["recommendations"][0]["slot_id"], "S1")
        self.assertTrue(r_slot.json()["capacity_model_available"])

    def test_slot_beyond_30_day_horizon_emits_warning(self) -> None:
        r = self.client.post(
            "/api/v1/slots/recommend",
            json={
                "workshop_id": "W1",
                "workshop_capacity": 10,
                "vehicle_category": "car",
                "candidate_slots": [
                    {"slot_id": "EARLY", "date": "2027-01-01", "start_time": "09:00", "slot_capacity": 4, "booked_count": 0},
                    {"slot_id": "LATE", "date": "2027-03-01", "start_time": "09:00", "slot_capacity": 4, "booked_count": 0},
                ],
            },
        )
        self.assertEqual(r.status_code, 200)
        late = [s for s in r.json()["recommendations"] if s["slot_id"] == "LATE"][0]
        self.assertIsNone(late["predicted_daily_utilization_pct"])
        self.assertEqual(late["predicted_demand_level"], "unavailable")
        self.assertTrue(any("30-day" in w for w in r.json()["warnings"]))

    def test_preferences_reliability_resale_maintenance_endpoints(self) -> None:
        r_pref = self.client.post(
            "/api/v1/preferences/learn",
            json={"customer_ref": "c_hash_123", "consent_granted": False, "booking_history": []},
        )
        self.assertEqual(r_pref.status_code, 200)
        self.assertFalse(r_pref.json()["consent_granted"])

        r_rel = self.client.post(
            "/api/v1/workshops/reliability",
            json={
                "workshop_id": "WS-1",
                "total_requests": 50,
                "accepted_bookings": 46,
                "workshop_cancelled_bookings": 2,
                "completed_bookings": 43,
                "on_time_completed": 39,
                "rework_or_complaint_count": 1,
            },
        )
        self.assertEqual(r_rel.status_code, 200)
        self.assertEqual(r_rel.json()["confidence"]["level"], "high")

        r_resale = self.client.post(
            "/api/v1/resale/predict",
            json={
                "vehicle_type": "two_wheeler",
                "brand": "Honda",
                "model": "Activa",
                "manufacturing_year": 2022,
                "km_driven": 18000,
                "condition": "good",
            },
        )
        self.assertEqual(r_resale.status_code, 200)
        self.assertFalse(r_resale.json()["estimate_supported"])
        self.assertEqual(r_resale.json()["prediction_mode"], "blocked_unverified_data")

        r_maint = self.client.post(
            "/api/v1/maintenance/predict",
            json={
                "vehicle_type": "two_wheeler",
                "vehicle_age_years": 3,
                "km_driven": 22000,
                "km_since_last_service": 4500,
                "days_since_last_service": 210,
            },
        )
        self.assertEqual(r_maint.status_code, 200)
        self.assertIn("rule_based_service_checks", r_maint.json())
        self.assertEqual(r_maint.json()["ml_risk_estimate"]["prediction_mode"], "synthetic_benchmark_only")

    def test_strict_production_mode_blocks_all_synthetic_ml_outputs(self) -> None:
        prod_settings = config.Settings(production_models_enabled=True, env="production")
        with (
            patch("ai_ml.services.resale_service.settings", prod_settings),
            patch("ai_ml.services.capacity_service.settings", prod_settings),
            patch("ai_ml.services.maintenance_service.settings", prod_settings),
        ):
            # Resale blocks even when allow_benchmark_preview=True
            r_resale = self.client.post(
                "/api/v1/resale/predict",
                json={
                    "vehicle_type": "car",
                    "brand": "Honda",
                    "model": "City",
                    "manufacturing_year": 2022,
                    "km_driven": 20000,
                    "condition": "good",
                    "allow_benchmark_preview": True,
                },
            )
            self.assertEqual(r_resale.status_code, 200)
            self.assertFalse(r_resale.json()["estimate_supported"])
            self.assertIsNone(r_resale.json()["predicted_resale_value"])
            self.assertEqual(r_resale.json()["prediction_mode"], "blocked_non_production_model")

            # Capacity refuses synthetic forecasts
            r_cap = self.client.post(
                "/api/v1/capacity/predict",
                json={"workshop_id": "W1", "workshop_capacity": 12, "horizon_days": 3},
            )
            self.assertEqual(r_cap.status_code, 200)
            self.assertFalse(r_cap.json()["available"])
            self.assertEqual(r_cap.json()["forecasts"], [])
            self.assertEqual(r_cap.json()["prediction_mode"], "blocked_non_production_model")

            # Slot recommendation falls back transparently to live slot capacity only
            r_slot = self.client.post(
                "/api/v1/slots/recommend",
                json={
                    "workshop_id": "W1",
                    "workshop_capacity": 12,
                    "vehicle_category": "car",
                    "candidate_slots": [
                        {"slot_id": "S1", "date": "2027-01-10", "start_time": "09:00", "slot_capacity": 4, "booked_count": 1}
                    ],
                },
            )
            self.assertEqual(r_slot.status_code, 200)
            self.assertFalse(r_slot.json()["capacity_model_available"])
            self.assertEqual(r_slot.json()["prediction_mode"], "rule_based_live_capacity_only")
            self.assertIsNone(r_slot.json()["recommendations"][0]["predicted_daily_utilization_pct"])

            # Maintenance suppresses synthetic ML probability while keeping rule-based checks
            r_maint = self.client.post(
                "/api/v1/maintenance/predict",
                json={
                    "vehicle_type": "car",
                    "vehicle_age_years": 5,
                    "km_driven": 60000,
                    "km_since_last_service": 12000,
                    "days_since_last_service": 380,
                },
            )
            self.assertEqual(r_maint.status_code, 200)
            self.assertFalse(r_maint.json()["ml_risk_estimate"]["available"])
            self.assertIsNone(r_maint.json()["ml_risk_estimate"]["probability_next_30d"])
            self.assertEqual(r_maint.json()["ml_risk_estimate"]["prediction_mode"], "blocked_non_production_model")
            self.assertGreaterEqual(len(r_maint.json()["rule_based_service_checks"]), 1)

    def test_pii_guard_rejects_customer_email(self) -> None:
        r = self.client.post(
            "/api/v1/preferences/learn",
            json={"customer_ref": "c_1", "email": "secret@example.com", "consent_granted": True},
        )
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json()["error"], "pii_not_allowed")

    def test_validation_error_on_invalid_reliability_and_embedded_counts(self) -> None:
        r = self.client.post(
            "/api/v1/workshops/reliability",
            json={
                "workshop_id": "WS-BAD",
                "total_requests": 10,
                "accepted_bookings": 20,
                "completed_bookings": 5,
            },
        )
        self.assertEqual(r.status_code, 422)

        r_emb = self.client.post(
            "/api/v1/matching/workshops",
            json={
                "request": {"vehicle_category": "car", "requested_services": ["oil_change"]},
                "workshops": [
                    {
                        "workshop_id": "W1",
                        "supported_vehicle_categories": ["car"],
                        "supported_services": ["oil_change"],
                        "available_slots": 2,
                        "reliability_metrics": {
                            "total_requests": 5,
                            "accepted_bookings": 50,
                            "completed_bookings": 100,
                        },
                    }
                ],
            },
        )
        self.assertEqual(r_emb.status_code, 422)

    def test_validation_error_on_slot_time_and_capacity_bounds(self) -> None:
        base = {"workshop_id": "W1", "workshop_capacity": 10, "vehicle_category": "car"}
        # Invalid hour/minute 99:99
        r_time = self.client.post(
            "/api/v1/slots/recommend",
            json={**base, "candidate_slots": [{"date": "2027-01-10", "start_time": "99:99", "slot_capacity": 4, "booked_count": 0}]},
        )
        self.assertEqual(r_time.status_code, 422)

        # end_time before start_time
        r_order = self.client.post(
            "/api/v1/slots/recommend",
            json={**base, "candidate_slots": [{"date": "2027-01-10", "start_time": "14:00", "end_time": "10:00", "slot_capacity": 4, "booked_count": 0}]},
        )
        self.assertEqual(r_order.status_code, 422)

        # booked_count > slot_capacity
        r_cap = self.client.post(
            "/api/v1/slots/recommend",
            json={**base, "candidate_slots": [{"date": "2027-01-10", "start_time": "10:00", "slot_capacity": 2, "booked_count": 5}]},
        )
        self.assertEqual(r_cap.status_code, 422)

        # negative recent_daily_bookings
        r_neg = self.client.post(
            "/api/v1/slots/recommend",
            json={
                **base,
                "recent_daily_bookings": [5, -1],
                "candidate_slots": [{"date": "2027-01-10", "start_time": "10:00", "slot_capacity": 4, "booked_count": 0}],
            },
        )
        self.assertEqual(r_neg.status_code, 422)

    def test_validation_error_on_custom_weights_and_booking_date(self) -> None:
        ws = [{"workshop_id": "W1", "supported_vehicle_categories": ["car"], "supported_services": ["oil"], "available_slots": 2}]
        req = {"vehicle_category": "car", "requested_services": ["oil"]}

        r_neg = self.client.post("/api/v1/matching/workshops", json={"request": req, "workshops": ws, "custom_weights": {"distance": -5.0}})
        self.assertEqual(r_neg.status_code, 422)

        r_unk = self.client.post("/api/v1/matching/workshops", json={"request": req, "workshops": ws, "custom_weights": {"bogus_key": 1.0}})
        self.assertEqual(r_unk.status_code, 422)

        r_bv = self.client.post(
            "/api/v1/matching/best-value",
            json={"candidates": [{"workshop_id": "A", "estimated_price": 1000, "distance_km": 2, "available_slots": 2}], "custom_weights": {"price": -1.0}},
        )
        self.assertEqual(r_bv.status_code, 422)

        r_date = self.client.post(
            "/api/v1/preferences/learn",
            json={"customer_ref": "c_1", "consent_granted": True, "booking_history": [{"booking_date": "not-a-date"}]},
        )
        self.assertEqual(r_date.status_code, 422)

    def test_api_key_auth_protects_models_and_reports_too(self) -> None:
        fake_settings = config.Settings(api_key="test-secret-key")
        with patch("ai_ml.app.security.settings", fake_settings):
            # Health & ready remain public for probes
            self.assertEqual(self.client.get("/health").status_code, 200)
            self.assertEqual(self.client.get("/ready").status_code, 200)

            # Sensitive endpoints require X-API-Key
            self.assertEqual(self.client.get("/api/v1/models").status_code, 401)
            self.assertEqual(self.client.get("/api/v1/models/reports/capacity_evaluation.json").status_code, 401)
            self.assertEqual(
                self.client.post("/api/v1/preferences/learn", json={"customer_ref": "c_1", "consent_granted": False}).status_code,
                401,
            )

            headers = {"X-API-Key": "test-secret-key"}
            self.assertEqual(self.client.get("/api/v1/models", headers=headers).status_code, 200)
            self.assertEqual(self.client.get("/api/v1/models/reports/capacity_evaluation.json", headers=headers).status_code, 200)
            self.assertEqual(
                self.client.post("/api/v1/preferences/learn", json={"customer_ref": "c_1", "consent_granted": False}, headers=headers).status_code,
                200,
            )

    def test_report_endpoint_returns_404_for_unknown_or_traversal(self) -> None:
        r_ok = self.client.get("/api/v1/models/reports/capacity_evaluation.json")
        self.assertEqual(r_ok.status_code, 200)
        self.assertEqual(r_ok.json()["feature"], "workshop_capacity_prediction")

        r_bad = self.client.get("/api/v1/models/reports/secrets.json")
        self.assertEqual(r_bad.status_code, 404)
        self.assertEqual(r_bad.json()["detail"]["error"], "report_not_found")


if __name__ == "__main__":
    unittest.main()
