'use strict';

const { z } = require('zod');
const { VEHICLE_CATEGORIES, FUEL_TYPES, SERVICE_PREFERENCES, FEEDBACK_TYPES } = require('../config/constants');
const { addressSchema, geoPointSchema } = require('./auth.validator');

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

const idParamSchema = z.object({
  id: objectIdSchema,
});

const updateCustomerProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  avatarUrl: z.string().url().optional(),
  preferredServiceMode: z.enum(SERVICE_PREFERENCES).optional(),
  addresses: z.array(addressSchema.extend({ isDefault: z.boolean().optional() })).optional(),
  notificationPreferences: z
    .object({
      email: z.boolean().optional(),
      sms: z.boolean().optional(),
      push: z.boolean().optional(),
    })
    .optional(),
});

const createVehicleSchema = z.object({
  category: z.enum(VEHICLE_CATEGORIES),
  make: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(80),
  variant: z.string().trim().max(80).optional(),
  year: z.number().int().min(1950).max(2100),
  registrationNumber: z.string().trim().min(4).max(30),
  vin: z.string().trim().max(30).optional(),
  engineNumber: z.string().trim().max(40).optional(),
  fuelType: z.enum(FUEL_TYPES),
  transmission: z.enum(['manual', 'automatic', 'amt', 'cvt', 'dct', 'single_speed', 'other']).optional(),
  color: z.string().trim().max(40).optional(),
  odometerKm: z.number().min(0).optional(),
  purchaseDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  imageUrl: z.string().url().optional(),
});

const updateVehicleSchema = createVehicleSchema.partial();

const roadsideRequestSchema = z.object({
  vehicleId: objectIdSchema,
  issueType: z.enum([
    'flat_tyre',
    'battery_jumpstart',
    'fuel_delivery',
    'engine_breakdown',
    'accident_towing',
    'lockout',
    'overheating',
    'ev_charge_depleted',
    'other',
  ]),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  description: z.string().trim().max(1500).optional(),
  location: geoPointSchema,
  addressText: z.string().trim().max(500).optional(),
  contactPhone: z.string().trim().min(7).max(20),
});

const createInsuranceSchema = z.object({
  vehicleId: objectIdSchema,
  providerName: z.string().trim().min(2).max(160),
  policyNumber: z.string().trim().min(3).max(80),
  policyType: z.enum(['third_party', 'comprehensive', 'zero_depreciation', 'own_damage', 'commercial']),
  startDate: z.string().min(8),
  expiryDate: z.string().min(8),
  premiumAmount: z.number().min(0),
  insuredDeclaredValue: z.number().min(0).optional(),
  coverageDetails: z.array(z.string().trim()).optional(),
  addOns: z.array(z.string().trim()).optional(),
  documentUrl: z.string().url().optional(),
});

const updateInsuranceSchema = createInsuranceSchema.omit({ vehicleId: true }).partial();

const createWarrantySchema = z.object({
  vehicleId: objectIdSchema,
  warrantyType: z.enum(['manufacturer', 'extended', 'part', 'service', 'battery']),
  providerName: z.string().trim().min(2).max(160),
  warrantyNumber: z.string().trim().max(80).optional(),
  coveredItem: z.string().trim().max(200).optional(),
  startDate: z.string().min(8),
  expiryDate: z.string().min(8),
  maxOdometerKm: z.number().min(0).optional(),
  terms: z.string().trim().max(2000).optional(),
  documentUrl: z.string().url().optional(),
  relatedBookingId: objectIdSchema.optional(),
});

const updateWarrantySchema = createWarrantySchema.omit({ vehicleId: true }).partial();

