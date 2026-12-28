'use strict';

const mongoose = require('mongoose');
const {
  BOOKING_STATUS,
  SERVICE_PREFERENCES,
  VEHICLE_CATEGORIES,
} = require('../config/constants');

const bookingTimelineSchema = new mongoose.Schema(
  {
    status: { type: String, enum: BOOKING_STATUS, required: true },
    note: { type: String, trim: true, maxlength: 500 },
    updatedByRole: {
      type: String,
      enum: ['customer', 'workshop', 'admin', 'system'],
      required: true,
    },
    updatedById: { type: mongoose.Schema.Types.ObjectId },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bookingServiceItemSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    estimatedDurationMinutes: { type: Number, default: 60, min: 0 },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingId: {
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
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      required: true,
      index: true,
    },
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    vehicleCategory: {
      type: String,
      enum: VEHICLE_CATEGORIES,
      required: true,
    },
    customerRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CustomerRequest',
    },
    slot: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AvailabilitySlot',
      required: true,
      index: true,
    },
    scheduledDate: {
      type: String, // YYYY-MM-DD
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    scheduledStartTime: { type: String, required: true },
    scheduledEndTime: { type: String, required: true },
    services: {
      type: [bookingServiceItemSchema],
      default: [],
    },
    servicePackage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServicePackage',
    },
    servicePreference: {
      type: String,
      enum: SERVICE_PREFERENCES,
      default: 'walk_in',
    },
    pickupAddress: {
      line1: { type: String, trim: true },
      line2: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      postalCode: { type: String, trim: true },
      coordinates: { type: [Number], default: undefined },
    },
    pricing: {
      subtotal: { type: Number, required: true, min: 0 },
      serviceModeFee: { type: Number, default: 0, min: 0 },
      discountAmount: { type: Number, default: 0, min: 0 },
      taxAmount: { type: Number, default: 0, min: 0 },
      totalAmount: { type: Number, required: true, min: 0 },
      finalAmount: { type: Number, min: 0 },
      currency: { type: String, default: 'INR', uppercase: true },
    },
    status: {
      type: String,
      enum: BOOKING_STATUS,
      default: 'confirmed',
      index: true,
    },
    progressPercent: { type: Number, default: 0, min: 0, max: 100 },
    currentStageNote: { type: String, trim: true, maxlength: 500 },
    customerNotes: { type: String, trim: true, maxlength: 1000 },
    workshopNotes: { type: String, trim: true, maxlength: 1000 },
    cancellationReason: { type: String, trim: true, maxlength: 500 },
    assignedMechanic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mechanic',
    },
    tracking: {
      estimatedCompletionAt: { type: Date },
      checkedInAt: { type: Date },
      startedAt: { type: Date },
      completedAt: { type: Date },
      odometerInKm: { type: Number, min: 0 },
      odometerOutKm: { type: Number, min: 0 },
    },
    timeline: {
      type: [bookingTimelineSchema],
      default: [],
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'partially_paid', 'refunded'],
      default: 'pending',
    },
    isCapacityReleased: { type: Boolean, default: false },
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

// Prevent duplicate active bookings for the exact same customer, vehicle, and slot
bookingSchema.index(
  { customer: 1, vehicle: 1, slot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: {
        $in: [
          'pending',
          'confirmed',
          'checked_in',
          'in_progress',
          'awaiting_parts',
          'quality_check',
          'ready_for_pickup',
        ],
      },
    },
  }
);
bookingSchema.index({ workshop: 1, scheduledDate: 1, status: 1 });
bookingSchema.index({ customer: 1, createdAt: -1 });
bookingSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Booking', bookingSchema);
