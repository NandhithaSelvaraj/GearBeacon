'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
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
  Workshop,
  Vehicle,
  Service,
  ServicePackage,
  AvailabilitySlot,
  WorkshopCapacity,
  Booking,
  Notification,
} = require('../../src/models');

const CUSTOMER_ID = '507f1f77bcf86cd799439011';
const WORKSHOP_ID = '507f1f77bcf86cd799439022';
const PENDING_WORKSHOP_ID = '507f1f77bcf86cd799439023';
const VEHICLE_ID = '507f1f77bcf86cd799439031';
const SERVICE_ID = '507f1f77bcf86cd799439041';
const SLOT_ID = '507f1f77bcf86cd799439051';

test('[MOCKED DB] Matching & Booking module: approval check, slot check, double-booking guard, confirm booking', async () => {
  const ctx = startTestServer(createApp);

  const mockCustomer = makeDoc({
    _id: CUSTOMER_ID,
    email: 'priya@example.com',
    role: 'customer',
    isActive: true,
    tokenVersion: 0,
  });

  const approvedWorkshop = makeDoc({
    _id: WORKSHOP_ID,
    businessName: 'Apex AutoCare',
    address: { city: 'Bengaluru' },
    location: { type: 'Point', coordinates: [77.6408, 12.9784] },
    supportedVehicleCategories: ['car'],
    supportedBrands: ['Hyundai'],
    serviceModes: ['walk_in', 'pickup_drop'],
    pickupCharge: 200,
    doorstepCharge: 400,
    ratingAverage: 4.7,
    ratingCount: 25,
    approvalStatus: 'approved',
    isActive: true,
    defaultCapacityByCategory: { car: 6 },
  });

  const pendingWorkshop = makeDoc({
    _id: PENDING_WORKSHOP_ID,
    businessName: 'Unapproved Garage',
    supportedVehicleCategories: ['car'],
    serviceModes: ['walk_in'],
    approvalStatus: 'pending',
    isActive: true,
  });

  const mockVehicle = makeDoc({
    _id: VEHICLE_ID,
    customer: CUSTOMER_ID,
    category: 'car',
    make: 'Hyundai',
    model: 'Creta',
    isActive: true,
  });

  const mockService = makeDoc({
    _id: SERVICE_ID,
    workshop: WORKSHOP_ID,
    name: 'Periodic Car Service',
    category: 'periodic_maintenance',
    vehicleCategories: ['car'],
    basePrice: 3000,
    estimatedDurationMinutes: 120,
    isActive: true,
  });

  const mockSlot = makeDoc({
    _id: SLOT_ID,
    workshop: WORKSHOP_ID,
    date: '2026-12-22',
    startTime: '09:00',
    endTime: '11:00',
    vehicleCategory: 'car',
    maxCapacity: 2,
    bookedCount: 0,
    isActive: true,
  });

  let slotAvailable = true;
  let duplicateBookingExists = false;

  const origStartSession = mongoose.startSession;
  mongoose.startSession = async () => ({
    async withTransaction() {
      const err = new Error('Transaction numbers are only allowed on a replica set member');
      err.code = 20;
      throw err;
    },
    async endSession() {},
  });

  const restore = stubModels([
    [Customer, { findById: () => makeQuery(mockCustomer) }],
    [
      Workshop,
      {
        find: () => makeQuery([approvedWorkshop]),
        findOne: (filter) => {
          if (String(filter._id) === PENDING_WORKSHOP_ID) return makeQuery(pendingWorkshop);
          if (String(filter._id) === WORKSHOP_ID) return makeQuery(approvedWorkshop);
          return makeQuery(null);
        },
      },
    ],
    [Vehicle, { findOne: () => makeQuery(mockVehicle) }],
    [Service, { find: () => makeQuery([mockService]) }],
    [ServicePackage, { find: () => makeQuery([]) }],
    [
      AvailabilitySlot,
      {
        find: () => makeQuery([mockSlot]),
        findById: () => makeQuery(mockSlot),
        findOneAndUpdate: () => makeQuery(slotAvailable ? mockSlot : null),
      },
    ],
    [
      WorkshopCapacity,
      {
        find: () =>
          makeQuery([
            makeDoc({
              _id: '507f1f77bcf86cd799439081',
              workshop: WORKSHOP_ID,
              date: '2026-12-22',
              vehicleCategory: 'car',
              totalCapacity: 6,
              bookedCount: 1,
              reservedWalkInCount: 0,
              isOpen: true,
              usageHistory: [],
            }),
          ]),
        findOne: () =>
          makeQuery(
            makeDoc({
              _id: '507f1f77bcf86cd799439081',
              workshop: WORKSHOP_ID,
              date: '2026-12-22',
              vehicleCategory: 'car',
              totalCapacity: 6,
              bookedCount: 1,
              reservedWalkInCount: 0,
              isOpen: true,
              usageHistory: [],
            })
          ),
        findOneAndUpdate: () =>
          makeQuery(
            makeDoc({
              _id: '507f1f77bcf86cd799439081',
              totalCapacity: 6,
              bookedCount: 2,
              reservedWalkInCount: 0,
              usageHistory: [],
            })
          ),
      },
    ],
    [
      Booking,
      {
        findOne: () => makeQuery(duplicateBookingExists ? { _id: 'existing' } : null),
        create: async (doc) => makeDoc({ _id: '507f1f77bcf86cd799439091', ...doc }),
      },
    ],
    [Notification, { create: async (doc) => makeDoc(doc) }],
  ]);

  const headers = authHeader(mockCustomer);

  try {
    // 1. Discover matching workshops (explicitly reports rule-based scoring when AI unset)
    const discover = await ctx.request('POST', '/api/v1/matching/workshops/discover', {
      body: {
        vehicleCategory: 'car',
        vehicleMake: 'Hyundai',
        requestedServiceCategories: ['periodic_maintenance'],
        preferredDate: '2026-12-22',
        servicePreference: 'pickup_drop',
        coordinates: [77.6245, 12.9352],
        useAiRerank: true,
      },
    });
    assert.equal(discover.status, 200);
    assert.equal(discover.body.data.rankingSource, 'rule_based_backend');
    assert.equal(discover.body.data.aiRankingApplied, false);
    assert.equal(discover.body.data.matches.length, 1);

    // 2. Slot availability check
    const slotCheck = await ctx.request('GET', `/api/v1/matching/slots/${SLOT_ID}/availability`);
    assert.equal(slotCheck.status, 200);
    assert.equal(slotCheck.body.data.isAvailable, true);

    // 3. Reject booking at unapproved workshop -> 403 WORKSHOP_NOT_APPROVED
    const unapproved = await ctx.request('POST', '/api/v1/matching/bookings', {
      headers,
      body: {
        workshopId: PENDING_WORKSHOP_ID,
        vehicleId: VEHICLE_ID,
        slotId: SLOT_ID,
        serviceIds: [SERVICE_ID],
      },
    });
    assert.equal(unapproved.status, 403);
    assert.equal(unapproved.body.error.code, 'WORKSHOP_NOT_APPROVED');

    // 4. Reject duplicate booking -> 409 DUPLICATE_BOOKING
    duplicateBookingExists = true;
    const dup = await ctx.request('POST', '/api/v1/matching/bookings', {
      headers,
      body: {
        workshopId: WORKSHOP_ID,
        vehicleId: VEHICLE_ID,
        slotId: SLOT_ID,
        serviceIds: [SERVICE_ID],
      },
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'DUPLICATE_BOOKING');

    // 5. Reject when slot becomes full concurrently -> 409 SLOT_UNAVAILABLE
    duplicateBookingExists = false;
    slotAvailable = false;
    const fullSlot = await ctx.request('POST', '/api/v1/matching/bookings', {
      headers,
      body: {
        workshopId: WORKSHOP_ID,
        vehicleId: VEHICLE_ID,
        slotId: SLOT_ID,
        serviceIds: [SERVICE_ID],
      },
    });
    assert.equal(fullSlot.status, 409);
    assert.equal(fullSlot.body.error.code, 'SLOT_UNAVAILABLE');

    // 6. Successful booking confirmation -> 201 with GB-BK-... ID and pickup fee included
    slotAvailable = true;
    const ok = await ctx.request('POST', '/api/v1/matching/bookings', {
      headers,
      body: {
        workshopId: WORKSHOP_ID,
        vehicleId: VEHICLE_ID,
        slotId: SLOT_ID,
        serviceIds: [SERVICE_ID],
        servicePreference: 'pickup_drop',
      },
    });
    assert.equal(ok.status, 201);
    assert.match(ok.body.data.bookingId, /^GB-BK-\d{8}-[A-Z2-9]{6}$/);
    assert.equal(ok.body.data.pricing.subtotal, 3000);
    assert.equal(ok.body.data.pricing.serviceModeFee, 200);
    assert.equal(ok.body.data.pricing.totalAmount, 3200);
  } finally {
    mongoose.startSession = origStartSession;
    restore();
    await ctx.close();
  }
});
