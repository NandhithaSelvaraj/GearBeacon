'use strict';

const { z } = require('zod');
const {
  WORKSHOP_APPROVAL_STATUS,
  FEEDBACK_STATUS,
  VEHICLE_CATEGORIES,
  SERVICE_CATEGORIES,
  BOOKING_STATUS,
  CLAIM_STATUS,
} = require('../config/constants');

const updateAdminProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  avatarUrl: z.string().url().optional(),
});

const updateCustomerStatusSchema = z.object({
  isActive: z.boolean(),
});

const updateWorkshopApprovalSchema = z.object({
  approvalStatus: z.enum(WORKSHOP_APPROVAL_STATUS),
  approvalNotes: z.string().trim().max(1000).optional(),
});

const createCatalogServiceSchema = z.object({
  code: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(140),
  category: z.enum(SERVICE_CATEGORIES),
  description: z.string().trim().max(1500).optional(),
  vehicleCategories: z.array(z.enum(VEHICLE_CATEGORIES)).min(1),
  basePrice: z.number().min(0),
  estimatedDurationMinutes: z.number().int().min(15).max(1440),
  supportsDoorstep: z.boolean().optional(),
  supportsPickup: z.boolean().optional(),
  warrantyDays: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const updateCatalogServiceSchema = createCatalogServiceSchema.partial();

const resolveFeedbackSchema = z.object({
  status: z.enum(FEEDBACK_STATUS),
  adminResolutionNotes: z.string().trim().max(1500).optional(),
});

const broadcastNotificationSchema = z.object({
  targetRole: z.enum(['customer', 'workshop', 'all']),
  title: z.string().trim().min(3).max(160),
  message: z.string().trim().min(5).max(1000),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
});

const updateVehicleStatusSchema = z.object({
  isActive: z.boolean(),
});

const adminUpdateBookingStatusSchema = z.object({
  status: z.enum(BOOKING_STATUS),
  note: z.string().trim().max(500).optional(),
  cancellationReason: z.string().trim().max(500).optional(),
});

const reviewClaimSchema = z.object({
  status: z.enum(CLAIM_STATUS),
  approvedAmount: z.number().min(0).optional(),
  reviewerNotes: z.string().trim().max(1500).optional(),
});

module.exports = {
  updateAdminProfileSchema,
  updateCustomerStatusSchema,
  updateWorkshopApprovalSchema,
  createCatalogServiceSchema,
  updateCatalogServiceSchema,
  resolveFeedbackSchema,
  broadcastNotificationSchema,
  updateVehicleStatusSchema,
  adminUpdateBookingStatusSchema,
  reviewClaimSchema,
};
