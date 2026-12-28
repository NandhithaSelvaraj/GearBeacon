'use strict';

const mongoose = require('mongoose');
const { OTP_PURPOSES } = require('../config/constants');

const otpTokenSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    role: { type: String, enum: ['customer', 'workshop', 'admin'], required: true },
    purpose: { type: String, enum: OTP_PURPOSES, required: true },
    codeHash: { type: String, required: true, select: false },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    consumedAt: { type: Date },
  },
  { timestamps: true }
);

otpTokenSchema.index({ email: 1, role: 1, purpose: 1, createdAt: -1 });

module.exports = mongoose.model('OtpToken', otpTokenSchema);
