'use strict';

const crypto = require('crypto');

function formatDateSegment(date = new Date()) {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

function generateCode(prefix, length = 6) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(length);
  let suffix = '';
  for (let i = 0; i < length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `GB-${prefix}-${formatDateSegment()}-${suffix}`;
}

module.exports = {
  generateBookingId: () => generateCode('BK', 6),
  generateRequestId: () => generateCode('REQ', 6),
  generateRoadsideId: () => generateCode('RSA', 6),
  generateClaimId: () => generateCode('CLM', 6),
  generateResaleId: () => generateCode('RSL', 6),
  generateTicketId: () => generateCode('TKT', 6),
  generatePaymentId: () => generateCode('PAY', 6),
  generateCode,
};
