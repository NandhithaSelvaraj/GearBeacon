'use strict';

const mongoose = require('mongoose');
const {
  REQUEST_STATUS,
  SERVICE_PREFERENCES,
  VEHICLE_CATEGORIES,
} = require('../config/constants');

const matchedWorkshopEntrySchema = new mongoose.Schema(
  {
    workshop: { type: mongoose.Schema.Types.ObjectId, ref: 'Workshop', required: true },
    totalScore: { type: Number, required: true, min: 0, max: 100 },
    scoreBreakdown: {
      distance: { type: Number, default: 0 },
      price: { type: Number, default: 0 },
      rating: { type: Number, default: 0 },
      availability: { type: Number, default: 0 },
      compatibility: { type: Number, default: 0 },
    },
    distanceKm: { type: Number, min: 0 },
    estimatedTotalPrice: { type: Number, min: 0 },
    matchedServicesCount: { type: Number, default: 0 },
    availableSlotsCount: { type: Number, default: 0 },
    isAlternative: { type: Boolean, default: false },
  },
  { _id: false }
);

const customerRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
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
    },
    vehicleCategory: {
      type: String,
      enum: VEHICLE_CATEGORIES,
      required: true,
    },
    requestedServices: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
      default: [],
    },
    requestedServiceCategories: {
      type: [String],
      default: [],
    },
    issueDescription: { type: String, trim: true, maxlength: 2000 },
    preferredDate: {
      type: String, // YYYY-MM-DD
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    preferredTimeWindow: {
      startTime: { type: String, trim: true },
      endTime: { type: String, trim: true },
    },
    servicePreference: {
      type: String,
      enum: SERVICE_PREFERENCES,
      default: 'walk_in',
    },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: undefined }, // [lng, lat]
    },
    maxDistanceKm: { type: Number, default: 25, min: 1, max: 200 },
    maxBudget: { type: Number, min: 0 },
    matchingWeightsUsed: {
      distance: Number,
      price: Number,
      rating: Number,
      availability: Number,
      compatibility: Number,
    },
    rankingSource: {
      type: String,
      enum: ['rule_based_backend', 'ai_ml_reranked'],
      default: 'rule_based_backend',
    },
    matchedWorkshops: {
      type: [matchedWorkshopEntrySchema],
      default: [],
    },
    selectedWorkshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
    },
    status: {
      type: String,
      enum: REQUEST_STATUS,
      default: 'open',
      index: true,
    },
    expiresAt: { type: Date },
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

customerRequestSchema.index({ customer: 1, status: 1, createdAt: -1 });
customerRequestSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('CustomerRequest', customerRequestSchema);
