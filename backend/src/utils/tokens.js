'use strict';

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { config } = require('../config/env');

function signAccessToken({ id, role, email, tokenVersion = 0, extra = {} }) {
  return jwt.sign(
    {
      sub: String(id),
      role,
      email,
      tv: tokenVersion,
      type: 'access',
      ...extra,
    },
    config.jwt.accessSecret,
    {
      expiresIn: config.jwt.accessExpiresIn,
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
    }
  );
}

function signRefreshToken({ id, role, tokenVersion = 0 }) {
  return jwt.sign(
    {
      sub: String(id),
      role,
      tv: tokenVersion,
      type: 'refresh',
    },
    config.jwt.refreshSecret,
    {
      expiresIn: config.jwt.refreshExpiresIn,
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
    }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, config.jwt.accessSecret, {
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
  });
}

function verifyRefreshToken(token) {
  return jwt.verify(token, config.jwt.refreshSecret, {
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
  });
}

function hashValue(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function safeCompareHashes(hashA, hashB) {
  if (!hashA || !hashB) return false;
  const bufA = Buffer.from(hashA, 'hex');
  const bufB = Buffer.from(hashB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateNumericOtp(digits = 6) {
  const max = 10 ** digits;
  const min = 10 ** (digits - 1);
  return String(crypto.randomInt(min, max));
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashValue,
  safeCompareHashes,
  generateNumericOtp,
};
