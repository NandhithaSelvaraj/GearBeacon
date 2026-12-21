'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'integration_test_access_secret_min_32_chars';
process.env.JWT_REFRESH_SECRET = 'integration_test_refresh_secret_min_32_chars';
process.env.AI_ML_BASE_URL = '';

const createApp = require('../../src/app');

function makeRequest(server, method, path, { headers = {}, body = null } = {}) {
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
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          let json = null;
          try {
            json = data ? JSON.parse(data) : null;
          } catch (_err) {
            json = null;
          }
          resolve({ status: res.statusCode, body: json, raw: data });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('API contract smoke tests (health, 404, auth guard, validation)', async () => {
  const app = createApp();
  const server = app.listen(0);

  try {
    // 1. Health endpoint
    const health = await makeRequest(server, 'GET', '/api/v1/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.success, true);
    assert.equal(health.body.service, 'gearbeacon-backend');
    assert.equal(health.body.dependencies.aiMlService, 'not_configured');

    // 2. Root endpoint
    const root = await makeRequest(server, 'GET', '/');
    assert.equal(root.status, 200);
    assert.equal(root.body.name, 'GearBeacon REST API');

    // 3. Protected routes reject unauthenticated access
    const customerProtected = await makeRequest(server, 'GET', '/api/v1/customer/profile');
    assert.equal(customerProtected.status, 401);
    assert.equal(customerProtected.body.error.code, 'TOKEN_MISSING');

    const workshopProtected = await makeRequest(server, 'GET', '/api/v1/workshop-admin/dashboard');
    assert.equal(workshopProtected.status, 401);

    const adminProtected = await makeRequest(server, 'GET', '/api/v1/admin/analytics');
    assert.equal(adminProtected.status, 401);

    // 4. Validation rejects invalid login payload cleanly
    const badLogin = await makeRequest(server, 'POST', '/api/v1/auth/login', {
      body: { role: 'invalid_role', email: 'not-an-email', password: '' },
    });
    assert.equal(badLogin.status, 400);
    assert.equal(badLogin.body.error.code, 'VALIDATION_ERROR');
    assert.ok(Array.isArray(badLogin.body.error.details));

    // 5. Validation rejects weak customer registration password
    const badRegister = await makeRequest(server, 'POST', '/api/v1/auth/register/customer', {
      body: { fullName: 'A', email: 'bad@example.com', phone: '123', password: 'weak' },
    });
    assert.equal(badRegister.status, 400);
    assert.equal(badRegister.body.error.code, 'VALIDATION_ERROR');

    // 6. Unknown route returns structured 404
    const notFound = await makeRequest(server, 'GET', '/api/v1/does-not-exist');
    assert.equal(notFound.status, 404);
    assert.equal(notFound.body.error.code, 'ROUTE_NOT_FOUND');

    // 7. Malformed JSON returns 400
    const badJson = await new Promise((resolve, reject) => {
      const addr = server.address();
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: addr.port,
          path: '/api/v1/auth/login',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
        (res) => {
          let raw = '';
          res.on('data', (c) => { raw += c; });
          res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(raw) }));
        }
      );
      req.on('error', reject);
      req.write('{ invalid json');
      req.end();
    });
    assert.equal(badJson.status, 400);
    assert.equal(badJson.body.error.code, 'INVALID_JSON');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
