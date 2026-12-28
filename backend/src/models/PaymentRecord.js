'use strict';

const mongoose = require('mongoose');
const { PAYMENT_STATUS } = require('../config/constants');

const paymentRecordSchema = new mongoose.Schema(
  {
    paymentId: {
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
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      index: true,
    },
    roadsideAssistance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RoadsideAssistance',
    },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR', uppercase: true },
    taxAmount: { type: Number, default: 0, min: 0 },
    method: {
      type: String,
      enum: ['card', 'upi', 'net_banking', 'wallet', 'cash', 'insurance'],
      required: true,
    },
    gatewayProvider: { type: String, trim: true, default: 'manual' },
    gatewayTransactionId: { type: String, trim: true, sparse: true, index: true },
    status: {
      type: String,
      enum: PAYMENT_STATUS,
      default: 'pending',
      index: true,
    },
    paidAt: { type: Date },
    refundAmount: { type: Number, default: 0, min: 0 },
    refundReason: { type: String, trim: true, maxlength: 500 },
    refundedAt: { type: Date },
    receiptUrl: { type: String, trim: true },
    metadata: { type: mongoose.Schema.Types.Mixed },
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

paymentRecordSchema.index({ customer: 1, createdAt: -1 });
paymentRecordSchema.index({ workshop: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('PaymentRecord', paymentRecordSchema);
