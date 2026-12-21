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
  Admin,
  Customer,
  Workshop,
  Vehicle,
  Booking,
  Feedback,
  InsuranceClaim,
  PaymentRecord,
  Notification,
} = require('../../src/models');

const SUPER_ADMIN_ID = '507f1f77bcf86cd799439001';
const SUPPORT_ADMIN_ID = '507f1f77bcf86cd799439002';
const WORKSHOP_ID = '507f1f77bcf86cd799439022';

test('[MOCKED DB] Overall Admin module: permission checks, workshop approval, broadcast, analytics', async () => {
  const ctx = startTestServer(createApp);

  const superAdmin = makeDoc({
    _id: SUPER_ADMIN_ID,
    fullName: 'Super Admin',
    email: 'super@gearbeacon.local',
    role: 'admin',
    tier: 'super_admin',
    permissions: ['read:all'],
    isActive: true,
    tokenVersion: 0,
  });

  const supportAdmin = makeDoc({
    _id: SUPPORT_ADMIN_ID,
    fullName: 'Support Admin',
    email: 'support@gearbeacon.local',
    role: 'admin',
    tier: 'support_admin',
    permissions: ['manage:feedback'],
    isActive: true,
    tokenVersion: 0,
  });

  const approvedWorkshop = makeDoc({
    _id: WORKSHOP_ID,
    businessName: 'Apex AutoCare',
    approvalStatus: 'approved',
  });

  const restore = stubModels([
    [
      Admin,
      {
        findById: (id) =>
          makeQuery(
            String(id) === SUPER_ADMIN_ID ? superAdmin : String(id) === SUPPORT_ADMIN_ID ? supportAdmin : null
          ),
      },
    ],
    [
      Workshop,
      {
        findByIdAndUpdate: () => makeQuery(approvedWorkshop),
        find: () => makeQuery([{ _id: WORKSHOP_ID }]),
        aggregate: async () => [{ _id: 'approved', count: 5 }],
      },
    ],
    [
      Customer,
      {
        countDocuments: async () => 42,
        find: () => makeQuery([{ _id: '507f1f77bcf86cd799439011' }]),
      },
    ],
    [Vehicle, { aggregate: async () => [{ _id: 'car', count: 30 }] }],
    [Booking, { aggregate: async () => [{ _id: 'completed', count: 18, gmv: 54000 }] }],
    [Feedback, { countDocuments: async () => 2 }],
    [InsuranceClaim, { countDocuments: async () => 1 }],
    [PaymentRecord, { aggregate: async () => [{ totalPaid: 54000, transactions: 18 }] }],
    [
      Notification,
      {
        create: async (doc) => makeDoc(doc),
        insertMany: async (docs) => docs,
      },
    ],
  ]);

  try {
    // 1. Support admin without manage:workshops is denied -> 403 INSUFFICIENT_PERMISSIONS
    const denied = await ctx.request('PATCH', `/api/v1/admin/workshops/${WORKSHOP_ID}/approval`, {
      headers: authHeader(supportAdmin),
      body: { approvalStatus: 'approved' },
    });
    assert.equal(denied.status, 403);
    assert.equal(denied.body.error.code, 'INSUFFICIENT_PERMISSIONS');

    // 2. Super admin approves workshop -> 200
    const approved = await ctx.request('PATCH', `/api/v1/admin/workshops/${WORKSHOP_ID}/approval`, {
      headers: authHeader(superAdmin),
      body: { approvalStatus: 'approved', approvalNotes: 'Verified business docs' },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.data.approvalStatus, 'approved');

    // 3. Broadcast notification -> 201
    const broadcast = await ctx.request('POST', '/api/v1/admin/notifications/broadcast', {
      headers: authHeader(superAdmin),
      body: {
        targetRole: 'all',
        title: 'Scheduled Maintenance',
        message: 'Platform maintenance will occur Sunday 02:00-03:00 IST.',
      },
    });
    assert.equal(broadcast.status, 201);
    assert.equal(broadcast.body.data.sentCount, 2);

    // 4. Platform analytics -> 200
    const analytics = await ctx.request('GET', '/api/v1/admin/analytics', {
      headers: authHeader(superAdmin),
    });
    assert.equal(analytics.status, 200);
    assert.equal(analytics.body.data.customersTotal, 42);
    assert.equal(analytics.body.data.revenue.totalPaid, 54000);
  } finally {
    restore();
    await ctx.close();
  }
});
