'use strict';

const mongoose = require('mongoose');
const { ROADSIDE_STATUS } = require('../config/constants');

const roadsideAssistanceSchema = new mongoose.Schema(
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
    assignedWorkshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      index: true,
    },
    assignedMechanic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mechanic',
    },
    issueType: {
      type: String,
      enum: [
        'flat_tyre',
        'battery_jumpstart',
        'fuel_delivery',
        'engine_breakdown',
        'accident_towing',
        'lockout',
        'overheating',
        'ev_charge_depleted',
        'other',
      ],
      required: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    description: { type: String, trim: true, maxlength: 1500 },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (coords) =>
            Array.isArray(coords) &&
            coords.length === 2 &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90,
          message: 'Coordinates must be [longitude, latitude].',
        },
      },
    },
    addressText: { type: String, trim: true, maxlength: 500 },
    contactPhone: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ROADSIDE_STATUS,
      default: 'requested',
      index: true,
    },
    estimatedArrivalMinutes: { type: Number, min: 0 },
    estimatedCost: { type: Number, min: 0 },
    finalCost: { type: Number, min: 0 },
    timeline: [
      {
        status: { type: String, enum: ROADSIDE_STATUS, required: true },
        note: { type: String, trim: true },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    resolvedAt: { type: Date },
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

roadsideAssistanceSchema.index({ location: '2dsphere' });
roadsideAssistanceSchema.index({ customer: 1, createdAt: -1 });
roadsideAssistanceSchema.index({ status: 1, severity: 1 });

module.exports = mongoose.model('RoadsideAssistance', roadsideAssistanceSchema);
