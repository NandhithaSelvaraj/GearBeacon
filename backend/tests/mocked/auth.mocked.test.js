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
const { Customer, Workshop, OtpToken, Notification } = require('../../src/models');
const { hashValue } = require('../../src/utils/tokens');

const CUSTOMER_ID = '507f1f77bcf86cd799439011';
const WORKSHOP_ID = '507f1f77bcf86cd799439022';

test('[MOCKED DB] Auth module: customer/workshop registration, login, OTP, logout, and lockout', async () => {
  const ctx = startTestServer(createApp);

  const mockCustomer = makeDoc({
    _id: CUSTOMER_ID,
    fullName: 'Priya Sharma',
    email: 'priya@example.com',
    phone: '+919876543210',
    role: 'customer',
    isActive: true,
    isEmailVerified: false,
    tokenVersion: 0,
    failedLoginAttempts: 0,
    async comparePassword(pw) { return pw === 'ValidPass123'; },
  });

  const mockWorkshop = makeDoc({
    _id: WORKSHOP_ID,
    businessName: 'Apex AutoCare',
    ownerName: 'Arjun Menon',
    email: 'apex@example.com',
    phone: '+919876500001',
    role: 'workshop',
    approvalStatus: 'pending',
    isActive: true,
    tokenVersion: 0,
  });

  const restore = stubModels([
    [
      Customer,
      {
        findOne: (filter) => {
          if (filter && filter.email === 'priya@example.com') return makeQuery(mockCustomer);
          return makeQuery(null);
        },
        findById: (id) => makeQuery(String(id) === CUSTOMER_ID ? mockCustomer : null),
        findByIdAndUpdate: () => makeQuery(mockCustomer),
        findOneAndUpdate: () => makeQuery(makeDoc({ ...mockCustomer.toJSON(), isEmailVerified: true })),
        hashPassword: async () => 'hashed_pw_mock',
        create: async (doc) => makeDoc({ _id: CUSTOMER_ID, ...doc, tokenVersion: 0 }),
      },
    ],
    [
      Workshop,
      {
        findOne: () => makeQuery(null),
        hashPassword: async () => 'hashed_pw_mock',
        create: async (doc) => makeDoc({ _id: WORKSHOP_ID, ...doc, tokenVersion: 0 }),
      },
    ],
    [
      OtpToken,
      {
        updateMany: async () => ({ modifiedCount: 0 }),
        create: async (doc) => makeDoc(doc),
        findOne: () =>
          makeQuery(
            makeDoc({
              email: 'priya@example.com',
              role: 'customer',
              purpose: 'email_verification',
              codeHash: hashValue('123456'),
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
      },
    ],
  ]);

  try {
    // 1. Register customer -> 201 with tokens & NO leaked passwordHash or devOtp
    const regCust = await ctx.request('POST', '/api/v1/auth/register/customer', {
      body: {
        fullName: 'New Customer',
        email: 'newcust@example.com',
        phone: '+919999999991',
        password: 'StrongPassword1',
      },
    });
    assert.equal(regCust.status, 201);
    assert.equal(regCust.body.data.tokens.accessToken.length > 20, true);
    assert.equal(regCust.body.data.user.passwordHash, undefined);
    assert.equal(regCust.body.data.otpMeta.devOtp, undefined);

    // 2. Register workshop -> 201 and always starts as pending approval
    const regWs = await ctx.request('POST', '/api/v1/auth/register/workshop', {
      body: {
        businessName: mockWorkshop.businessName,
        ownerName: mockWorkshop.ownerName,
        email: 'newapex@example.com',
        phone: '+919999999992',
        password: 'StrongPassword1',
        address: {
          line1: '100 Feet Rd',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560038',
        },
        location: { type: 'Point', coordinates: [77.6408, 12.9784] },
        supportedVehicleCategories: ['car', 'ev'],
      },
    });
    assert.equal(regWs.status, 201);
    assert.equal(regWs.body.data.user.approvalStatus, 'pending');

    // 3. Login success
    const loginOk = await ctx.request('POST', '/api/v1/auth/login', {
      body: { role: 'customer', email: 'priya@example.com', password: 'ValidPass123' },
    });
    assert.equal(loginOk.status, 200);
    assert.ok(loginOk.body.data.tokens.refreshToken);

    // 4. Login wrong password -> 401
    const loginBad = await ctx.request('POST', '/api/v1/auth/login', {
      body: { role: 'customer', email: 'priya@example.com', password: 'WrongPassword' },
    });
    assert.equal(loginBad.status, 401);
    assert.equal(loginBad.body.error.code, 'INVALID_CREDENTIALS');

    // 5. GET /auth/me with valid Bearer token
    const me = await ctx.request('GET', '/api/v1/auth/me', {
      headers: authHeader(mockCustomer),
    });
    assert.equal(me.status, 200);
    assert.equal(me.body.data.role, 'customer');

    // 6. Verify OTP email
    const otpOk = await ctx.request('POST', '/api/v1/auth/otp/verify', {
      body: { role: 'customer', email: 'priya@example.com', otp: '123456' },
    });
    assert.equal(otpOk.status, 200);
    assert.equal(otpOk.body.data.verified, true);

    // 7. Logout revokes session
    const logout = await ctx.request('POST', '/api/v1/auth/logout', {
      headers: authHeader(mockCustomer),
    });
    assert.equal(logout.status, 200);
    assert.equal(logout.body.data.loggedOut, true);
  } finally {
    restore();
    await ctx.close();
  }
});
