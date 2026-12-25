'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ensureTestEnv,
  makeQuery,
  stubModels,
  makeDoc,
  authHeader,
  startTestServer,
} = require('./mockHelpers');

ensureTestEnv();

const createApp = require('../../src/app');
const {
  Workshop,
  Booking,
  Mechanic,
  WorkshopCapacity,
  ResaleRequest,
  PaymentRecord,
} = require('../../src/models');

const PENDING_WS_ID = '507f1f77bcf86cd799439021';
const APPROVED_WS_ID = '507f1f77bcf86cd799439022';

test('[MOCKED DB] Workshop Admin module: approval gating, dashboard, capacity guard, AI prediction 503', async () => {
  const ctx = startTestServer(createApp);

  const pendingWs = makeDoc({
    _id: PENDING_WS_ID,
    businessName: 'Pending Garage',
    email: 'pending@example.com',
    role: 'workshop',
    approvalStatus: 'pending',
    isActive: true,
    tokenVersion: 0,
  });

  const approvedWs = makeDoc({
  _id: APPROVED_WS_ID,
  businessName: 'Apex AutoCare',
  email: 'apex@example.com',
  role: 'workshop',
  approvalStatus: 'approved',
  isActive: true,
  tokenVersion: 0,
  defaultCapacityByCategory: {
    car: 10,
  },
});

  const restore = stubModels([
    [
      Workshop,
      {
        findById: (id) =>
          makeQuery(String(id) === PENDING_WS_ID ? pendingWs : String(id) === APPROVED_WS_ID ? approvedWs : null),
      },
    ],
    [Booking, { countDocuments: async () => 3 }],
    [Mechanic, { countDocuments: async () => 2 }],
    [ResaleRequest, { countDocuments: async () => 1 }],
    [
      WorkshopCapacity,
      {
        find: () => makeQuery([]),
        findOne: () =>
          makeQuery(
            makeDoc({
              workshop: APPROVED_WS_ID,
              date: '2026-12-22',
              vehicleCategory: 'car',
              totalCapacity: 5,
              bookedCount: 4,
              reservedWalkInCount: 0,
              usageHistory: [],
            })
          ),
      },
    ],
    [PaymentRecord, { aggregate: async () => [{ totalRevenue: 15000, count: 4 }] }],
  ]);

  try {
    // 1. Pending workshop can access profile
    const pendingProfile = await ctx.request('GET', '/api/v1/workshop-admin/profile', {
      headers: authHeader(pendingWs),
    });
    assert.equal(pendingProfile.status, 200);
    assert.equal(pendingProfile.body.data.approvalStatus, 'pending');

    // 2. Pending workshop is blocked from operational routes -> 403 WORKSHOP_NOT_APPROVED
    const pendingDash = await ctx.request('GET', '/api/v1/workshop-admin/dashboard', {
      headers: authHeader(pendingWs),
    });
    assert.equal(pendingDash.status, 403);
    assert.equal(pendingDash.body.error.code, 'WORKSHOP_NOT_APPROVED');

    // 3. Approved workshop dashboard succeeds
    const approvedDash = await ctx.request('GET', '/api/v1/workshop-admin/dashboard', {
      headers: authHeader(approvedWs),
    });
    assert.equal(approvedDash.status, 200);
    assert.equal(approvedDash.body.data.bookings.active, 3);
    assert.equal(approvedDash.body.data.revenue.totalRevenue, 15000);

    // 4. Cannot reduce total capacity below already booked count -> 409 CAPACITY_BELOW_BOOKED
    const badCap = await ctx.request('PUT', '/api/v1/workshop-admin/capacity', {
      headers: authHeader(approvedWs),
      body: {
        date: '2026-12-22',
        vehicleCategory: 'car',
        totalCapacity: 2,
      },
    });
    assert.equal(badCap.status, 409);
    assert.equal(badCap.body.error.code, 'CAPACITY_BELOW_BOOKED');

    // 5. AI capacity prediction returns 503 when AI_ML_BASE_URL is unset
    const aiPred = await ctx.request('GET', '/api/v1/workshop-admin/capacity/ai-predictions?vehicleCategory=car', {
      headers: authHeader(approvedWs),
    });
    assert.equal(aiPred.status, 503);
    assert.equal(aiPred.body.error.code, 'AI_SERVICE_NOT_CONFIGURED');
  } finally {
    restore();
    await ctx.close();
  }
});
