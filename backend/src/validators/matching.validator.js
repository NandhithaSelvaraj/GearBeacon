'use strict';

const { z } = require('zod');
const { VEHICLE_CATEGORIES, SERVICE_CATEGORIES, SERVICE_PREFERENCES } = require('../config/constants');

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

const weightsSchema = z
  .object({
    distance: z.number().min(0).max(10).optional(),
    price: z.number().min(0).max(10).optional(),
    rating: z.number().min(0).max(10).optional(),
    availability: z.number().min(0).max(10).optional(),
    compatibility: z.number().min(0).max(10).optional(),
  })
  .optional();

const createMatchRequestSchema = z.object({
  vehicleId: objectIdSchema,
  requestedServiceIds: z.array(objectIdSchema).optional(),
  requestedServiceCategories: z.array(z.enum(SERVICE_CATEGORIES)).optional(),
  issueDescription: z.string().trim().max(2000).optional(),
  preferredDate: isoDateSchema,
  preferredTimeWindow: z
    .object({
      startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
      endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    })
    .optional(),
  servicePreference: z.enum(SERVICE_PREFERENCES).default('walk_in'),
  coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
  maxDistanceKm: z.number().min(1).max(200).optional(),
  maxBudget: z.number().min(0).optional(),
  weights: weightsSchema,
  useAiRerank: z.boolean().optional(),
});

const discoverWorkshopsSchema = z.object({
  vehicleCategory: z.enum(VEHICLE_CATEGORIES),
  vehicleMake: z.string().trim().max(80).optional(),
  requestedServiceIds: z.array(objectIdSchema).optional(),
  requestedServiceCategories: z.array(z.enum(SERVICE_CATEGORIES)).optional(),
  preferredDate: isoDateSchema,
  servicePreference: z.enum(SERVICE_PREFERENCES).default('walk_in'),
  coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
  maxDistanceKm: z.number().min(1).max(200).optional(),
  maxBudget: z.number().min(0).optional(),
  weights: weightsSchema,
  excludeWorkshopIds: z.array(objectIdSchema).optional(),
  limit: z.number().int().min(1).max(50).optional(),
  useAiRerank: z.boolean().optional(),
});

const compareWorkshopsSchema = z.object({
  workshopIds: z.array(objectIdSchema).min(2).max(5),
  vehicleCategory: z.enum(VEHICLE_CATEGORIES).optional(),
  serviceCategories: z.array(z.enum(SERVICE_CATEGORIES)).optional(),
  date: isoDateSchema.optional(),
});

const createBookingSchema = z
  .object({
    workshopId: objectIdSchema,
    vehicleId: objectIdSchema,
    slotId: objectIdSchema,
    customerRequestId: objectIdSchema.optional(),
    serviceIds: z.array(objectIdSchema).optional(),
    servicePackageId: objectIdSchema.optional(),
    servicePreference: z.enum(SERVICE_PREFERENCES).default('walk_in'),
    pickupAddress: z
      .object({
        line1: z.string().trim().min(2).max(200),
        line2: z.string().trim().max(200).optional(),
        city: z.string().trim().min(2).max(100),
        state: z.string().trim().min(2).max(100),
        postalCode: z.string().trim().min(3).max(20),
        coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
      })
      .optional(),
    customerNotes: z.string().trim().max(1000).optional(),
  })
  .refine((data) => (data.serviceIds && data.serviceIds.length > 0) || Boolean(data.servicePackageId), {
    message: 'Either serviceIds or servicePackageId must be provided',
  });

module.exports = {
  createMatchRequestSchema,
  discoverWorkshopsSchema,
  compareWorkshopsSchema,
  createBookingSchema,
  isoDateSchema,
};
