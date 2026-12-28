'use strict';

const { config } = require('../config/env');
const { ROLES } = require('../config/constants');
const { Customer, Workshop, Admin, OtpToken } = require('../models');
const ApiError = require('../utils/ApiError');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashValue,
  safeCompareHashes,
  generateNumericOtp,
} = require('../utils/tokens');
const { sendOtpEmail } = require('./email.service');
const { createNotification } = require('./notification.service');

function getModelByRole(role) {
  if (role === ROLES.CUSTOMER) return Customer;
  if (role === ROLES.WORKSHOP) return Workshop;
  if (role === ROLES.ADMIN) return Admin;
  throw ApiError.badRequest(`Unsupported role '${role}'`, null, 'INVALID_ROLE');
}

async function issueAuthTokens(account, role) {
  const extra = {};
  if (role === ROLES.ADMIN) {
    extra.tier = account.tier;
  }
  if (role === ROLES.WORKSHOP) {
    extra.approvalStatus = account.approvalStatus;
  }

  const accessToken = signAccessToken({
    id: account._id,
    role,
    email: account.email,
    tokenVersion: account.tokenVersion,
    extra,
  });

  const refreshToken = signRefreshToken({
    id: account._id,
    role,
    tokenVersion: account.tokenVersion,
  });

  account.refreshTokenHash = hashValue(refreshToken);
  account.lastLoginAt = new Date();
  await account.save();

  return { accessToken, refreshToken };
}

