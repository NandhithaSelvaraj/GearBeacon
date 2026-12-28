"""Unit tests covering all 8 GearBeacon AI/ML feature services and edge cases."""

from __future__ import annotations

import unittest

from ai_ml.services.best_value_service import recommend_best_value
from ai_ml.services.capacity_service import predict_workshop_capacity
from ai_ml.services.maintenance_service import predict_maintenance_need
from ai_ml.services.matching_service import haversine_km, match_workshops
from ai_ml.services.preference_service import learn_customer_preferences
from ai_ml.services.reliability_service import compute_workshop_reliability
from ai_ml.services.resale_service import predict_resale_value
from ai_ml.services.slot_service import recommend_booking_slots


class TestWorkshopMatching(unittest.TestCase):
    def setUp(self) -> None:
        self.workshops = [
            {
                "workshop_id": "W1",
                "name": "Close Car Pro",
                "is_active": True,
                "is_approved": True,
                "supported_vehicle_categories": ["car"],
                "supported_services": ["oil_change", "brake_service"],
                "specialized_brands": ["Honda"],
                "distance_km": 3.0,
                "available_slots": 5,
                "current_load": 4,
                "max_capacity": 10,
                "estimated_price": 3200,
                "rating": 4.7,
                "service_quality_score": 92,
                "reliability_score": 89,
                "pickup_available": True,
                "doorstep_available": False,
            },
            {
                "workshop_id": "W2",
                "name": "Far Pricey Hub",
                "is_active": True,
                "is_approved": True,
                "supported_vehicle_categories": ["car", "commercial", "two_wheeler"],
                "supported_services": ["oil_change", "brake_service"],
                "distance_km": 18.0,
                "available_slots": 1,
                "current_load": 9,
                "max_capacity": 10,
                "estimated_price": 5600,
                "rating": 3.9,
                "reliability_score": 68,
            },
            {
                "workshop_id": "W3",
                "name": "Two Wheeler Only",
                "is_active": True,
                "is_approved": True,
                "supported_vehicle_categories": ["two_wheeler"],
                "supported_services": ["oil_change", "brake_service"],
                "distance_km": 1.0,
                "available_slots": 6,
                "estimated_price": 800,
            },
            {
                "workshop_id": "W4",
                "name": "Full Workshop",
                "is_active": True,
                "is_approved": True,
                "supported_vehicle_categories": ["car"],
                "supported_services": ["oil_change", "brake_service"],
                "distance_km": 2.0,
                "available_slots": 0,
                "estimated_price": 3000,
            },
        ]

    def test_ranking_and_hard_exclusions(self) -> None:
        res = match_workshops(
            request={
                "vehicle_category": "car",
                "vehicle_brand": "Honda",
                "requested_services": ["oil_change", "brake_service"],
                "max_distance_km": 25.0,
                "budget": 4000,
                "pickup_required": True,
            },
            workshops=self.workshops,
            top_n=1,
            include_alternatives=True,
        )
        self.assertEqual(res["algorithm_type"], "rule_based_weighted_scoring")
        self.assertEqual(res["total_eligible"], 2)
        self.assertEqual(res["recommendations"][0]["workshop_id"], "W1")
        self.assertEqual(res["alternatives"][0]["workshop_id"], "W2")
        excluded_ids = {e["workshop_id"] for e in res["excluded_workshops"]}
        self.assertEqual(excluded_ids, {"W3", "W4"})
        self.assertTrue(len(res["recommendations"][0]["explanation"]) >= 3)

    def test_deterministic_and_custom_weights(self) -> None:
        r1 = match_workshops(
            {"vehicle_category": "car", "requested_services": ["oil_change"], "max_distance_km": 25},
            self.workshops,
            custom_weights={"distance": 10.0, "price_budget": 1.0},
        )
        r2 = match_workshops(
            {"vehicle_category": "car", "requested_services": ["oil_change"], "max_distance_km": 25},
            self.workshops,
            custom_weights={"distance": 10.0, "price_budget": 1.0},
        )
        self.assertEqual(r1["recommendations"], r2["recommendations"])
        self.assertTrue(r1["custom_weights_applied"])
        self.assertAlmostEqual(sum(r1["weights_used"].values()), 1.0, places=3)

        with self.assertRaises(ValueError):
            match_workshops(
                {"vehicle_category": "car", "requested_services": ["oil_change"], "max_distance_km": 25},
                self.workshops,
                custom_weights={"distance": -1.0},
            )
        with self.assertRaises(ValueError):
            recommend_best_value(
                [{"workshop_id": "A", "estimated_price": 1000, "distance_km": 2, "available_slots": 2}],
                custom_weights={"unknown": 1.0},
            )

    def test_haversine_distance(self) -> None:
        # Approx distance Chennai -> Bengaluru (~290 km)
        dist = haversine_km(13.0827, 80.2707, 12.9716, 77.5946)
        self.assertGreater(dist, 280.0)
        self.assertLess(dist, 305.0)


