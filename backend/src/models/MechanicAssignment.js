'use strict';

const mongoose = require('mongoose');

const mechanicAssignmentSchema = new mongoose.Schema(
  {
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      required: true,
      index: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      index: true,
    },
    mechanic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mechanic',
      required: true,
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workshop',
      required: true,
    },
    roleInJob: {
      type: String,
      enum: ['lead', 'assistant', 'inspector', 'quality_checker'],
      default: 'lead',
    },
    status: {
      type: String,
      enum: ['assigned', 'accepted', 'in_progress', 'paused', 'completed', 'reassigned'],
      default: 'assigned',
      index: true,
    },
    assignedAt: { type: Date, default: Date.now },
    startedAt: { type: Date },
    completedAt: { type: Date },
    estimatedMinutes: { type: Number, min: 0 },
    actualMinutes: { type: Number, min: 0 },
    notes: { type: String, trim: true, maxlength: 1000 },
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

mechanicAssignmentSchema.index({ workshop: 1, mechanic: 1, status: 1 });
mechanicAssignmentSchema.index({ booking: 1, mechanic: 1, status: 1 });

module.exports = mongoose.model('MechanicAssignment', mechanicAssignmentSchema);
