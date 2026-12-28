'use strict';

const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/tokens');
const { Customer, Workshop, Admin } = require('../models');
const { ROLES } = require('../config/constants');

function getAccountModelByRole(role) {
  switch (role) {
    case ROLES.CUSTOMER:
      return Customer;
    case ROLES.WORKSHOP:
      return Workshop;
    case ROLES.ADMIN:
      return Admin;
    default:
      return null;
  }
}

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  if (req.cookies && req.cookies.accessToken) {
    return req.cookies.accessToken;
  }
  return null;
}

const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    throw ApiError.unauthorized('Authentication token missing', 'TOKEN_MISSING');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    const code = err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID';
    throw ApiError.unauthorized('Invalid or expired authentication token', code);
  }

  if (payload.type !== 'access') {
    throw ApiError.unauthorized('Invalid token type', 'TOKEN_INVALID_TYPE');
  }

  const AccountModel = getAccountModelByRole(payload.role);
  if (!AccountModel) {
    throw ApiError.unauthorized('Invalid account role', 'INVALID_ROLE');
  }

  const account = await AccountModel.findById(payload.sub);
  if (!account || !account.isActive) {
    throw ApiError.unauthorized('Account not found or deactivated', 'ACCOUNT_INACTIVE');
  }

  if (account.tokenVersion !== payload.tv) {
    throw ApiError.unauthorized('Session invalidated. Please log in again.', 'TOKEN_REVOKED');
  }

  req.user = {
    id: account._id,
    role: payload.role,
    email: account.email,
    tier: account.tier || null,
    permissions: account.permissions || [],
    approvalStatus: account.approvalStatus || null,
    account,
  };

  next();
});

const optionalAuthenticate = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return next();
  }

  try {
    const payload = verifyAccessToken(token);
    if (payload.type !== 'access') return next();
    const AccountModel = getAccountModelByRole(payload.role);
    if (!AccountModel) return next();
    const account = await AccountModel.findById(payload.sub);
    if (account && account.isActive && account.tokenVersion === payload.tv) {
      req.user = {
        id: account._id,
        role: payload.role,
        email: account.email,
        tier: account.tier || null,
        permissions: account.permissions || [],
        approvalStatus: account.approvalStatus || null,
        account,
      };
    }
  } catch (_err) {
    // Ignore invalid optional tokens
  }
  return next();
});

function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `Role '${req.user.role}' is not authorized to access this resource`,
          'FORBIDDEN_ROLE'
        )
      );
    }
    return next();
  };
}

function requireApprovedWorkshop(req, _res, next) {
  if (!req.user || req.user.role !== ROLES.WORKSHOP) {
    return next(ApiError.forbidden('Workshop access required', 'FORBIDDEN_ROLE'));
  }
  if (req.user.approvalStatus !== 'approved') {
    return next(
      ApiError.forbidden(
        `Workshop account is currently '${req.user.approvalStatus}'. Admin approval is required for operational actions.`,
        'WORKSHOP_NOT_APPROVED'
      )
    );
  }
  return next();
}

function requireAdminPermission(...requiredPermissions) {
  return (req, _res, next) => {
    if (!req.user || req.user.role !== ROLES.ADMIN) {
      return next(ApiError.forbidden('Admin access required', 'FORBIDDEN_ROLE'));
    }
    if (req.user.tier === 'super_admin') {
      return next();
    }
    const hasAll = requiredPermissions.every((perm) => req.user.permissions.includes(perm));
    if (!hasAll) {
      return next(
        ApiError.forbidden('Insufficient admin permissions for this operation', 'INSUFFICIENT_PERMISSIONS')
      );
    }
    return next();
  };
}

module.exports = {
  authenticate,
  optionalAuthenticate,
  authorize,
  requireApprovedWorkshop,
  requireAdminPermission,
  getAccountModelByRole,
};
