'use strict';

const mongoose = require('mongoose');
const { VEHICLE_CATEGORIES, SERVICE_CATEGORIES } = require('../config/constants');

const mechanicSchema = new mongoose.Schema(
  {
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      required: true,
      index: true,
    },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    employeeCode: { type: String, trim: true },
    specializations: {
      type: [{ type: String, enum: SERVICE_CATEGORIES }],
      default: [],
    },
    vehicleCategories: {
      type: [{ type: String, enum: VEHICLE_CATEGORIES }],
      required: true,
    },
    experienceYears: { type: Number, default: 0, min: 0, max: 60 },
    certifications: { type: [String], default: [] },
    availabilityStatus: {
      type: String,
      enum: ['available', 'busy', 'on_leave', 'inactive'],
      default: 'available',
      index: true,
    },
    activeJobsCount: { type: Number, default: 0, min: 0 },
    completedJobsCount: { type: Number, default: 0, min: 0 },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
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

mechanicSchema.index({ workshop: 1, availabilityStatus: 1, isActive: 1 });
mechanicSchema.index({ workshop: 1, employeeCode: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Mechanic', mechanicSchema);
