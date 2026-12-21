'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { config } = require('../config/env');
const { ADMIN_TIERS } = require('../config/constants');

const adminSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, trim: true, sparse: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, default: 'admin', immutable: true },
    tier: {
      type: String,
      enum: Object.values(ADMIN_TIERS),
      default: ADMIN_TIERS.OPERATIONS_ADMIN,
      index: true,
    },
    permissions: {
      type: [String],
      default: ['read:all', 'manage:workshops', 'manage:bookings', 'manage:feedback'],
    },
    avatarUrl: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
    tokenVersion: { type: Number, default: 0 },
    refreshTokenHash: { type: String, select: false },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.refreshTokenHash;
        delete ret.failedLoginAttempts;
        delete ret.lockUntil;
        delete ret.__v;
        return ret;
      },
    },
  }
);

adminSchema.methods.comparePassword = async function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

adminSchema.statics.hashPassword = async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, config.security.bcryptSaltRounds);
};

module.exports = mongoose.model('Admin', adminSchema);
