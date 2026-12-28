'use strict';

const http = require('node:http');

/**
 * Sets required test-only environment variables before loading src/app.js.
 * Never contains real credentials.
 */
function ensureTestEnv() {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'mocked_test_access_secret_min_32_characters';
  process.env.JWT_REFRESH_SECRET = 'mocked_test_refresh_secret_min_32_characters';
  process.env.AI_ML_BASE_URL = '';
  process.env.OTP_RETURN_IN_RESPONSE = 'false';
  process.env.EMAIL_PROVIDER = 'console';
}

// Ensure test env is populated before src/config/env.js is cached by any caller
ensureTestEnv();

const { signAccessToken } = require('../../src/utils/tokens');

/**
 * Creates a Mongoose-like chainable query stub that resolves to `value`.
 */
function makeQuery(value) {
  const query = {
    select() { return query; },
    populate() { return query; },
    sort() { return query; },
    skip() { return query; },
    limit() { return query; },
    session() { return query; },
    lean() { return Promise.resolve(value); },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
    catch(reject) {
      return Promise.resolve(value).catch(reject);
    },
  };
  return query;
}

/**
 * Temporarily stubs methods on Mongoose models and returns a restore() function.
 */
function stubModels(stubs) {
  const originals = [];
  for (const [model, methodMap] of stubs) {
    for (const [method, impl] of Object.entries(methodMap)) {
      originals.push([model, method, Object.prototype.hasOwnProperty.call(model, method), model[method]]);
      model[method] = impl;
    }
  }
  return function restore() {
    for (const [model, method, hadOwn, orig] of originals) {
      if (hadOwn) {
        model[method] = orig;
      } else {
        delete model[method];
      }
    }
  };
}

function makeDoc(data) {
  const doc = {
    ...data,
    toJSON() {
      const copy = { ...this };
      delete copy.toJSON;
      delete copy.save;
      delete copy.comparePassword;
      delete copy.toObject;
      delete copy.passwordHash;
      delete copy.refreshTokenHash;
      delete copy.failedLoginAttempts;
      delete copy.lockUntil;
      return copy;
    },
    toObject() {
      return { ...this };
    },
    async save() {
      return this;
    },
  };
  return doc;
}

function authHeader(user) {
  const token = signAccessToken({
    id: user._id,
    role: user.role,
    email: user.email,
    tokenVersion: user.tokenVersion ?? 0,
    extra: {
      ...(user.tier ? { tier: user.tier } : {}),
      ...(user.approvalStatus ? { approvalStatus: user.approvalStatus } : {}),
    },
  });
  return { Authorization: `Bearer ${token}` };
}

function startTestServer(createApp) {
  const app = createApp();
  const server = app.listen(0);
  return {
    server,
    request(method, path, { headers = {}, body = null } = {}) {
      return new Promise((resolve, reject) => {
        const addr = server.address();
        const payload = body !== null ? JSON.stringify(body) : null;
        const req = http.request(
          {
            hostname: '127.0.0.1',
            port: addr.port,
            path,
            method,
            headers: {
              ...(payload
                ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
                : {}),
              ...headers,
            },
          },
          (res) => {
            let raw = '';
            res.on('data', (chunk) => { raw += chunk; });
            res.on('end', () => {
              let json = null;
              try { json = raw ? JSON.parse(raw) : null; } catch (_e) { json = null; }
              resolve({ status: res.statusCode, body: json, raw });
            });
          }
        );
        req.on('error', reject);
        if (payload) req.write(payload);
        req.end();
      });
    },
    close() {
      return new Promise((resolve) => server.close(resolve));
    },
  };
}

module.exports = {
  ensureTestEnv,
  makeQuery,
  stubModels,
  makeDoc,
  authHeader,
  startTestServer,
};
