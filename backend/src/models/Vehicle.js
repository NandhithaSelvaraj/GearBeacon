'use strict';

const mongoose = require('mongoose');
const { VEHICLE_CATEGORIES, FUEL_TYPES } = require('../config/constants');

const vehicleSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    category: { type: String, enum: VEHICLE_CATEGORIES, required: true, index: true },
    make: { type: String, required: true, trim: true, maxlength: 80 },
    model: { type: String, required: true, trim: true, maxlength: 80 },
    variant: { type: String, trim: true, maxlength: 80 },
    year: { type: Number, required: true, min: 1950, max: 2100 },
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    vin: { type: String, trim: true, uppercase: true, sparse: true, unique: true },
    engineNumber: { type: String, trim: true, uppercase: true },
    fuelType: { type: String, enum: FUEL_TYPES, required: true },
    transmission: {
      type: String,
      enum: ['manual', 'automatic', 'amt', 'cvt', 'dct', 'single_speed', 'other'],
      default: 'manual',
    },
    color: { type: String, trim: true },
    odometerKm: { type: Number, default: 0, min: 0 },
    purchaseDate: { type: Date },
    lastServiceDate: { type: Date },
    nextServiceDueDate: { type: Date },
    imageUrl: { type: String, trim: true },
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

vehicleSchema.index({ customer: 1, isActive: 1 });
vehicleSchema.index({ make: 1, model: 1, year: -1 });

module.exports = mongoose.model('Vehicle', vehicleSchema);
