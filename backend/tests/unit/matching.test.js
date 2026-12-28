'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeWeights, computeWorkshopMatchScore } = require('../../src/services/matching.service');

test('normalizeWeights normalizes arbitrary positive weights to sum to ~1', () => {
  const weights = normalizeWeights({ distance: 2, price: 2, rating: 2, availability: 2, compatibility: 2 });
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 1) < 0.001);
  assert.equal(weights.distance, 0.2);
});

test('computeWorkshopMatchScore ranks closer, cheaper, available, higher-rated workshop higher', () => {
  const weights = normalizeWeights();
  const strong = computeWorkshopMatchScore({
    distanceKm: 2,
    maxDistanceKm: 20,
    estimatedTotalPrice: 2000,
    minPrice: 2000,
    maxPrice: 5000,
    ratingAverage: 4.8,
    ratingCount: 50,
    availableCapacity: 5,
    totalCapacity: 6,
    availableSlotsCount: 4,
    requestedServicesCount: 2,
    matchedServicesCount: 2,
    brandSupported: true,
    weights,
  });

  const weak = computeWorkshopMatchScore({
    distanceKm: 18,
    maxDistanceKm: 20,
    estimatedTotalPrice: 4900,
    minPrice: 2000,
    maxPrice: 5000,
    ratingAverage: 3.0,
    ratingCount: 10,
    availableCapacity: 0,
    totalCapacity: 6,
    availableSlotsCount: 0,
    requestedServicesCount: 2,
    matchedServicesCount: 1,
    brandSupported: false,
    weights,
  });

  assert.ok(strong.totalScore > weak.totalScore);
  assert.ok(strong.totalScore <= 100 && weak.totalScore >= 0);
  assert.equal(weak.scoreBreakdown.availability, 0);
});
