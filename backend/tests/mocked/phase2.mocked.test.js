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
  Workshop,
  Admin,
  Service,
  ServicePackage,
  OtpToken,
  Notification,
  ResaleRequest,
  AvailabilitySlot,
  Mechanic,
  MechanicAssignment,
  RoadsideAssistance,
  Feedback,
  InsuranceClaim,
  Booking,
  Vehicle,
  PaymentRecord,
} = require('../../src/models');
const { hashValue } = require('../../src/utils/tokens');

const CUSTOMER_ID = '507f1f77bcf86cd799439011';
const WORKSHOP_ID = '507f1f77bcf86cd799439022';
const ADMIN_ID = '507f1f77bcf86cd799439001';
const RESALE_ID = '507f1f77bcf86cd799439071';
const SLOT_ID = '507f1f77bcf86cd799439051';
const MECHANIC_ID = '507f1f77bcf86cd799439061';
const ASSIGN_ID = '507f1f77bcf86cd799439062';
const RSA_ID = '507f1f77bcf86cd799439063';
const FEEDBACK_ID = '507f1f77bcf86cd799439064';
const CLAIM_ID = '507f1f77bcf86cd799439065';
const NOTIF_ID = '507f1f77bcf86cd799439099';

test('[MOCKED DB] Phase 2 completed endpoints across all 4 modules, OTP login, CORS 403, and 404 consistency', async () => {
  const ctx = startTestServer(createApp);

  const mockCustomer = makeDoc({
    _id: CUSTOMER_ID,
    email: 'priya@example.com',
    role: 'customer',
    isActive: true,
    tokenVersion: 0,
  });

  const mockWorkshop = makeDoc({
    _id: WORKSHOP_ID,
    businessName: 'Apex AutoCare',
    email: 'apex@example.com',
    role: 'workshop',
    approvalStatus: 'approved',
    isActive: true,
    tokenVersion: 0,
  });

  const mockAdmin = makeDoc({
    _id: ADMIN_ID,
    email: 'super@gearbeacon.local',
    role: 'admin',
    tier: 'super_admin',
    permissions: ['read:all'],
    isActive: true,
    tokenVersion: 0,
  });

  const resaleDoc = makeDoc({
    _id: RESALE_ID,
    resaleId: 'GB-RSL-20261221-XYZ789',
    customer: CUSTOMER_ID,
    workshop: WORKSHOP_ID,
    status: 'offer_shared',
    progressPercent: 90,
    timeline: [],
  });

  const bookedSlot = makeDoc({
    _id: SLOT_ID,
    workshop: WORKSHOP_ID,
    bookedCount: 1,
    isActive: true,
  });

  const mechanicDoc = makeDoc({
    _id: MECHANIC_ID,
    workshop: WORKSHOP_ID,
    activeJobsCount: 0,
    completedJobsCount: 5,
    availabilityStatus: 'busy',
    isActive: true,
  });

  const assignDoc = makeDoc({
    _id: ASSIGN_ID,
    workshop: WORKSHOP_ID,
    mechanic: MECHANIC_ID,
    status: 'in_progress',
  });

  const rsaDoc = makeDoc({
    _id: RSA_ID,
    requestId: 'GB-RSA-20261221-AAA222',
    customer: CUSTOMER_ID,
    assignedWorkshop: WORKSHOP_ID,
    status: 'assigned',
    timeline: [],
  });

  const claimDoc = makeDoc({
    _id: CLAIM_ID,
    claimId: 'GB-CLM-20261221-BBB333',
    customer: CUSTOMER_ID,
    status: 'under_review',
    timeline: [],
  });

  const restore = stubModels([
    [
      Customer,
      {
        findById: () => makeQuery(mockCustomer),
        findOne: () => makeQuery(mockCustomer),
        countDocuments: async () => 12,
      },
    ],
    [
      Workshop,
      {
        findById: () => makeQuery(mockWorkshop),
        findOne: () => makeQuery(mockWorkshop),
        aggregate: async () => [{ _id: 'approved', count: 3 }],
      },
    ],
    [Admin, { findById: () => makeQuery(mockAdmin) }],
    [Service, { find: () => makeQuery([]) }],
    [ServicePackage, { find: () => makeQuery([]) }],
    [
      OtpToken,
      {
        findOne: () =>
          makeQuery(
            makeDoc({
              email: 'priya@example.com',
              role: 'customer',
              purpose: 'login_otp',
              codeHash: hashValue('654321'),
              attempts: 0,
              maxAttempts: 5,
              expiresAt: new Date(Date.now() + 600000),
            })
          ),
      },
    ],
    [
      Notification,
      {
        create: async (doc) => makeDoc(doc),
        find: () => makeQuery([]),
        countDocuments: async () => 0,
        findOneAndUpdate: () => makeQuery(null), // simulate missing notification -> expect 404
      },
    ],
    [ResaleRequest, { findOne: () => makeQuery(resaleDoc) }],
    [AvailabilitySlot, { findOne: () => makeQuery(bookedSlot) }],
    [Mechanic, { findOneAndUpdate: () => makeQuery(mechanicDoc) }],
    [MechanicAssignment, { findOne: () => makeQuery(assignDoc) }],
    [RoadsideAssistance, { findOne: () => makeQuery(rsaDoc) }],
    [
      Feedback,
      {
        findOneAndUpdate: () =>
          makeQuery(makeDoc({ _id: FEEDBACK_ID, ticketId: 'GB-TKT-20261221-CCC444', customer: CUSTOMER_ID, workshopResponse: 'Thank you!' })),
        countDocuments: async () => 1,
      },
    ],
    [
      InsuranceClaim,
      {
        findById: () => makeQuery(claimDoc),
        countDocuments: async () => 1,
      },
    ],
    [Booking, { aggregate: async () => [{ _id: 'completed', count: 8, totalValue: 24000, gmv: 24000 }] }],
    [Vehicle, { aggregate: async () => [{ _id: 'car', count: 10 }] }],
    [PaymentRecord, { aggregate: async () => [{ totalPaid: 24000, transactions: 8 }] }],
  ]);

  try {
    // 1. Disallowed CORS origin returns 403 CORS_NOT_ALLOWED (not 500!)
    const badCors = await ctx.request('GET', '/api/v1/health', {
      headers: { Origin: 'https://evil-unlisted-origin.example' },
    });
    assert.equal(badCors.status, 403);
    assert.equal(badCors.body.error.code, 'CORS_NOT_ALLOWED');

    // 2. OTP login endpoint works cleanly
    const otpLogin = await ctx.request('POST', '/api/v1/auth/otp/login', {
      body: { role: 'customer', email: 'priya@example.com', otp: '654321' },
    });
    assert.equal(otpLogin.status, 200);
    assert.ok(otpLogin.body.data.tokens.accessToken);

    // 3. Notifications list returns consistent pagination meta + unreadCount
    const notifs = await ctx.request('GET', '/api/v1/customer/notifications', {
      headers: authHeader(mockCustomer),
    });
    assert.equal(notifs.status, 200);
    assert.equal(notifs.body.meta.totalPages, 1);
    assert.equal(notifs.body.meta.hasNextPage, false);
    assert.equal(notifs.body.meta.unreadCount, 0);

    // 4. Mark non-existent notification read returns 404 (not 200 null)
    const missingNotif = await ctx.request('PATCH', `/api/v1/customer/notifications/${NOTIF_ID}/read`, {
      headers: authHeader(mockCustomer),
    });
    assert.equal(missingNotif.status, 404);
    assert.equal(missingNotif.body.error.code, 'NOTIFICATION_NOT_FOUND');

    // 5. Public workshop detail endpoint works without auth
    const wsDetail = await ctx.request('GET', `/api/v1/matching/workshops/${WORKSHOP_ID}`);
    assert.equal(wsDetail.status, 200);
    assert.equal(wsDetail.body.data.workshop.businessName, 'Apex AutoCare');

    // 6. Customer accepts workshop resale offer -> status becomes accepted, progress 100
    const acceptOffer = await ctx.request('PATCH', `/api/v1/customer/resale-requests/${RESALE_ID}/respond`, {
      headers: authHeader(mockCustomer),
      body: { decision: 'accept', note: 'Deal confirmed' },
    });
    assert.equal(acceptOffer.status, 200);
    assert.equal(acceptOffer.body.data.status, 'accepted');
    assert.equal(acceptOffer.body.data.progressPercent, 100);

    // 7. Workshop cannot deactivate slot with active bookings -> 409 SLOT_HAS_BOOKINGS
    const delSlot = await ctx.request('DELETE', `/api/v1/workshop-admin/slots/${SLOT_ID}`, {
      headers: authHeader(mockWorkshop),
    });
    assert.equal(delSlot.status, 409);
    assert.equal(delSlot.body.error.code, 'SLOT_HAS_BOOKINGS');

    // 8. Completing mechanic assignment frees mechanic back to 'available'
    const doneAssign = await ctx.request('PATCH', `/api/v1/workshop-admin/assignments/${ASSIGN_ID}/status`, {
      headers: authHeader(mockWorkshop),
      body: { status: 'completed', actualMinutes: 95 },
    });
    assert.equal(doneAssign.status, 200);
    assert.equal(doneAssign.body.data.status, 'completed');
    assert.equal(mechanicDoc.availabilityStatus, 'available');

    // 9. Workshop updates assigned roadside assistance -> notifies customer
    const rsaUpd = await ctx.request('PATCH', `/api/v1/workshop-admin/roadside/${RSA_ID}/status`, {
      headers: authHeader(mockWorkshop),
      body: { status: 'dispatched', estimatedArrivalMinutes: 18, note: 'Van en route' },
    });
    assert.equal(rsaUpd.status, 200);
    assert.equal(rsaUpd.body.data.status, 'dispatched');
    assert.equal(rsaUpd.body.data.estimatedArrivalMinutes, 18);

    // 10. Workshop responds to feedback
    const fbReply = await ctx.request('PATCH', `/api/v1/workshop-admin/feedback/${FEEDBACK_ID}/respond`, {
      headers: authHeader(mockWorkshop),
      body: { workshopResponse: 'Thank you for visiting Apex AutoCare!' },
    });
    assert.equal(fbReply.status, 200);

    // 11. Admin reviews insurance claim -> settled with approvedAmount
    const reviewClaim = await ctx.request('PATCH', `/api/v1/admin/claims/${CLAIM_ID}/review`, {
      headers: authHeader(mockAdmin),
      body: { status: 'settled', approvedAmount: 7800, reviewerNotes: 'Approved after inspection' },
    });
    assert.equal(reviewClaim.status, 200);
    assert.equal(reviewClaim.body.data.status, 'settled');
    assert.equal(reviewClaim.body.data.approvedAmount, 7800);

    // 12. Admin date-ranged report summary
    const report = await ctx.request('GET', '/api/v1/admin/reports/summary?fromDate=2026-12-01&toDate=2026-12-31', {
      headers: authHeader(mockAdmin),
    });
    assert.equal(report.status, 200);
    assert.ok(report.body.data.generatedAt);
    assert.equal(report.body.data.period.fromDate, '2026-12-01');
    assert.equal(report.body.data.platformSnapshot.customersTotal, 12);
  } finally {
    restore();
    await ctx.close();
  }
});
