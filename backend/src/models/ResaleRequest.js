'use strict';

const mongoose = require('mongoose');
const { RESALE_STATUS } = require('../config/constants');

const resaleRequestSchema = new mongoose.Schema(
  {
    resaleId: {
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
      index: true,
    },
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      index: true,
    },
    assignedInspector: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mechanic',
    },
    currentOdometerKm: { type: Number, required: true, min: 0 },
    ownersCount: { type: Number, default: 1, min: 1 },
    conditionSelfReport: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'needs_repair'],
      default: 'good',
    },
    accidentHistory: { type: Boolean, default: false },
    expectedPrice: { type: Number, min: 0 },
    currency: { type: String, default: 'INR', uppercase: true },
    imageUrls: { type: [String], default: [] },
    notes: { type: String, trim: true, maxlength: 1500 },
    inspectionScheduledAt: { type: Date },
    inspectionReport: {
      overallScore: { type: Number, min: 0, max: 100 },
      engineCondition: { type: String, trim: true },
      exteriorCondition: { type: String, trim: true },
      interiorCondition: { type: String, trim: true },
      tyresCondition: { type: String, trim: true },
      electronicsCondition: { type: String, trim: true },
      estimatedRepairCost: { type: Number, min: 0 },
      inspectorNotes: { type: String, trim: true, maxlength: 2000 },
      inspectedAt: { type: Date },
      documentUrls: { type: [String], default: [] },
    },
    aiEstimatedValueRange: {
      min: { type: Number, min: 0 },
      max: { type: Number, min: 0 },
      source: { type: String, trim: true },
      evaluatedAt: { type: Date },
    },
    offeredPrice: { type: Number, min: 0 },
    status: {
      type: String,
      enum: RESALE_STATUS,
      default: 'requested',
      index: true,
    },
    progressPercent: { type: Number, default: 10, min: 0, max: 100 },
    timeline: [
      {
        status: { type: String, enum: RESALE_STATUS, required: true },
        note: { type: String, trim: true },
        updatedByRole: { type: String, enum: ['customer', 'workshop', 'admin', 'system'] },
        timestamp: { type: Date, default: Date.now },
      },
    ],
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

resaleRequestSchema.index({ customer: 1, createdAt: -1 });
resaleRequestSchema.index({ workshop: 1, status: 1 });

module.exports = mongoose.model('ResaleRequest', resaleRequestSchema);
