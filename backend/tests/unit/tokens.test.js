'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_ACCESS_SECRET = 'unit_test_access_secret_minimum_32_characters';
process.env.JWT_REFRESH_SECRET = 'unit_test_refresh_secret_minimum_32_characters';

const {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashValue,
  safeCompareHashes,
  generateNumericOtp,
} = require('../../src/utils/tokens');

test('JWT access and refresh tokens sign and verify with expected claims', () => {
  const access = signAccessToken({ id: '507f1f77bcf86cd799439011', role: 'customer', email: 'a@b.com', tokenVersion: 2 });
  const decoded = verifyAccessToken(access);
  assert.equal(decoded.sub, '507f1f77bcf86cd799439011');
  assert.equal(decoded.role, 'customer');
  assert.equal(decoded.tv, 2);
  assert.equal(decoded.type, 'access');

  const refresh = signRefreshToken({ id: '507f1f77bcf86cd799439011', role: 'customer', tokenVersion: 2 });
  const decodedRefresh = verifyRefreshToken(refresh);
  assert.equal(decodedRefresh.type, 'refresh');
  assert.throws(() => verifyAccessToken(refresh));
});

test('hashValue and safeCompareHashes work securely', () => {
  const h1 = hashValue('123456');
  const h2 = hashValue('123456');
  const h3 = hashValue('654321');
  assert.equal(safeCompareHashes(h1, h2), true);
  assert.equal(safeCompareHashes(h1, h3), false);
  assert.equal(safeCompareHashes(null, h1), false);
});

test('generateNumericOtp returns 6-digit string', () => {
  const otp = generateNumericOtp(6);
  assert.match(otp, /^\d{6}$/);
});
