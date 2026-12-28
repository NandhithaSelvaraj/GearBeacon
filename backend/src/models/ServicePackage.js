'use strict';

const mongoose = require('mongoose');
const { VEHICLE_CATEGORIES } = require('../config/constants');

const servicePackageSchema = new mongoose.Schema(
  {
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 1500 },
    vehicleCategory: { type: String, enum: VEHICLE_CATEGORIES, required: true, index: true },
    services: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Service package must include at least one service.',
      },
    },
    originalPrice: { type: Number, required: true, min: 0 },
    packagePrice: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    currency: { type: String, default: 'INR', uppercase: true },
    estimatedDurationMinutes: { type: Number, required: true, min: 15 },
    warrantyDays: { type: Number, default: 0, min: 0 },
    includesPickupDrop: { type: Boolean, default: false },
    includesDoorstep: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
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

servicePackageSchema.index({ workshop: 1, vehicleCategory: 1, isActive: 1 });

servicePackageSchema.pre('validate', function computeDiscount(next) {
  if (this.originalPrice > 0 && this.packagePrice <= this.originalPrice) {
    this.discountPercent = Number(
      (((this.originalPrice - this.packagePrice) / this.originalPrice) * 100).toFixed(2)
    );
  }
  next();
});

module.exports = mongoose.model('ServicePackage', servicePackageSchema);
