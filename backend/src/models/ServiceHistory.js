'use strict';

const mongoose = require('mongoose');

const serviceHistorySchema = new mongoose.Schema(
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
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      required: true,
      index: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      unique: true,
      sparse: true,
    },
    serviceDate: { type: Date, required: true, index: true },
    odometerKm: { type: Number, min: 0 },
    servicesPerformed: [
      {
        name: { type: String, required: true, trim: true },
        price: { type: Number, min: 0, default: 0 },
      },
    ],
    partsReplaced: [
      {
        partName: { type: String, required: true, trim: true },
        partNumber: { type: String, trim: true },
        quantity: { type: Number, min: 1, default: 1 },
        cost: { type: Number, min: 0, default: 0 },
        warrantyMonths: { type: Number, min: 0, default: 0 },
      },
    ],
    laborCost: { type: Number, min: 0, default: 0 },
    totalCost: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR', uppercase: true },
    mechanicName: { type: String, trim: true },
    invoiceNumber: { type: String, trim: true },
    invoiceUrl: { type: String, trim: true },
    recommendations: { type: String, trim: true, maxlength: 1500 },
    nextServiceDueDate: { type: Date },
    nextServiceDueKm: { type: Number, min: 0 },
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

serviceHistorySchema.index({ vehicle: 1, serviceDate: -1 });
serviceHistorySchema.index({ customer: 1, serviceDate: -1 });

module.exports = mongoose.model('ServiceHistory', serviceHistorySchema);