class TestBestValue(unittest.TestCase):
    def test_pareto_frontier_detection(self) -> None:
        candidates = [
            {"workshop_id": "A", "estimated_price": 2500, "service_quality_score": 90, "distance_km": 4, "available_slots": 5, "reliability_score": 88},
            {"workshop_id": "B", "estimated_price": 3200, "service_quality_score": 80, "distance_km": 8, "available_slots": 2, "reliability_score": 75},  # dominated by A
            {"workshop_id": "C", "estimated_price": 1800, "service_quality_score": 70, "distance_km": 10, "available_slots": 3, "reliability_score": 72},  # lowest cost -> Pareto
        ]
        res = recommend_best_value(candidates)
        by_id = {r["workshop_id"]: r for r in res["recommendations"]}
        self.assertTrue(by_id["A"]["is_pareto_optimal"])
        self.assertTrue(by_id["C"]["is_pareto_optimal"])
        self.assertFalse(by_id["B"]["is_pareto_optimal"])
        self.assertIn("Best Overall Value", res["recommendations"][0]["badges"])
        self.assertIn("Lowest Cost", by_id["C"]["badges"])


class TestReliability(unittest.TestCase):
    def test_bayesian_smoothing_prevents_extreme_small_sample(self) -> None:
        new_ws = compute_workshop_reliability(
            {"workshop_id": "NEW", "total_requests": 1, "accepted_bookings": 1, "workshop_cancelled_bookings": 0, "completed_bookings": 1, "on_time_completed": 1, "rework_or_complaint_count": 0}
        )
        mature_ws = compute_workshop_reliability(
            {"workshop_id": "PRO", "total_requests": 100, "accepted_bookings": 98, "workshop_cancelled_bookings": 2, "completed_bookings": 95, "on_time_completed": 90, "rework_or_complaint_count": 2}
        )
        self.assertEqual(new_ws["tier"], "insufficient_history")
        self.assertEqual(new_ws["confidence"]["level"], "low")
        self.assertLess(new_ws["reliability_score"], 95.0)
        self.assertEqual(mature_ws["confidence"]["level"], "high")
        self.assertGreater(mature_ws["reliability_score"], new_ws["reliability_score"])


class TestPreferenceLearning(unittest.TestCase):
    def test_consent_gate_blocks_profiling(self) -> None:
        res = learn_customer_preferences(
            customer_ref="cust_opaque_1",
            consent_granted=False,
            booking_history=[{"chosen_price_percentile": 0.05, "used_pickup": True}],
        )
        self.assertFalse(res["consent_granted"])
        self.assertFalse(res["profile_updated"])
        self.assertEqual(res["confidence"]["level"], "none")

    def test_consented_history_adapts_weights(self) -> None:
        history = [
            {
                "booking_date": "2026-12-01T10:00:00Z",
                "status": "completed",
                "customer_rating": 5.0,
                "chosen_price_percentile": 0.1,
                "chosen_distance_percentile": 0.85,
                "chosen_workshop_rating": 4.2,
                "lead_time_hours": 12.0,
                "used_pickup": True,
                "time_window": "morning",
            }
            for _ in range(8)
        ]
        res = learn_customer_preferences("cust_opaque_2", True, history, explicit_priorities=["price"])
        self.assertTrue(res["profile_updated"])
        self.assertEqual(res["confidence"]["level"], "high")
        self.assertAlmostEqual(sum(res["learned_matching_weights"].values()), 1.0, places=3)
        self.assertGreater(res["learned_matching_weights"]["price_budget"], res["learned_matching_weights"]["distance"])
        self.assertEqual(res["behavioral_insights"]["preferred_time_windows"][0]["window"], "morning")