const createClaimSchema = z.object({
  vehicleId: objectIdSchema,
  insuranceId: objectIdSchema,
  workshopId: objectIdSchema.optional(),
  bookingId: objectIdSchema.optional(),
  incidentDate: z.string().min(8),
  incidentLocation: z.string().trim().max(300).optional(),
  incidentType: z.enum(['collision', 'theft', 'natural_disaster', 'fire', 'vandalism', 'third_party', 'other']),
  description: z.string().trim().min(10).max(2000),
  estimatedDamageAmount: z.number().min(0),
  evidenceUrls: z.array(z.string().url()).optional(),
  policeReportNumber: z.string().trim().max(80).optional(),
});

const createResaleSchema = z.object({
  vehicleId: objectIdSchema,
  workshopId: objectIdSchema.optional(),
  currentOdometerKm: z.number().min(0),
  ownersCount: z.number().int().min(1).max(20).optional(),
  conditionSelfReport: z.enum(['excellent', 'good', 'fair', 'needs_repair']).optional(),
  accidentHistory: z.boolean().optional(),
  expectedPrice: z.number().min(0).optional(),
  imageUrls: z.array(z.string().url()).optional(),
  notes: z.string().trim().max(1500).optional(),
});

const feedbackSchema = z.object({
  type: z.enum(FEEDBACK_TYPES).default('feedback'),
  workshopId: objectIdSchema.optional(),
  bookingId: objectIdSchema.optional(),
  rating: z.number().int().min(1).max(5).optional(),
  subject: z.string().trim().max(180).optional(),
  category: z.enum(['service_quality', 'pricing', 'delay', 'staff_behavior', 'app_issue', 'billing', 'general']).optional(),
  comment: z.string().trim().min(3).max(2000),
  attachments: z.array(z.string().url()).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
});

const paymentRecordSchema = z.object({
  bookingId: objectIdSchema,
  amount: z.number().positive(),
  taxAmount: z.number().min(0).optional(),
  method: z.enum(['card', 'upi', 'net_banking', 'wallet', 'cash', 'insurance']),
  gatewayProvider: z.string().trim().max(60).optional(),
  gatewayTransactionId: z.string().trim().max(120).optional(),
  status: z.enum(['pending', 'authorized', 'paid', 'failed']).optional(),
});

const chatbotQuerySchema = z.object({
  sessionId: z.string().trim().min(1).max(120).optional(),
  message: z.string().trim().min(1).max(2000),
  context: z.record(z.unknown()).optional(),
});

const cancelBookingSchema = z.object({
  cancellationReason: z.string().trim().min(3).max(500),
});

const respondResaleOfferSchema = z.object({
  decision: z.enum(['accept', 'reject']),
  note: z.string().trim().max(500).optional(),
});

const resaleEstimateSchema = z
  .object({
    allowBenchmarkPreview: z.boolean().optional(),
  })
  .optional()
  .default({});

const maintenancePredictionSchema = z
  .object({
    kmSinceLastService: z.number().min(0).max(500000).optional(),
    daysSinceLastService: z.number().int().min(0).max(3650).optional(),
    pastIssueCount: z.number().int().min(0).max(200).optional(),
    overdueServiceCount: z.number().int().min(0).max(100).optional(),
    batteryAgeMonths: z.number().int().min(0).max(240).optional(),
    brakeWearPct: z.number().min(0).max(100).optional(),
    tireAgeMonths: z.number().int().min(0).max(240).optional(),
    avgMonthlyKm: z.number().min(0).max(50000).optional(),
  })
  .optional()
  .default({});

module.exports = {
  objectIdSchema,
  idParamSchema,
  updateCustomerProfileSchema,
  createVehicleSchema,
  updateVehicleSchema,
  roadsideRequestSchema,
  createInsuranceSchema,
  updateInsuranceSchema,
  createWarrantySchema,
  updateWarrantySchema,
  createClaimSchema,
  createResaleSchema,
  feedbackSchema,
  paymentRecordSchema,
  chatbotQuerySchema,
  cancelBookingSchema,
  respondResaleOfferSchema,
  resaleEstimateSchema,
  maintenancePredictionSchema,
};
