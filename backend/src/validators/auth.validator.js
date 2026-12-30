'use strict';

const { z } = require('zod');
const { VEHICLE_CATEGORIES, SERVICE_PREFERENCES, OTP_PURPOSES } = require('../config/constants');

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128)
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const roleSchema = z.enum(['customer', 'workshop', 'admin']);

const geoPointSchema = z.object({
  type: z.literal('Point').default('Point'),
  coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
});

const addressSchema = z.object({
  label: z.string().trim().max(40).optional(),
  line1: z.string().trim().min(2).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().max(60).optional(),
  location: geoPointSchema.optional(),
});

const registerCustomerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(7).max(20),
  password: strongPassword,
  preferredServiceMode: z.enum(SERVICE_PREFERENCES).optional(),
  address: addressSchema.optional(),
});

const registerWorkshopSchema = z.object({
  businessName: z.string().trim().min(2).max(160),
  ownerName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(7).max(20),
  password: strongPassword,
  registrationNumber: z.string().trim().max(80).optional(),
  gstNumber: z.string().trim().max(40).optional(),
  description: z.string().trim().max(1500).optional(),
  address: addressSchema.omit({ label: true, location: true }),
  location: geoPointSchema.optional(),
  supportedVehicleCategories: z.array(z.enum(VEHICLE_CATEGORIES)).min(1),
  supportedBrands: z.array(z.string().trim().max(60)).optional(),
  serviceModes: z.array(z.enum(SERVICE_PREFERENCES)).min(1).optional(),
  supportsRoadsideAssistance: z.boolean().optional(),
  supportsResaleInspection: z.boolean().optional(),
  serviceRadiusKm: z.number().min(1).max(200).optional(),
  pickupCharge: z.number().min(0).optional(),
  doorstepCharge: z.number().min(0).optional(),
  defaultCapacityByCategory: z
    .object({
      two_wheeler: z.number().int().min(0).optional(),
      car: z.number().int().min(0).optional(),
      commercial: z.number().int().min(0).optional(),
      ev: z.number().int().min(0).optional(),
      other: z.number().int().min(0).optional(),
    })
    .optional(),
});

const loginSchema = z.object({
  role: roleSchema,
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(128),
});

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10),
});

const requestOtpSchema = z.object({
  role: roleSchema,
  email: z.string().trim().email().toLowerCase(),
  purpose: z.enum(OTP_PURPOSES),
});

const verifyOtpSchema = z.object({
  role: roleSchema,
  email: z.string().trim().email().toLowerCase(),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

const resetPasswordSchema = z.object({
  role: roleSchema,
  email: z.string().trim().email().toLowerCase(),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  newPassword: strongPassword,
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: strongPassword,
});

module.exports = {
  registerCustomerSchema,
  registerWorkshopSchema,
  loginSchema,
  refreshTokenSchema,
  requestOtpSchema,
  verifyOtpSchema,
  resetPasswordSchema,
  changePasswordSchema,
  geoPointSchema,
  addressSchema,
};
