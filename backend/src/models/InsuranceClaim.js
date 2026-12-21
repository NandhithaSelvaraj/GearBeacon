'use strict';

const mongoose = require('mongoose');
const { CLAIM_STATUS } = require('../config/constants');

const insuranceClaimSchema = new mongoose.Schema(
  {
    claimId: {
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
    insurance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Insurance',
      required: true,
      index: true,
    },
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
    },
    incidentDate: { type: Date, required: true },
    incidentLocation: { type: String, trim: true, maxlength: 300 },
    incidentType: {
      type: String,
      enum: ['collision', 'theft', 'natural_disaster', 'fire', 'vandalism', 'third_party', 'other'],
      required: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    estimatedDamageAmount: { type: Number, required: true, min: 0 },
    approvedAmount: { type: Number, min: 0 },
    currency: { type: String, default: 'INR', uppercase: true },
    evidenceUrls: { type: [String], default: [] },
    policeReportNumber: { type: String, trim: true },
    status: {
      type: String,
      enum: CLAIM_STATUS,
      default: 'submitted',
      index: true,
    },
    reviewerNotes: { type: String, trim: true, maxlength: 1500 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    settledAt: { type: Date },
    timeline: [
      {
        status: { type: String, enum: CLAIM_STATUS, required: true },
        note: { type: String, trim: true },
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

insuranceClaimSchema.index({ customer: 1, createdAt: -1 });
insuranceClaimSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('InsuranceClaim', insuranceClaimSchema);
