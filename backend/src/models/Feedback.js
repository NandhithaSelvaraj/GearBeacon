'use strict';

const mongoose = require('mongoose');
const { FEEDBACK_TYPES, FEEDBACK_STATUS } = require('../config/constants');

const feedbackSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    type: {
      type: String,
      enum: FEEDBACK_TYPES,
      default: 'feedback',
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
      index: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      index: true,
    },
    rating: { type: Number, min: 1, max: 5 },
    subject: { type: String, trim: true, maxlength: 180 },
    category: {
      type: String,
      enum: ['service_quality', 'pricing', 'delay', 'staff_behavior', 'app_issue', 'billing', 'general'],
      default: 'general',
    },
    comment: { type: String, required: true, trim: true, maxlength: 2000 },
    attachments: { type: [String], default: [] },
    status: {
      type: String,
      enum: FEEDBACK_STATUS,
      default: 'open',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    workshopResponse: { type: String, trim: true, maxlength: 1500 },
    adminResolutionNotes: { type: String, trim: true, maxlength: 1500 },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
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

feedbackSchema.index({ workshop: 1, type: 1, createdAt: -1 });
feedbackSchema.index({ type: 1, status: 1, priority: 1 });

module.exports = mongoose.model('Feedback', feedbackSchema);
