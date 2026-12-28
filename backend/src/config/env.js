'use strict';

const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function toInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toFloat(value, fallback) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toBool(value, fallback = false) {
  if (typeof value === 'undefined' || value === '') return fallback;
  return String(value).toLowerCase() === 'true';
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const config = {
  nodeEnv,
  isProduction,
  port: toInt(process.env.PORT, 5000),
  apiPrefix: process.env.API_PREFIX || '/api/v1',

  mongo: {
    uri: process.env.MONGODB_URI || '',
    dbName: process.env.MONGODB_DB_NAME || undefined,
    maxPoolSize: toInt(process.env.MONGODB_MAX_POOL_SIZE, 10),
    serverSelectionTimeoutMS: toInt(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS, 10000),
    socketTimeoutMS: toInt(process.env.MONGODB_SOCKET_TIMEOUT_MS, 45000),
  },

  cors: {
    origins: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  },

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || '',
    refreshSecret: process.env.JWT_REFRESH_SECRET || '',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    issuer: process.env.JWT_ISSUER || 'gearbeacon-api',
    audience: process.env.JWT_AUDIENCE || 'gearbeacon-clients',
  },

  security: {
    bcryptSaltRounds: toInt(process.env.BCRYPT_SALT_ROUNDS, 12),
    maxFailedLoginAttempts: toInt(process.env.MAX_FAILED_LOGIN_ATTEMPTS, 5),
    accountLockMinutes: toInt(process.env.ACCOUNT_LOCK_MINUTES, 15),
  },

  otp: {
    expiresMinutes: toInt(process.env.OTP_EXPIRES_MINUTES, 10),
    maxAttempts: toInt(process.env.OTP_MAX_ATTEMPTS, 5),
    returnInResponse: !isProduction && toBool(process.env.OTP_RETURN_IN_RESPONSE, false),
  },

  email: {
    provider: process.env.EMAIL_PROVIDER || 'console',
    from: process.env.EMAIL_FROM || 'noreply@gearbeacon.local',
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: toInt(process.env.SMTP_PORT, 587),
    smtpUser: process.env.SMTP_USER || '',
    smtpPass: process.env.SMTP_PASS || '',
  },

  rateLimit: {
    windowMs: toInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    maxRequests: toInt(process.env.RATE_LIMIT_MAX_REQUESTS, 200),
    authMaxRequests: toInt(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS, 25),
  },

  aiMl: {
    baseUrl: (process.env.AI_ML_BASE_URL || '').replace(/\/+$/, ''),
    apiKey: process.env.AI_ML_API_KEY || '',
    timeoutMs: toInt(process.env.AI_ML_TIMEOUT_MS, 8000),
    allowSyntheticPreview: toBool(process.env.AI_ML_ALLOW_SYNTHETIC_PREVIEW, false),
  },

  matching: {
    weights: {
      distance: toFloat(process.env.MATCH_WEIGHT_DISTANCE, 0.25),
      price: toFloat(process.env.MATCH_WEIGHT_PRICE, 0.2),
      rating: toFloat(process.env.MATCH_WEIGHT_RATING, 0.2),
      availability: toFloat(process.env.MATCH_WEIGHT_AVAILABILITY, 0.2),
      compatibility: toFloat(process.env.MATCH_WEIGHT_COMPATIBILITY, 0.15),
    },
    defaultRadiusKm: toFloat(process.env.MATCH_DEFAULT_RADIUS_KM, 25),
  },
};

function validateRequiredConfig({ requireMongo = true } = {}) {
  const missing = [];
  if (requireMongo && !config.mongo.uri) missing.push('MONGODB_URI');
  if (!config.jwt.accessSecret) missing.push('JWT_ACCESS_SECRET');
  if (!config.jwt.refreshSecret) missing.push('JWT_REFRESH_SECRET');

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (isProduction) {
    if (config.jwt.accessSecret.length < 32 || config.jwt.refreshSecret.length < 32) {
      throw new Error('JWT secrets must be at least 32 characters long in production.');
    }
    if (config.jwt.accessSecret === config.jwt.refreshSecret) {
      throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct.');
    }
  }
}

module.exports = { config, validateRequiredConfig };
