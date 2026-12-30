'use strict';

const { z } = require('zod');
const {
  VEHICLE_CATEGORIES,
  SERVICE_CATEGORIES,
  SERVICE_PREFERENCES,
  BOOKING_STATUS,
  RESALE_STATUS,
} = require('../config/constants');
const { geoPointSchema, addressSchema } = require('./auth.validator');

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:mm');

const updateWorkshopProfileSchema = z
  .object({
    businessName: z.string().trim().min(2).max(160),
    ownerName: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(7).max(20),
    registrationNumber: z.string().trim().max(80),
    gstNumber: z.string().trim().max(40),
    description: z.string().trim().max(1500),
    logoUrl: z.string().url(),
    galleryUrls: z.array(z.string().url()),
    address: addressSchema.omit({ label: true, location: true }),
    location: geoPointSchema.optional(),
    supportedVehicleCategories: z.array(z.enum(VEHICLE_CATEGORIES)).min(1),
    supportedBrands: z.array(z.string().trim()),
    serviceModes: z.array(z.enum(SERVICE_PREFERENCES)).min(1),
    supportsRoadsideAssistance: z.boolean(),
    supportsResaleInspection: z.boolean(),
    serviceRadiusKm: z.number().min(1).max(200),
    pickupCharge: z.number().min(0),
    doorstepCharge: z.number().min(0),
    defaultCapacityByCategory: z.object({
      two_wheeler: z.number().int().min(0).optional(),
      car: z.number().int().min(0).optional(),
      commercial: z.number().int().min(0).optional(),
      ev: z.number().int().min(0).optional(),
      other: z.number().int().min(0).optional(),
    }),
    certifications: z.array(z.string().trim()),
  })
  .partial();

const upsertCapacitySchema = z.object({
  date: isoDateSchema,
  vehicleCategory: z.enum(VEHICLE_CATEGORIES),
  totalCapacity: z.number().int().min(0),
  reservedWalkInCount: z.number().int().min(0).optional(),
  isOpen: z.boolean().optional(),
  notes: z.string().trim().max(500).optional(),
  reason: z.string().trim().max(200).optional(),
});

const createSlotsSchema = z.object({
  slots: z
    .array(
      z.object({
        date: isoDateSchema,
        startTime: timeSchema,
        endTime: timeSchema,
        vehicleCategory: z.enum(VEHICLE_CATEGORIES),
        maxCapacity: z.number().int().min(1),
        isActive: z.boolean().optional(),
      })
    )
    .min(1)
    .max(50),
});

const createServiceSchema = z.object({
  catalogService: objectIdSchema.optional(),
  code: z.string().trim().max(40).optional(),
  name: z.string().trim().min(2).max(140),
  category: z.enum(SERVICE_CATEGORIES),
  description: z.string().trim().max(1500).optional(),
  vehicleCategories: z.array(z.enum(VEHICLE_CATEGORIES)).min(1),
  basePrice: z.number().min(0),
  estimatedDurationMinutes: z.number().int().min(15).max(1440),
  supportsDoorstep: z.boolean().optional(),
  supportsPickup: z.boolean().optional(),
  warrantyDays: z.number().int().min(0).optional(),
  partsIncluded: z.array(z.string().trim()).optional(),
  isActive: z.boolean().optional(),
});

const updateServiceSchema = createServiceSchema.partial();

const createPackageSchema = z.object({
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().max(1500).optional(),
  vehicleCategory: z.enum(VEHICLE_CATEGORIES),
  services: z.array(objectIdSchema).min(1),
  originalPrice: z.number().min(0),
  packagePrice: z.number().min(0),
  estimatedDurationMinutes: z.number().int().min(15),
  warrantyDays: z.number().int().min(0).optional(),
  includesPickupDrop: z.boolean().optional(),
  includesDoorstep: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

const updatePackageSchema = createPackageSchema.partial();

const updateBookingStatusSchema = z.object({
  status: z.enum(BOOKING_STATUS),
  note: z.string().trim().max(500).optional(),
  progressPercent: z.number().min(0).max(100).optional(),
  finalAmount: z.number().min(0).optional(),
  odometerInKm: z.number().min(0).optional(),
  odometerOutKm: z.number().min(0).optional(),
  estimatedCompletionAt: z.string().datetime().optional(),
  cancellationReason: z.string().trim().max(500).optional(),
  recommendations: z.string().trim().max(1500).optional(),
});

const createMechanicSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  email: z.string().trim().email().optional(),
  employeeCode: z.string().trim().max(40).optional(),
  specializations: z.array(z.enum(SERVICE_CATEGORIES)).optional(),
  vehicleCategories: z.array(z.enum(VEHICLE_CATEGORIES)).min(1),
  experienceYears: z.number().min(0).max(60).optional(),
  certifications: z.array(z.string().trim()).optional(),
  availabilityStatus: z.enum(['available', 'busy', 'on_leave', 'inactive']).optional(),
});

const updateMechanicSchema = createMechanicSchema.partial();

const assignMechanicSchema = z.object({
  mechanicId: objectIdSchema,
  roleInJob: z.enum(['lead', 'assistant', 'inspector', 'quality_checker']).optional(),
  estimatedMinutes: z.number().int().min(10).optional(),
  notes: z.string().trim().max(1000).optional(),
});

const updateResaleInspectionSchema = z.object({
  assignedInspectorId: objectIdSchema.optional(),
  inspectionScheduledAt: z.string().datetime().optional(),
  inspectionReport: z
    .object({
      overallScore: z.number().min(0).max(100).optional(),
      engineCondition: z.string().trim().max(300).optional(),
      exteriorCondition: z.string().trim().max(300).optional(),
      interiorCondition: z.string().trim().max(300).optional(),
      tyresCondition: z.string().trim().max(300).optional(),
      electronicsCondition: z.string().trim().max(300).optional(),
      estimatedRepairCost: z.number().min(0).optional(),
      inspectorNotes: z.string().trim().max(2000).optional(),
      documentUrls: z.array(z.string().url()).optional(),
    })
    .optional(),
  offeredPrice: z.number().min(0).optional(),
  status: z.enum(RESALE_STATUS).optional(),
  note: z.string().trim().max(500).optional(),
});

const updateAssignmentStatusSchema = z.object({
  status: z.enum(['accepted', 'in_progress', 'paused', 'completed', 'reassigned']),
  actualMinutes: z.number().int().min(0).optional(),
  notes: z.string().trim().max(1000).optional(),
});

const updateRoadsideStatusSchema = z.object({
  status: z.enum(['assigned', 'dispatched', 'on_site', 'towing', 'resolved', 'cancelled']),
  assignedMechanicId: objectIdSchema.optional(),
  estimatedArrivalMinutes: z.number().int().min(0).max(300).optional(),
  estimatedCost: z.number().min(0).optional(),
  finalCost: z.number().min(0).optional(),
  note: z.string().trim().max(500).optional(),
});

const respondFeedbackSchema = z.object({
  workshopResponse: z.string().trim().min(2).max(1500),
});

module.exports = {
  updateWorkshopProfileSchema,
  upsertCapacitySchema,
  createSlotsSchema,
  createServiceSchema,
  updateServiceSchema,
  createPackageSchema,
  updatePackageSchema,
  updateBookingStatusSchema,
  createMechanicSchema,
  updateMechanicSchema,
  assignMechanicSchema,
  updateResaleInspectionSchema,
  updateAssignmentStatusSchema,
  updateRoadsideStatusSchema,
  respondFeedbackSchema,
};
