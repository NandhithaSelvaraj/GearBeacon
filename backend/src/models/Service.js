'use strict';

const mongoose = require('mongoose');
const { VEHICLE_CATEGORIES, SERVICE_CATEGORIES } = require('../config/constants');

const serviceSchema = new mongoose.Schema(
  {
    // Null workshop means platform-level catalog service template managed by Overall Admin
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      default: null,
      index: true,
    },
    catalogService: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    code: { type: String, trim: true, uppercase: true, sparse: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    category: { type: String, enum: SERVICE_CATEGORIES, required: true, index: true },
    description: { type: String, trim: true, maxlength: 1500 },
    vehicleCategories: {
      type: [{ type: String, enum: VEHICLE_CATEGORIES }],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Service must apply to at least one vehicle category.',
      },
    },
    basePrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR', uppercase: true },
    estimatedDurationMinutes: { type: Number, required: true, min: 15 },
    supportsDoorstep: { type: Boolean, default: false },
    supportsPickup: { type: Boolean, default: true },
    warrantyDays: { type: Number, default: 0, min: 0 },
    partsIncluded: { type: [String], default: [] },
    isPlatformTemplate: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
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

serviceSchema.index({ workshop: 1, category: 1, isActive: 1 });
serviceSchema.index({ isPlatformTemplate: 1, category: 1 });
serviceSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Service', serviceSchema);
