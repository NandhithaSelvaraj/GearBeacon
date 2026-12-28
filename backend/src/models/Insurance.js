'use strict';

const mongoose = require('mongoose');

const insuranceSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    providerName: { type: String, required: true, trim: true, maxlength: 160 },
    policyNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    policyType: {
      type: String,
      enum: ['third_party', 'comprehensive', 'zero_depreciation', 'own_damage', 'commercial'],
      required: true,
    },
    startDate: { type: Date, required: true },
    expiryDate: { type: Date, required: true, index: true },
    premiumAmount: { type: Number, required: true, min: 0 },
    insuredDeclaredValue: { type: Number, min: 0 },
    currency: { type: String, default: 'INR', uppercase: true },
    coverageDetails: { type: [String], default: [] },
    addOns: { type: [String], default: [] },
    documentUrl: { type: String, trim: true },
    status: {
      type: String,
      enum: ['active', 'expiring_soon', 'expired', 'cancelled'],
      default: 'active',
      index: true,
    },
    reminderSentAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

insuranceSchema.index({ customer: 1, vehicle: 1 });
insuranceSchema.index({ expiryDate: 1, status: 1 });

module.exports = mongoose.model('Insurance', insuranceSchema);
