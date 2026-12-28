'use strict';

const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  WORKSHOP: 'workshop',
  ADMIN: 'admin',
});

const ADMIN_TIERS = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  OPERATIONS_ADMIN: 'operations_admin',
  SUPPORT_ADMIN: 'support_admin',
});

const VEHICLE_CATEGORIES = Object.freeze([
  'two_wheeler',
  'car',
  'commercial',
  'ev',
  'other',
]);

const FUEL_TYPES = Object.freeze([
  'petrol',
  'diesel',
  'electric',
  'hybrid',
  'cng',
  'lpg',
]);

const SERVICE_CATEGORIES = Object.freeze([
  'periodic_maintenance',
  'engine_repair',
  'brake_suspension',
  'electrical_battery',
  'ac_heating',
  'body_paint',
  'tyre_wheel',
  'diagnostics',
  'detailing_wash',
  'inspection',
  'ev_service',
  'emergency_repair',
]);

const WORKSHOP_APPROVAL_STATUS = Object.freeze([
  'pending',
  'approved',
  'rejected',
  'suspended',
]);

const BOOKING_STATUS = Object.freeze([
  'pending',
  'confirmed',
  'checked_in',
  'in_progress',
  'awaiting_parts',
  'quality_check',
  'ready_for_pickup',
  'completed',
  'cancelled',
  'rejected',
]);

const ACTIVE_BOOKING_STATUSES = Object.freeze([
  'pending',
  'confirmed',
  'checked_in',
  'in_progress',
  'awaiting_parts',
  'quality_check',
  'ready_for_pickup',
]);

const SERVICE_PREFERENCES = Object.freeze([
  'walk_in',
  'pickup_drop',
  'doorstep',
]);

const REQUEST_STATUS = Object.freeze([
  'open',
  'matched',
  'booked',
  'expired',
  'cancelled',
]);

const ROADSIDE_STATUS = Object.freeze([
  'requested',
  'assigned',
  'dispatched',
  'on_site',
  'towing',
  'resolved',
  'cancelled',
]);

const CLAIM_STATUS = Object.freeze([
  'submitted',
  'under_review',
  'inspection_required',
  'approved',
  'partially_approved',
  'rejected',
  'settled',
  'cancelled',
]);

const RESALE_STATUS = Object.freeze([
  'requested',
  'assigned_to_workshop',
  'inspection_scheduled',
  'inspecting',
  'evaluated',
  'offer_shared',
  'accepted',
  'rejected',
  'cancelled',
]);

const FEEDBACK_TYPES = Object.freeze(['feedback', 'complaint']);

const FEEDBACK_STATUS = Object.freeze([
  'open',
  'in_review',
  'resolved',
  'dismissed',
]);

const PAYMENT_STATUS = Object.freeze([
  'pending',
  'authorized',
  'paid',
  'failed',
  'refunded',
  'partially_refunded',
]);

const OTP_PURPOSES = Object.freeze([
  'email_verification',
  'password_reset',
  'login_otp',
]);

const BOOKING_TRANSITIONS = Object.freeze({
  pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['checked_in', 'in_progress', 'cancelled', 'rejected'],
  checked_in: ['in_progress', 'awaiting_parts', 'cancelled'],
  in_progress: ['awaiting_parts', 'quality_check', 'ready_for_pickup', 'completed', 'cancelled'],
  awaiting_parts: ['in_progress', 'quality_check', 'cancelled'],
  quality_check: ['in_progress', 'ready_for_pickup', 'completed'],
  ready_for_pickup: ['completed'],
  completed: [],
  cancelled: [],
  rejected: [],
});

module.exports = {
  ROLES,
  ADMIN_TIERS,
  VEHICLE_CATEGORIES,
  FUEL_TYPES,
  SERVICE_CATEGORIES,
  WORKSHOP_APPROVAL_STATUS,
  BOOKING_STATUS,
  ACTIVE_BOOKING_STATUSES,
  SERVICE_PREFERENCES,
  REQUEST_STATUS,
  ROADSIDE_STATUS,
  CLAIM_STATUS,
  RESALE_STATUS,
  FEEDBACK_TYPES,
  FEEDBACK_STATUS,
  PAYMENT_STATUS,
  OTP_PURPOSES,
  BOOKING_TRANSITIONS,
};