class TestMLBackedServices(unittest.TestCase):
    def test_capacity_prediction_and_allocation(self) -> None:
        res = predict_workshop_capacity(
            workshop_id="WS-BENCH-001",
            workshop_capacity=24,
            horizon_days=7,
            start_date="2027-01-04",
            recent_daily_bookings=[12, 13, 14, 15, 16, 20, 17, 13, 12, 14, 15, 17, 21, 18],
        )
        self.assertTrue(res["available"])
        self.assertFalse(res["is_production_ready"])
        self.assertEqual(len(res["forecasts"]), 7)
        self.assertEqual(sum(res["recommended_capacity_allocation"].values()), 24)
        for f in res["forecasts"]:
            self.assertLessEqual(f["uncertainty_interval_80"][0], f["uncertainty_interval_80"][1])

    def test_slot_recommendation_skips_full_and_prefers_window(self) -> None:
        slots = [
            {"slot_id": "FULL", "date": "2027-01-04", "start_time": "09:00", "slot_capacity": 2, "booked_count": 2},
            {"slot_id": "MORN_OPEN", "date": "2027-01-04", "start_time": "10:00", "slot_capacity": 4, "booked_count": 0},
            {"slot_id": "EVE_BUSY", "date": "2027-01-04", "start_time": "17:00", "slot_capacity": 4, "booked_count": 3},
        ]
        res = recommend_booking_slots(
            workshop_id="WS-BENCH-001",
            workshop_capacity=24,
            vehicle_category="car",
            candidate_slots=slots,
            preferred_time_window="morning",
            recent_daily_bookings=[12] * 14,
        )
        self.assertEqual(res["skipped_full_slots"], 1)
        self.assertEqual(res["recommendations"][0]["slot_id"], "MORN_OPEN")

    def test_resale_data_gate_blocks_by_default_and_flags_preview(self) -> None:
        sample = {
            "vehicle_type": "car",
            "brand": "Honda",
            "model": "City",
            "manufacturing_year": 2021,
            "km_driven": 42000,
            "condition": "good",
            "owner_count": 1,
            "service_history_score": 0.9,
            "verified_service_count": 6,
            "accident_history": False,
            "fuel_type": "petrol",
            "market_reference_price": 1400000,
        }
        blocked = predict_resale_value(sample, allow_benchmark_preview=False)
        self.assertFalse(blocked["estimate_supported"])
        self.assertIsNone(blocked["predicted_resale_value"])

        preview = predict_resale_value(sample, allow_benchmark_preview=True)
        self.assertTrue(preview["estimate_supported"])
        self.assertTrue(preview["is_experimental_benchmark"])
        self.assertFalse(preview["is_production_ready"])
        self.assertGreater(preview["predicted_resale_value"], 0)
        self.assertTrue(any("SYNTHETIC BENCHMARK" in w for w in preview["warnings"]))

    def test_predictive_maintenance_separates_rules_and_ml(self) -> None:
        res = predict_maintenance_need(
            {
                "vehicle_type": "car",
                "vehicle_age_years": 6,
                "km_driven": 85000,
                "km_since_last_service": 12500,
                "days_since_last_service": 400,
                "past_issue_count": 3,
                "overdue_service_count": 2,
                "battery_age_months": 40,
                "brake_wear_pct": 85,
                "tire_age_months": 52,
            }
        )
        self.assertEqual(res["recommended_action"], "schedule_inspection_soon")
        self.assertGreaterEqual(len(res["rule_based_service_checks"]), 4)
        self.assertTrue(res["ml_risk_estimate"]["available"])
        self.assertFalse(res["ml_risk_estimate"]["is_production_ready"])
        self.assertGreaterEqual(res["ml_risk_estimate"]["probability_next_30d"], 0.0)
        self.assertLessEqual(res["ml_risk_estimate"]["probability_next_30d"], 1.0)


if __name__ == "__main__":
    unittest.main()
