'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateDistanceKm } = require('../../src/utils/geo');

test('calculateDistanceKm returns 0 for identical coordinates', () => {
  const dist = calculateDistanceKm([77.6245, 12.9352], [77.6245, 12.9352]);
  assert.equal(dist, 0);
});

test('calculateDistanceKm calculates accurate Bengaluru distance (Indiranagar to Koramangala)', () => {
  const indiranagar = [77.6408, 12.9784];
  const koramangala = [77.6245, 12.9352];
  const dist = calculateDistanceKm(indiranagar, koramangala);
  assert.ok(dist > 4 && dist < 6, `Expected ~5.1 km, got ${dist}`);
});

test('calculateDistanceKm returns null for invalid coordinates', () => {
  assert.equal(calculateDistanceKm(null, [77.6, 12.9]), null);
  assert.equal(calculateDistanceKm([77.6], [77.6, 12.9]), null);
  assert.equal(calculateDistanceKm(['a', 'b'], [77.6, 12.9]), null);
});
