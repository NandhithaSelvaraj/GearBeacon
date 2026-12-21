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
  Customer,
  Vehicle,
  Insurance,
  InsuranceClaim,
  RoadsideAssistance,
  Workshop,
  Notification,
  Booking,
} = require('../../src/models');

const CUSTOMER_ID = '507f1f77bcf86cd799439011';
const VEHICLE_ID = '507f1f77bcf86cd799439031';
const INSURANCE_EXPIRED_ID = '507f1f77bcf86cd799439041';
const INSURANCE_ACTIVE_ID = '507f1f77bcf86cd799439042';
const BOOKING_ID = '507f1f77bcf86cd799439051';

test('[MOCKED DB] Customer module: vehicles, insurance claim guard, roadside, tracking, chatbot 503', async () => {
  const ctx = startTestServer(createApp);

  const mockCustomer = makeDoc({
    _id: CUSTOMER_ID,
    fullName: 'Priya Sharma',
    email: 'priya@example.com',
    phone: '+919876543210',
    role: 'customer',
    isActive: true,
    tokenVersion: 0,
  });

  const mockVehicle = makeDoc({
    _id: VEHICLE_ID,
    customer: CUSTOMER_ID,
    category: 'car',
    make: 'Hyundai',
    model: 'Creta',
    year: 2023,
    registrationNumber: 'KA01GB2026',
    fuelType: 'petrol',
    isActive: true,
  });

  const mockBooking = makeDoc({
    _id: BOOKING_ID,
    bookingId: 'GB-BK-20261221-ABC234',
    customer: CUSTOMER_ID,
    status: 'in_progress',
    progressPercent: 55,
    currentStageNote: 'Oil filter replaced',
    scheduledDate: '2026-12-22',
    scheduledStartTime: '09:00',
    scheduledEndTime: '11:00',
    tracking: {},
    timeline: [{ status: 'confirmed', note: 'Booked' }],
  });

  const restore = stubModels([
    [Customer, { findById: () => makeQuery(mockCustomer) }],
    [
      Vehicle,
      {
        find: () => makeQuery([mockVehicle]),
        findOne: (filter) =>
          makeQuery(String(filter._id) === VEHICLE_ID && String(filter.customer) === CUSTOMER_ID ? mockVehicle : null),
        create: async (doc) => makeDoc({ _id: VEHICLE_ID, ...doc }),
        findOneAndUpdate: () => makeQuery(mockVehicle),
      },
    ],
    [
      Insurance,
      {
        findOne: (filter) => {
          if (String(filter._id) === INSURANCE_EXPIRED_ID) {
            return makeQuery(makeDoc({ _id: INSURANCE_EXPIRED_ID, status: 'expired' }));
          }
          if (String(filter._id) === INSURANCE_ACTIVE_ID) {
            return makeQuery(makeDoc({ _id: INSURANCE_ACTIVE_ID, status: 'active' }));
          }
          return makeQuery(null);
        },
      },
    ],
    [
      InsuranceClaim,
      {
        create: async (doc) => makeDoc({ _id: '507f1f77bcf86cd799439061', ...doc }),
      },
    ],
    [
      Workshop,
      {
        findOne: () => makeQuery(makeDoc({ _id: '507f1f77bcf86cd799439022', businessName: 'Apex Roadside' })),
      },
    ],
    [
      RoadsideAssistance,
      {
        create: async (doc) => makeDoc({ _id: '507f1f77bcf86cd799439071', ...doc }),
      },
    ],
    [
      Booking,
      {
        findOne: () => makeQuery(mockBooking),
      },
    ],
    [
      Notification,
      {
        create: async (doc) => makeDoc(doc),
        find: () => makeQuery([]),
        countDocuments: async () => 0,
      },
    ],
  ]);

  const headers = authHeader(mockCustomer);

  try {
    // 1. Add vehicle
    const addVehicle = await ctx.request('POST', '/api/v1/customer/vehicles', {
      headers,
      body: {
        category: 'car',
        make: 'Hyundai',
        model: 'Creta',
        year: 2023,
        registrationNumber: 'KA01GB2026',
        fuelType: 'petrol',
      },
    });
    assert.equal(addVehicle.status, 201);
    assert.equal(addVehicle.body.data.registrationNumber, 'KA01GB2026');

    // 2. Ownership check: unknown vehicle returns 404
    const missingVehicle = await ctx.request('GET', '/api/v1/customer/vehicles/507f1f77bcf86cd799439999', { headers });
    assert.equal(missingVehicle.status, 404);

    // 3. Reject insurance claim on expired policy -> 400 POLICY_INACTIVE
    const expiredClaim = await ctx.request('POST', '/api/v1/customer/claims', {
      headers,
      body: {
        vehicleId: VEHICLE_ID,
        insuranceId: INSURANCE_EXPIRED_ID,
        incidentDate: '2026-12-20',
        incidentType: 'collision',
        description: 'Rear bumper scratch at traffic signal',
        estimatedDamageAmount: 8500,
      },
    });
    assert.equal(expiredClaim.status, 400);
    assert.equal(expiredClaim.body.error.code, 'POLICY_INACTIVE');

    // 4. Accept insurance claim on active policy -> 201 with GB-CLM-... ID
    const activeClaim = await ctx.request('POST', '/api/v1/customer/claims', {
      headers,
      body: {
        vehicleId: VEHICLE_ID,
        insuranceId: INSURANCE_ACTIVE_ID,
        incidentDate: '2026-12-20',
        incidentType: 'collision',
        description: 'Rear bumper scratch at traffic signal',
        estimatedDamageAmount: 8500,
      },
    });
    assert.equal(activeClaim.status, 201);
    assert.match(activeClaim.body.data.claimId, /^GB-CLM-\d{8}-[A-Z2-9]{6}$/);

    // 5. Roadside assistance auto-assigns nearest approved partner -> 201
    const rsa = await ctx.request('POST', '/api/v1/customer/roadside', {
      headers,
      body: {
        vehicleId: VEHICLE_ID,
        issueType: 'battery_jumpstart',
        severity: 'high',
        location: { type: 'Point', coordinates: [77.6245, 12.9352] },
        contactPhone: '+919876543210',
      },
    });
    assert.equal(rsa.status, 201);
    assert.equal(rsa.body.data.status, 'assigned');
    assert.match(rsa.body.data.requestId, /^GB-RSA-\d{8}-[A-Z2-9]{6}$/);

    // 6. Live tracking endpoint
    const tracking = await ctx.request('GET', `/api/v1/customer/bookings/${BOOKING_ID}/tracking`, { headers });
    assert.equal(tracking.status, 200);
    assert.equal(tracking.body.data.progressPercent, 55);

    // 7. AI Chatbot strictly returns 503 when AI_ML_BASE_URL is unset
    const chatbot = await ctx.request('POST', '/api/v1/customer/chatbot/query', {
      headers,
      body: { message: 'When is my next service due?' },
    });
    assert.equal(chatbot.status, 503);
    assert.equal(chatbot.body.error.code, 'AI_SERVICE_NOT_CONFIGURED');

    // 8. Role isolation: customer cannot access workshop-admin or overall-admin routes
    const wsAttempt = await ctx.request('GET', '/api/v1/workshop-admin/dashboard', { headers });
    assert.equal(wsAttempt.status, 403);
    assert.equal(wsAttempt.body.error.code, 'FORBIDDEN_ROLE');

    const adminAttempt = await ctx.request('GET', '/api/v1/admin/analytics', { headers });
    assert.equal(adminAttempt.status, 403);
    assert.equal(adminAttempt.body.error.code, 'FORBIDDEN_ROLE');
  } finally {
    restore();
    await ctx.close();
  }
});
