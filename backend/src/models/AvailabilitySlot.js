'use strict';

const mongoose = require('mongoose');
const { VEHICLE_CATEGORIES } = require('../config/constants');

const availabilitySlotSchema = new mongoose.Schema(
  {
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      required: true,
      index: true,
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    startTime: {
      type: String, // HH:mm (24h)
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    endTime: {
      type: String, // HH:mm (24h)
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    vehicleCategory: {
      type: String,
      enum: VEHICLE_CATEGORIES,
      required: true,
    },
    maxCapacity: { type: Number, required: true, min: 1 },
    bookedCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

availabilitySlotSchema.virtual('remainingCapacity').get(function remainingCapacity() {
  return Math.max(0, this.maxCapacity - this.bookedCount);
});

availabilitySlotSchema.virtual('isAvailable').get(function isAvailable() {
  return this.isActive && this.bookedCount < this.maxCapacity;
});

availabilitySlotSchema.index(
  { workshop: 1, date: 1, startTime: 1, vehicleCategory: 1 },
  { unique: true }
);
availabilitySlotSchema.index({ workshop: 1, date: 1, isActive: 1 });

module.exports = mongoose.model('AvailabilitySlot', availabilitySlotSchema);
