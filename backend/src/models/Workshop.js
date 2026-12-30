'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { config } = require('../config/env');
const {
  VEHICLE_CATEGORIES,
  WORKSHOP_APPROVAL_STATUS,
  SERVICE_PREFERENCES,
} = require('../config/constants');

const operatingHourSchema = new mongoose.Schema(
  {
    day: {
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      required: true,
    },
    openTime: { type: String, trim: true, default: '09:00' },
    closeTime: { type: String, trim: true, default: '19:00' },
    isClosed: { type: Boolean, default: false },
  },
  { _id: false }
);

const workshopSchema = new mongoose.Schema(
  {
    businessName: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
    ownerName: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, required: true, unique: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, default: 'workshop', immutable: true },
    registrationNumber: { type: String, trim: true, sparse: true, unique: true },
    gstNumber: { type: String, trim: true },
    description: { type: String, trim: true, maxlength: 1500 },
    logoUrl: { type: String, trim: true },
    galleryUrls: { type: [String], default: [] },
    address: {
      line1: { type: String, required: true, trim: true },
      line2: { type: String, trim: true },
      city: { type: String, required: true, trim: true, index: true },
      state: { type: String, required: true, trim: true },
      postalCode: { type: String, required: true, trim: true },
      country: { type: String, trim: true, default: 'India' },
    },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: {
        type: [Number],
        default: undefined,
        validate: {
          validator: (coords) =>
            coords === undefined ||
            coords === null ||
            (Array.isArray(coords) &&
              coords.length === 2 &&
              coords[0] >= -180 &&
              coords[0] <= 180 &&
              coords[1] >= -90 &&
              coords[1] <= 90),
          message: 'Coordinates must be [longitude, latitude] within valid ranges.',
        },
      },
    },
    supportedVehicleCategories: {
      type: [{ type: String, enum: VEHICLE_CATEGORIES }],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Workshop must support at least one vehicle category.',
      },
    },
    supportedBrands: { type: [String], default: [] },
    serviceModes: {
      type: [{ type: String, enum: SERVICE_PREFERENCES }],
      default: ['walk_in'],
    },
    supportsRoadsideAssistance: { type: Boolean, default: false },
    supportsResaleInspection: { type: Boolean, default: false },
    serviceRadiusKm: { type: Number, default: 15, min: 1, max: 200 },
    pickupCharge: { type: Number, default: 0, min: 0 },
    doorstepCharge: { type: Number, default: 0, min: 0 },
    operatingHours: { type: [operatingHourSchema], default: [] },
    defaultCapacityByCategory: {
      two_wheeler: { type: Number, default: 0, min: 0 },
      car: { type: Number, default: 0, min: 0 },
      commercial: { type: Number, default: 0, min: 0 },
      ev: { type: Number, default: 0, min: 0 },
      other: { type: Number, default: 0, min: 0 },
    },
    certifications: { type: [String], default: [] },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    completedBookingsCount: { type: Number, default: 0, min: 0 },
    approvalStatus: {
      type: String,
      enum: WORKSHOP_APPROVAL_STATUS,
      default: 'pending',
      index: true,
    },
    approvalNotes: { type: String, trim: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    approvedAt: { type: Date },
    isEmailVerified: { type: Boolean, default: false },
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

workshopSchema.index({ location: '2dsphere' });
workshopSchema.index({ approvalStatus: 1, isActive: 1, supportedVehicleCategories: 1 });
workshopSchema.index({ ratingAverage: -1 });
workshopSchema.index({ businessName: 'text', description: 'text', 'address.city': 'text' });

workshopSchema.methods.comparePassword = async function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

workshopSchema.statics.hashPassword = async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, config.security.bcryptSaltRounds);
};

module.exports = mongoose.model('Workshop', workshopSchema);
