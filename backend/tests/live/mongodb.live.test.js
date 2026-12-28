'use strict';

/**
 * LIVE MongoDB Integration Test Suite
 *
 * These tests REQUIRE a real MongoDB / MongoDB Atlas connection via MONGODB_URI.
 * When MONGODB_URI is unset or still contains placeholder values from .env.example,
 * every test in this file is explicitly SKIPPED so live DB integration is NEVER
 * falsely reported as passing.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { config } = require('../../src/config/env');
const {
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
  isPlaceholderMongoUri,
} = require('../../src/config/database');
const { Customer, Workshop, Vehicle, AvailabilitySlot } = require('../../src/models');

const HAS_LIVE_MONGO = Boolean(config.mongo.uri) && !isPlaceholderMongoUri(config.mongo.uri);
const SKIP_REASON = HAS_LIVE_MONGO
  ? false
  : 'Live MongoDB Atlas URI not configured yet (set real MONGODB_URI in backend/.env)';

test(
  '[LIVE MONGODB] connects to MongoDB Atlas and reports healthy status',
  { skip: SKIP_REASON },
  async () => {
    await connectDatabase();
    try {
      assert.equal(getDatabaseStatus(), 'connected');
    } finally {
      await disconnectDatabase();
    }
  }
);

test(
  '[LIVE MONGODB] verifies required indexes exist across core collections',
  { skip: SKIP_REASON },
  async () => {
    await connectDatabase();
    try {
      await Promise.all([
        Customer.init(),
        Workshop.init(),
        Vehicle.init(),
        AvailabilitySlot.init(),
      ]);

      const wsIndexes = await Workshop.collection.indexes();
      assert.ok(
        wsIndexes.some((idx) => idx.key && idx.key.location === '2dsphere'),
        'Expected 2dsphere index on Workshop.location'
      );

      const slotIndexes = await AvailabilitySlot.collection.indexes();
      assert.ok(
        slotIndexes.some((idx) => idx.unique && idx.key && idx.key.workshop === 1 && idx.key.startTime === 1),
        'Expected unique compound index on AvailabilitySlot'
      );
    } finally {
      await disconnectDatabase();
    }
  }
);

test(
  '[LIVE MONGODB] round-trips a temporary Vehicle read/write/cleanup cycle',
  { skip: SKIP_REASON },
  async () => {
    await connectDatabase();
    const regNo = `GBTEST${Date.now()}`;
    let createdId = null;
    try {
      const dummyCustomerId = new (require('mongoose').Types.ObjectId)();
      const created = await Vehicle.create({
        customer: dummyCustomerId,
        category: 'car',
        make: 'TestMake',
        model: 'TestModel',
        year: 2025,
        registrationNumber: regNo,
        fuelType: 'electric',
      });
      createdId = created._id;
      const found = await Vehicle.findById(createdId);
      assert.equal(found.registrationNumber, regNo);
    } finally {
      if (createdId) {
        await Vehicle.findByIdAndDelete(createdId);
      }
      await disconnectDatabase();
    }
  }
);
