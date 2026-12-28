'use strict';

const mongoose = require('mongoose');
const { VEHICLE_CATEGORIES } = require('../config/constants');

const capacityHistoryEntrySchema = new mongoose.Schema(
  {
    recordedAt: { type: Date, default: Date.now },
    totalCapacity: { type: Number, required: true, min: 0 },
    bookedCount: { type: Number, required: true, min: 0 },
    utilizationPercent: { type: Number, required: true, min: 0, max: 100 },
    reason: { type: String, trim: true, maxlength: 200 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId },
  },
  { _id: false }
);

const workshopCapacitySchema = new mongoose.Schema(
  {
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      required: true,
      index: true,
    },
    date: {
      type: String, // ISO date string YYYY-MM-DD for timezone-safe daily capacity tracking
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    vehicleCategory: {
      type: String,
      enum: VEHICLE_CATEGORIES,
      required: true,
    },
    totalCapacity: { type: Number, required: true, min: 0 },
    bookedCount: { type: Number, default: 0, min: 0 },
    reservedWalkInCount: { type: Number, default: 0, min: 0 },
    isOpen: { type: Boolean, default: true },
    notes: { type: String, trim: true, maxlength: 500 },
    usageHistory: { type: [capacityHistoryEntrySchema], default: [] },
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

workshopCapacitySchema.virtual('availableCount').get(function availableCount() {
  return Math.max(0, this.totalCapacity - this.bookedCount - this.reservedWalkInCount);
});

workshopCapacitySchema.virtual('utilizationPercent').get(function utilizationPercent() {
  if (this.totalCapacity === 0) return 0;
  return Number(
    (((this.bookedCount + this.reservedWalkInCount) / this.totalCapacity) * 100).toFixed(2)
  );
});

workshopCapacitySchema.index(
  { workshop: 1, date: 1, vehicleCategory: 1 },
  { unique: true }
);
workshopCapacitySchema.index({ date: 1, vehicleCategory: 1, isOpen: 1 });

module.exports = mongoose.model('WorkshopCapacity', workshopCapacitySchema);
