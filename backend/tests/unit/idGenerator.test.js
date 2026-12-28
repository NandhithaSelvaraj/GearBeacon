'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  generateBookingId,
  generateRequestId,
  generateRoadsideId,
  generateClaimId,
  generateResaleId,
  generateTicketId,
  generatePaymentId,
} = require('../../src/utils/idGenerator');

test('generated IDs follow GB-<PREFIX>-YYYYMMDD-<6CHAR> format and are unique', () => {
  const patterns = [
    [generateBookingId, /^GB-BK-\d{8}-[A-Z2-9]{6}$/],
    [generateRequestId, /^GB-REQ-\d{8}-[A-Z2-9]{6}$/],
    [generateRoadsideId, /^GB-RSA-\d{8}-[A-Z2-9]{6}$/],
    [generateClaimId, /^GB-CLM-\d{8}-[A-Z2-9]{6}$/],
    [generateResaleId, /^GB-RSL-\d{8}-[A-Z2-9]{6}$/],
    [generateTicketId, /^GB-TKT-\d{8}-[A-Z2-9]{6}$/],
    [generatePaymentId, /^GB-PAY-\d{8}-[A-Z2-9]{6}$/],
  ];

  for (const [fn, regex] of patterns) {
    const id = fn();
    assert.match(id, regex);
  }

  const bookingSet = new Set(Array.from({ length: 200 }, () => generateBookingId()));
  assert.equal(bookingSet.size, 200);
});
