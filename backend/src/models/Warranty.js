'use strict';

const mongoose = require('mongoose');

const warrantySchema = new mongoose.Schema(
  {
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
    warrantyType: {
      type: String,
      enum: ['manufacturer', 'extended', 'part', 'service', 'battery'],
      required: true,
    },
    providerName: { type: String, required: true, trim: true, maxlength: 160 },
    warrantyNumber: { type: String, trim: true, uppercase: true, sparse: true },
    coveredItem: { type: String, trim: true, maxlength: 200 },
    startDate: { type: Date, required: true },
    expiryDate: { type: Date, required: true, index: true },
    maxOdometerKm: { type: Number, min: 0 },
    terms: { type: String, trim: true, maxlength: 2000 },
    documentUrl: { type: String, trim: true },
    relatedBooking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    status: {
      type: String,
      enum: ['active', 'expired', 'claimed', 'voided'],
      default: 'active',
      index: true,
    },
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

warrantySchema.index({ customer: 1, vehicle: 1, status: 1 });

module.exports = mongoose.model('Warranty', warrantySchema);