async function createAndSendOtp({ email, role, purpose }) {
  const normalizedEmail = email.toLowerCase().trim();
  const otp = generateNumericOtp(6);
  const expiresAt = new Date(Date.now() + config.otp.expiresMinutes * 60 * 1000);

  await OtpToken.updateMany(
    { email: normalizedEmail, role, purpose, consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );

  await OtpToken.create({
    email: normalizedEmail,
    role,
    purpose,
    codeHash: hashValue(otp),
    maxAttempts: config.otp.maxAttempts,
    expiresAt,
  });

  await sendOtpEmail({
    to: normalizedEmail,
    otp,
    purpose,
    expiresMinutes: config.otp.expiresMinutes,
  });

  const result = {
    email: normalizedEmail,
    purpose,
    expiresAt,
  };

  // Only exposed if explicitly enabled in non-production environments
  if (config.otp.returnInResponse) {
    result.devOtp = otp;
  }

  return result;
}

async function verifyOtpRecord({ email, role, purpose, otp }) {
  const normalizedEmail = email.toLowerCase().trim();
  const record = await OtpToken.findOne({
    email: normalizedEmail,
    role,
    purpose,
    consumedAt: null,
  })
    .select('+codeHash')
    .sort({ createdAt: -1 });

  if (!record) {
    throw ApiError.badRequest('No active OTP found for this request', null, 'OTP_NOT_FOUND');
  }

  if (record.expiresAt < new Date()) {
    throw ApiError.badRequest('OTP has expired. Please request a new one.', null, 'OTP_EXPIRED');
  }

  if (record.attempts >= record.maxAttempts) {
    throw ApiError.badRequest('Maximum OTP verification attempts exceeded', null, 'OTP_MAX_ATTEMPTS');
  }

  const candidateHash = hashValue(otp);
  if (!safeCompareHashes(record.codeHash, candidateHash)) {
    record.attempts += 1;
    await record.save();
    throw ApiError.badRequest('Invalid OTP code', null, 'OTP_INVALID');
  }

  record.consumedAt = new Date();
  await record.save();
  return record;
}

async function registerCustomer(payload) {
  const existing = await Customer.findOne({
    $or: [{ email: payload.email.toLowerCase() }, { phone: payload.phone }],
  });
  if (existing) {
    throw ApiError.conflict('Customer with this email or phone already exists', 'ACCOUNT_EXISTS');
  }

  const passwordHash = await Customer.hashPassword(payload.password);
  const customer = await Customer.create({
    fullName: payload.fullName,
    email: payload.email.toLowerCase(),
    phone: payload.phone,
    passwordHash,
    preferredServiceMode: payload.preferredServiceMode || 'walk_in',
    addresses: payload.address ? [{ ...payload.address, isDefault: true }] : [],
  });

  const otpMeta = await createAndSendOtp({
    email: customer.email,
    role: ROLES.CUSTOMER,
    purpose: 'email_verification',
  });

  const tokens = await issueAuthTokens(customer, ROLES.CUSTOMER);

  await createNotification({
    recipientRole: ROLES.CUSTOMER,
    recipientId: customer._id,
    title: 'Welcome to GearBeacon',
    message: 'Your customer account has been created. Please verify your email to unlock all features.',
    type: 'system_announcement',
  });

  return { user: customer.toJSON(), tokens, otpMeta };
}

async function registerWorkshop(payload) {
  const existing = await Workshop.findOne({
    $or: [{ email: payload.email.toLowerCase() }, { phone: payload.phone }],
  });
  if (existing) {
    throw ApiError.conflict('Workshop with this email or phone already exists', 'ACCOUNT_EXISTS');
  }

  const passwordHash = await Workshop.hashPassword(payload.password);
  const workshop = await Workshop.create({
    businessName: payload.businessName,
    ownerName: payload.ownerName,
    email: payload.email.toLowerCase(),
    phone: payload.phone,
    passwordHash,
    registrationNumber: payload.registrationNumber,
    gstNumber: payload.gstNumber,
    description: payload.description,
    address: payload.address,
    location: payload.location,
    supportedVehicleCategories: payload.supportedVehicleCategories,
    supportedBrands: payload.supportedBrands || [],
    serviceModes: payload.serviceModes || ['walk_in'],
    supportsRoadsideAssistance: Boolean(payload.supportsRoadsideAssistance),
    supportsResaleInspection: Boolean(payload.supportsResaleInspection),
    serviceRadiusKm: payload.serviceRadiusKm || 15,
    pickupCharge: payload.pickupCharge || 0,
    doorstepCharge: payload.doorstepCharge || 0,
    operatingHours: payload.operatingHours || [],
    defaultCapacityByCategory: payload.defaultCapacityByCategory || {},
    approvalStatus: 'pending',
  });

  const otpMeta = await createAndSendOtp({
    email: workshop.email,
    role: ROLES.WORKSHOP,
    purpose: 'email_verification',
  });

  const tokens = await issueAuthTokens(workshop, ROLES.WORKSHOP);

  await createNotification({
    recipientRole: ROLES.WORKSHOP,
    recipientId: workshop._id,
    title: 'Workshop Registration Received',
    message: 'Your workshop account is pending Overall Admin approval. You can complete your profile while under review.',
    type: 'workshop_approval',
  });

  return { user: workshop.toJSON(), tokens, otpMeta };
}

async function login({ role, email, password }) {
  const Model = getModelByRole(role);
  const account = await Model.findOne({ email: email.toLowerCase() }).select(
    '+passwordHash +failedLoginAttempts +lockUntil'
  );

  if (!account) {
    throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!account.isActive) {
    throw ApiError.forbidden('Account is deactivated. Please contact support.', 'ACCOUNT_DEACTIVATED');
  }

  if (account.lockUntil && account.lockUntil > new Date()) {
    throw ApiError.forbidden(
      'Account temporarily locked due to multiple failed login attempts. Try again later.',
      'ACCOUNT_LOCKED'
    );
  }

  const isMatch = await account.comparePassword(password);
  if (!isMatch) {
    account.failedLoginAttempts = (account.failedLoginAttempts || 0) + 1;
    if (account.failedLoginAttempts >= config.security.maxFailedLoginAttempts) {
      account.lockUntil = new Date(Date.now() + config.security.accountLockMinutes * 60 * 1000);
      account.failedLoginAttempts = 0;
    }
    await account.save();
    throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  account.failedLoginAttempts = 0;
  account.lockUntil = undefined;

  const tokens = await issueAuthTokens(account, role);
  return { user: account.toJSON(), tokens };
}

async function refreshSession(refreshToken) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch (_err) {
    throw ApiError.unauthorized('Invalid or expired refresh token', 'REFRESH_TOKEN_INVALID');
  }

  if (payload.type !== 'refresh') {
    throw ApiError.unauthorized('Invalid token type', 'TOKEN_INVALID_TYPE');
  }

  const Model = getModelByRole(payload.role);
  const account = await Model.findById(payload.sub).select('+refreshTokenHash');
  if (!account || !account.isActive || account.tokenVersion !== payload.tv) {
    throw ApiError.unauthorized('Session is no longer valid', 'SESSION_INVALID');
  }

  const incomingHash = hashValue(refreshToken);
  if (!safeCompareHashes(account.refreshTokenHash, incomingHash)) {
    // Reuse detection: invalidate all tokens for this user
    account.tokenVersion += 1;
    account.refreshTokenHash = undefined;
    await account.save();
    throw ApiError.unauthorized('Refresh token reuse detected. Please log in again.', 'TOKEN_REUSE');
  }

  const tokens = await issueAuthTokens(account, payload.role);
  return { user: account.toJSON(), tokens };
}

async function logout({ userId, role }) {
  const Model = getModelByRole(role);
  await Model.findByIdAndUpdate(userId, {
    $inc: { tokenVersion: 1 },
    $unset: { refreshTokenHash: 1 },
  });
  return { loggedOut: true };
}

async function requestOtp({ email, role, purpose }) {
  const Model = getModelByRole(role);
  const account = await Model.findOne({ email: email.toLowerCase() });

  // Avoid leaking account existence for password_reset
  if (!account) {
    if (purpose === 'password_reset') {
      return {
        email: email.toLowerCase(),
        purpose,
        message: 'If an account matches this email, a verification code has been sent.',
      };
    }
    throw ApiError.notFound('Account not found for the provided email and role', 'ACCOUNT_NOT_FOUND');
  }

  return createAndSendOtp({ email: account.email, role, purpose });
}

async function verifyEmailOtp({ email, role, otp }) {
  await verifyOtpRecord({ email, role, purpose: 'email_verification', otp });
  const Model = getModelByRole(role);
  const account = await Model.findOneAndUpdate(
    { email: email.toLowerCase() },
    { $set: { isEmailVerified: true } },
    { new: true }
  );
  if (!account) {
    throw ApiError.notFound('Account not found', 'ACCOUNT_NOT_FOUND');
  }
  return { verified: true, user: account.toJSON() };
}

async function resetPassword({ email, role, otp, newPassword }) {
  await verifyOtpRecord({ email, role, purpose: 'password_reset', otp });
  const Model = getModelByRole(role);
  const account = await Model.findOne({ email: email.toLowerCase() });
  if (!account) {
    throw ApiError.notFound('Account not found', 'ACCOUNT_NOT_FOUND');
  }
  account.passwordHash = await Model.hashPassword(newPassword);
  account.tokenVersion += 1;
  account.refreshTokenHash = undefined;
  account.failedLoginAttempts = 0;
  account.lockUntil = undefined;
  await account.save();

  return { passwordReset: true };
}

async function changePassword({ userId, role, currentPassword, newPassword }) {
  const Model = getModelByRole(role);
  const account = await Model.findById(userId).select('+passwordHash');
  if (!account) {
    throw ApiError.notFound('Account not found', 'ACCOUNT_NOT_FOUND');
  }
  const ok = await account.comparePassword(currentPassword);
  if (!ok) {
    throw ApiError.badRequest('Current password is incorrect', null, 'INVALID_CURRENT_PASSWORD');
  }
  account.passwordHash = await Model.hashPassword(newPassword);
  account.tokenVersion += 1;
  account.refreshTokenHash = undefined;
  await account.save();
  return { passwordChanged: true };
}

async function loginWithOtp({ email, role, otp }) {
  await verifyOtpRecord({ email, role, purpose: 'login_otp', otp });
  const Model = getModelByRole(role);
  const account = await Model.findOne({ email: email.toLowerCase() });
  if (!account) {
    throw ApiError.notFound('Account not found', 'ACCOUNT_NOT_FOUND');
  }
  if (!account.isActive) {
    throw ApiError.forbidden('Account is deactivated. Please contact support.', 'ACCOUNT_DEACTIVATED');
  }
  const tokens = await issueAuthTokens(account, role);
  return { user: account.toJSON(), tokens };
}

module.exports = {
  registerCustomer,
  registerWorkshop,
  login,
  loginWithOtp,
  refreshSession,
  logout,
  requestOtp,
  verifyEmailOtp,
  resetPassword,
  changePassword,
  createAndSendOtp,
  verifyOtpRecord,
};
