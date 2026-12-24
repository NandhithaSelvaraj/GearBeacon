/**
 * Shared enums mirrored 1:1 from GearBeacon Backend (backend/src/config/constants.js).
 * Always use these values in dropdowns, filters, and API payloads.
 */

export const ROLES = {
  CUSTOMER: 'customer',
  WORKSHOP: 'workshop',
  ADMIN: 'admin',
};

export const VEHICLE_CATEGORIES = [
  { value: 'two_wheeler', label: 'Two-Wheeler' },
  { value: 'car', label: 'Car' },
  { value: 'commercial', label: 'Commercial Vehicle' },
  { value: 'ev', label: 'Electric Vehicle (EV)' },
  { value: 'other', label: 'Other' },
];

export const FUEL_TYPES = [
  { value: 'petrol', label: 'Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'electric', label: 'Electric' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'cng', label: 'CNG' },
  { value: 'lpg', label: 'LPG' },
];

export const TRANSMISSION_TYPES = [
  { value: 'manual', label: 'Manual' },
  { value: 'automatic', label: 'Automatic' },
  { value: 'amt', label: 'AMT' },
  { value: 'cvt', label: 'CVT' },
  { value: 'dct', label: 'DCT' },
  { value: 'single_speed', label: 'Single Speed' },
  { value: 'other', label: 'Other' },
];

export const SERVICE_PREFERENCES = [
  { value: 'walk_in', label: 'Walk-in' },
  { value: 'pickup_drop', label: 'Pickup & Drop' },
  { value: 'doorstep', label: 'Doorstep Service' },
];

export const SERVICE_CATEGORIES = [
  { value: 'periodic_maintenance', label: 'Periodic Maintenance' },
  { value: 'engine_repair', label: 'Engine Repair' },
  { value: 'brake_suspension', label: 'Brake & Suspension' },
  { value: 'electrical_battery', label: 'Electrical & Battery' },
  { value: 'ac_heating', label: 'AC & Heating' },
  { value: 'body_paint', label: 'Body & Paint' },
  { value: 'tyre_wheel', label: 'Tyre & Wheel' },
  { value: 'diagnostics', label: 'Diagnostics' },
  { value: 'detailing_wash', label: 'Detailing & Wash' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'ev_service', label: 'EV Service' },
  { value: 'emergency_repair', label: 'Emergency Repair' },
];

export const WORKSHOP_APPROVAL_STATUS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'suspended', label: 'Suspended' },
];

export const BOOKING_STATUS = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'checked_in', label: 'Checked In' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'awaiting_parts', label: 'Awaiting Parts' },
  { value: 'quality_check', label: 'Quality Check' },
  { value: 'ready_for_pickup', label: 'Ready for Pickup' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'rejected', label: 'Rejected' },
];

export const BOOKING_TRANSITIONS = {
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
};

export const ROADSIDE_ISSUES = [
  { value: 'flat_tyre', label: 'Flat Tyre' },
  { value: 'battery_jumpstart', label: 'Battery Jumpstart' },
  { value: 'fuel_delivery', label: 'Fuel Delivery' },
  { value: 'engine_breakdown', label: 'Engine Breakdown' },
  { value: 'accident_towing', label: 'Accident Towing' },
  { value: 'lockout', label: 'Vehicle Lockout' },
  { value: 'overheating', label: 'Overheating' },
  { value: 'ev_charge_depleted', label: 'EV Charge Depleted' },
  { value: 'other', label: 'Other' },
];

export const ROADSIDE_STATUS = [
  'requested',
  'assigned',
  'dispatched',
  'on_site',
  'towing',
  'resolved',
  'cancelled',
];

export const CLAIM_STATUS = [
  'submitted',
  'under_review',
  'inspection_required',
  'approved',
  'partially_approved',
  'rejected',
  'settled',
  'cancelled',
];

export const RESALE_STATUS = [
  'requested',
  'assigned_to_workshop',
  'inspection_scheduled',
  'inspecting',
  'evaluated',
  'offer_shared',
  'accepted',
  'rejected',
  'cancelled',
];

export const INSURANCE_TYPES = [
  { value: 'third_party', label: 'Third Party' },
  { value: 'comprehensive', label: 'Comprehensive' },
  { value: 'zero_depreciation', label: 'Zero Depreciation' },
  { value: 'own_damage', label: 'Own Damage' },
  { value: 'commercial', label: 'Commercial' },
];

export const WARRANTY_TYPES = [
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'extended', label: 'Extended' },
  { value: 'part', label: 'Part' },
  { value: 'service', label: 'Service' },
  { value: 'battery', label: 'Battery' },
];

export const INCIDENT_TYPES = [
  { value: 'collision', label: 'Collision' },
  { value: 'theft', label: 'Theft' },
  { value: 'natural_disaster', label: 'Natural Disaster' },
  { value: 'fire', label: 'Fire' },
  { value: 'vandalism', label: 'Vandalism' },
  { value: 'third_party', label: 'Third Party' },
  { value: 'other', label: 'Other' },
];

export const PAYMENT_METHODS = [
  { value: 'card', label: 'Card' },
  { value: 'upi', label: 'UPI' },
  { value: 'net_banking', label: 'Net Banking' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'cash', label: 'Cash' },
  { value: 'insurance', label: 'Insurance' },
];

export const FEEDBACK_STATUS = ['open', 'in_review', 'resolved', 'dismissed'];

export const MECHANIC_ROLES = [
  { value: 'lead', label: 'Lead Mechanic' },
  { value: 'assistant', label: 'Assistant' },
  { value: 'inspector', label: 'Inspector' },
  { value: 'quality_checker', label: 'Quality Checker' },
];

export const DEFAULT_MATCH_WEIGHTS = {
  distance: 0.3,
  price: 0.2,
  rating: 0.2,
  availability: 0.2,
  compatibility: 0.1,
};

export function labelFor(list, value) {
  if (!value) return '—';
  const match = list.find((item) => (typeof item === 'string' ? item === value : item.value === value));
  if (match && typeof match === 'object') return match.label;
  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function statusVariant(status) {
  const s = String(status || '').toLowerCase();
  if (['approved', 'completed', 'resolved', 'settled', 'paid', 'accepted', 'available', 'active', 'ok'].includes(s)) {
    return 'success';
  }
  if (['pending', 'requested', 'submitted', 'under_review', 'in_review', 'awaiting_parts', 'inspection_required', 'inspection_scheduled', 'open', 'busy', 'partial', 'partially_approved', 'offer_shared'].includes(s)) {
    return 'warning';
  }
  if (['rejected', 'cancelled', 'suspended', 'failed', 'dismissed', 'expired', 'critical', 'inactive', 'on_leave'].includes(s)) {
    return 'danger';
  }
  if (['confirmed', 'checked_in', 'in_progress', 'dispatched', 'assigned', 'assigned_to_workshop', 'on_site', 'towing', 'inspecting', 'evaluated', 'quality_check', 'matched', 'booked', 'authorized'].includes(s)) {
    return 'info';
  }
  if (['ready_for_pickup', 'featured', 'super_admin', 'ai_ml_reranked'].includes(s)) {
    return 'gold';
  }
  return 'neutral';
}
