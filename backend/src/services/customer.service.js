'use strict';

const {
  Customer,
  Vehicle,
  Booking,
  CustomerRequest,
  RoadsideAssistance,
  ServiceHistory,
  Insurance,
  Warranty,
  InsuranceClaim,
  ResaleRequest,
  Feedback,
  PaymentRecord,
  Workshop,
} = require('../models');
const { ROLES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const {
  generateRoadsideId,
  generateClaimId,
  generateResaleId,
  generateTicketId,
  generatePaymentId,
} = require('../utils/idGenerator');
const { createNotification } = require('./notification.service');
const { config } = require('../config/env');
const { querySupportChatbot, estimateResaleValue, predictMaintenanceNeed } = require('./aiMl.service');

// --- Profile ---
async function getProfile(customerId) {
  const customer = await Customer.findById(customerId);
  if (!customer) throw ApiError.notFound('Customer profile not found');
  return customer;
}

async function updateProfile(customerId, updates) {
  const allowed = {};
  ['fullName', 'phone', 'avatarUrl', 'addresses', 'preferredServiceMode', 'notificationPreferences'].forEach(
    (key) => {
      if (updates[key] !== undefined) allowed[key] = updates[key];
    }
  );
  const customer = await Customer.findByIdAndUpdate(customerId, { $set: allowed }, { new: true, runValidators: true });
  if (!customer) throw ApiError.notFound('Customer profile not found');
  return customer;
}

// --- Vehicles ---
async function listVehicles(customerId) {
  return Vehicle.find({ customer: customerId, isActive: true }).sort({ createdAt: -1 });
}

async function createVehicle(customerId, payload) {
  return Vehicle.create({ ...payload, customer: customerId });
}

async function getVehicleById(customerId, vehicleId) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, customer: customerId, isActive: true });
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  return vehicle;
}

async function updateVehicle(customerId, vehicleId, updates) {
  const vehicle = await Vehicle.findOneAndUpdate(
    { _id: vehicleId, customer: customerId, isActive: true },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  return vehicle;
}

async function deleteVehicle(customerId, vehicleId) {
  const vehicle = await Vehicle.findOneAndUpdate(
    { _id: vehicleId, customer: customerId, isActive: true },
    { $set: { isActive: false } },
    { new: true }
  );
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  return { deleted: true, id: vehicle._id };
}

// --- Customer Requests & Bookings ---
async function listCustomerRequests(customerId, { skip, limit, status }) {
  const filter = { customer: customerId };
  if (status) filter.status = status;
  const [items, total] = await Promise.all([
    CustomerRequest.find(filter)
      .populate('vehicle', 'category make model registrationNumber')
      .populate('matchedWorkshops.workshop', 'businessName address ratingAverage serviceModes')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    CustomerRequest.countDocuments(filter),
  ]);
  return { items, total };
}

async function getCustomerRequestById(customerId, requestId) {
  const request = await CustomerRequest.findOne({ _id: requestId, customer: customerId })
    .populate('vehicle', 'category make model variant year registrationNumber')
    .populate('requestedServices', 'name category basePrice estimatedDurationMinutes')
    .populate('matchedWorkshops.workshop', 'businessName address ratingAverage serviceModes pickupCharge doorstepCharge')
    .populate('booking', 'bookingId status scheduledDate scheduledStartTime scheduledEndTime');
  if (!request) throw ApiError.notFound('Service request not found', 'REQUEST_NOT_FOUND');
  return request;
}

async function cancelCustomerRequest(customerId, requestId) {
  const request = await CustomerRequest.findOne({ _id: requestId, customer: customerId });
  if (!request) throw ApiError.notFound('Service request not found', 'REQUEST_NOT_FOUND');
  if (!['open', 'matched'].includes(request.status)) {
    throw ApiError.badRequest(
      `Cannot cancel a request with status '${request.status}'`,
      null,
      'INVALID_STATUS_TRANSITION'
    );
  }
  request.status = 'cancelled';
  await request.save();
  return request;
}

async function listBookings(customerId, { skip, limit, status }) {
  const filter = { customer: customerId };
  if (status) filter.status = status;
  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate('workshop', 'businessName phone address ratingAverage')
      .populate('vehicle', 'category make model registrationNumber year')
      .populate('assignedMechanic', 'fullName phone experienceYears')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Booking.countDocuments(filter),
  ]);
  return { items, total };
}

async function getBookingById(customerId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, customer: customerId })
    .populate('workshop', 'businessName phone email address location ratingAverage serviceModes')
    .populate('vehicle', 'category make model variant year registrationNumber fuelType odometerKm')
    .populate('servicePackage', 'name packagePrice originalPrice discountPercent')
    .populate('assignedMechanic', 'fullName phone experienceYears');
  if (!booking) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  return booking;
}

async function getBookingTracking(customerId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, customer: customerId })
    .populate('workshop', 'businessName phone address location')
    .populate('vehicle', 'category make model registrationNumber')
    .populate('assignedMechanic', 'fullName phone');
  if (!booking) throw ApiError.notFound('Booking not found');
  return {
    bookingId: booking.bookingId,
    status: booking.status,
    progressPercent: booking.progressPercent,
    currentStageNote: booking.currentStageNote,
    scheduledDate: booking.scheduledDate,
    scheduledStartTime: booking.scheduledStartTime,
    scheduledEndTime: booking.scheduledEndTime,
    tracking: booking.tracking,
    timeline: booking.timeline,
    workshop: booking.workshop,
    vehicle: booking.vehicle,
    assignedMechanic: booking.assignedMechanic,
  };
}

// --- Roadside Assistance ---
async function createRoadsideRequest(customerId, payload) {
  const vehicle = await Vehicle.findOne({ _id: payload.vehicleId, customer: customerId, isActive: true });
  if (!vehicle) throw ApiError.notFound('Vehicle not found');

  // Auto-discover nearest approved roadside-enabled workshop within 30 km
  const nearestWorkshop = await Workshop.findOne({
    approvalStatus: 'approved',
    isActive: true,
    supportsRoadsideAssistance: true,
    supportedVehicleCategories: vehicle.category,
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: payload.location.coordinates },
        $maxDistance: 30000,
      },
    },
  });

  const rsa = await RoadsideAssistance.create({
    requestId: generateRoadsideId(),
    customer: customerId,
    vehicle: vehicle._id,
    assignedWorkshop: nearestWorkshop ? nearestWorkshop._id : undefined,
    issueType: payload.issueType,
    severity: payload.severity || 'medium',
    description: payload.description,
    location: payload.location,
    addressText: payload.addressText,
    contactPhone: payload.contactPhone,
    status: nearestWorkshop ? 'assigned' : 'requested',
    timeline: [
      {
        status: nearestWorkshop ? 'assigned' : 'requested',
        note: nearestWorkshop
          ? `Assigned to nearest roadside partner: ${nearestWorkshop.businessName}`
          : 'Roadside assistance request logged; awaiting dispatch',
      },
    ],
  });

  if (nearestWorkshop) {
    await createNotification({
      recipientRole: ROLES.WORKSHOP,
      recipientId: nearestWorkshop._id,
      title: `Roadside Assistance Request (${rsa.requestId})`,
      message: `Urgent ${payload.issueType.replace(/_/g, ' ')} request nearby for ${vehicle.make} ${vehicle.model}.`,
      type: 'roadside_update',
      priority: 'urgent',
      relatedEntity: { entityType: 'RoadsideAssistance', entityId: rsa._id },
    });
  }

  return rsa;
}

async function listRoadsideRequests(customerId, { skip, limit }) {
  const filter = { customer: customerId };
  const [items, total] = await Promise.all([
    RoadsideAssistance.find(filter)
      .populate('vehicle', 'category make model registrationNumber')
      .populate('assignedWorkshop', 'businessName phone address location')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    RoadsideAssistance.countDocuments(filter),
  ]);
  return { items, total };
}

async function getRoadsideRequestById(customerId, roadsideId) {
  const rsa = await RoadsideAssistance.findOne({ _id: roadsideId, customer: customerId })
    .populate('vehicle', 'category make model registrationNumber')
    .populate('assignedWorkshop', 'businessName phone address location')
    .populate('assignedMechanic', 'fullName phone');
  if (!rsa) throw ApiError.notFound('Roadside assistance request not found', 'ROADSIDE_NOT_FOUND');
  return rsa;
}

async function cancelRoadsideRequest(customerId, roadsideId) {
  const rsa = await RoadsideAssistance.findOne({ _id: roadsideId, customer: customerId });
  if (!rsa) throw ApiError.notFound('Roadside assistance request not found', 'ROADSIDE_NOT_FOUND');
  if (['resolved', 'cancelled', 'towing'].includes(rsa.status)) {
    throw ApiError.badRequest(
      `Cannot cancel roadside request in '${rsa.status}' status`,
      null,
      'INVALID_STATUS_TRANSITION'
    );
  }
  rsa.status = 'cancelled';
  rsa.timeline.push({ status: 'cancelled', note: 'Cancelled by customer', timestamp: new Date() });
  await rsa.save();

  if (rsa.assignedWorkshop) {
    await createNotification({
      recipientRole: ROLES.WORKSHOP,
      recipientId: rsa.assignedWorkshop,
      title: `Roadside Request Cancelled (${rsa.requestId})`,
      message: 'The customer has cancelled this roadside assistance request.',
      type: 'roadside_update',
      relatedEntity: { entityType: 'RoadsideAssistance', entityId: rsa._id },
    });
  }
  return rsa;
}

// --- Service History ---
async function listServiceHistory(customerId, { vehicleId, skip, limit }) {
  const filter = { customer: customerId };
  if (vehicleId) filter.vehicle = vehicleId;
  const [items, total] = await Promise.all([
    ServiceHistory.find(filter)
      .populate('vehicle', 'category make model registrationNumber year')
      .populate('workshop', 'businessName address phone')
      .sort({ serviceDate: -1 })
      .skip(skip)
      .limit(limit),
    ServiceHistory.countDocuments(filter),
  ]);
  return { items, total };
}

// --- Insurance & Warranty ---
async function listInsurances(customerId, vehicleId) {
  const filter = { customer: customerId };
  if (vehicleId) filter.vehicle = vehicleId;
  return Insurance.find(filter).populate('vehicle', 'make model registrationNumber').sort({ expiryDate: 1 });
}

async function createInsurance(customerId, payload) {
  const vehicle = await Vehicle.findOne({ _id: payload.vehicleId, customer: customerId, isActive: true });
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  return Insurance.create({
    customer: customerId,
    vehicle: vehicle._id,
    providerName: payload.providerName,
    policyNumber: payload.policyNumber,
    policyType: payload.policyType,
    startDate: payload.startDate,
    expiryDate: payload.expiryDate,
    premiumAmount: payload.premiumAmount,
    insuredDeclaredValue: payload.insuredDeclaredValue,
    coverageDetails: payload.coverageDetails || [],
    addOns: payload.addOns || [],
    documentUrl: payload.documentUrl,
    status: new Date(payload.expiryDate) < new Date() ? 'expired' : 'active',
  });
}

async function updateInsurance(customerId, insuranceId, updates) {
  const doc = await Insurance.findOneAndUpdate(
    { _id: insuranceId, customer: customerId },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!doc) throw ApiError.notFound('Insurance policy not found');
  return doc;
}

async function deleteInsurance(customerId, insuranceId) {
  const deleted = await Insurance.findOneAndDelete({ _id: insuranceId, customer: customerId });
  if (!deleted) throw ApiError.notFound('Insurance policy not found');
  return { deleted: true, id: deleted._id };
}

async function listWarranties(customerId, vehicleId) {
  const filter = { customer: customerId };
  if (vehicleId) filter.vehicle = vehicleId;
  return Warranty.find(filter).populate('vehicle', 'make model registrationNumber').sort({ expiryDate: 1 });
}

async function createWarranty(customerId, payload) {
  const vehicle = await Vehicle.findOne({ _id: payload.vehicleId, customer: customerId, isActive: true });
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  return Warranty.create({
    customer: customerId,
    vehicle: vehicle._id,
    warrantyType: payload.warrantyType,
    providerName: payload.providerName,
    warrantyNumber: payload.warrantyNumber,
    coveredItem: payload.coveredItem,
    startDate: payload.startDate,
    expiryDate: payload.expiryDate,
    maxOdometerKm: payload.maxOdometerKm,
    terms: payload.terms,
    documentUrl: payload.documentUrl,
    relatedBooking: payload.relatedBookingId,
    status: new Date(payload.expiryDate) < new Date() ? 'expired' : 'active',
  });
}

async function updateWarranty(customerId, warrantyId, updates) {
  const doc = await Warranty.findOneAndUpdate(
    { _id: warrantyId, customer: customerId },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!doc) throw ApiError.notFound('Warranty record not found');
  return doc;
}

async function deleteWarranty(customerId, warrantyId) {
  const deleted = await Warranty.findOneAndDelete({ _id: warrantyId, customer: customerId });
  if (!deleted) throw ApiError.notFound('Warranty record not found');
  return { deleted: true, id: deleted._id };
}

// --- Insurance Claims ---
async function createInsuranceClaim(customerId, payload) {
  const [vehicle, insurance] = await Promise.all([
    Vehicle.findOne({ _id: payload.vehicleId, customer: customerId, isActive: true }),
    Insurance.findOne({ _id: payload.insuranceId, customer: customerId, vehicle: payload.vehicleId }),
  ]);
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  if (!insurance) throw ApiError.notFound('Insurance policy not found for this vehicle');
  if (insurance.status === 'expired' || insurance.status === 'cancelled') {
    throw ApiError.badRequest(
      `Cannot submit claim on a '${insurance.status}' policy`,
      null,
      'POLICY_INACTIVE'
    );
  }

  return InsuranceClaim.create({
    claimId: generateClaimId(),
    customer: customerId,
    vehicle: vehicle._id,
    insurance: insurance._id,
    workshop: payload.workshopId,
    booking: payload.bookingId,
    incidentDate: payload.incidentDate,
    incidentLocation: payload.incidentLocation,
    incidentType: payload.incidentType,
    description: payload.description,
    estimatedDamageAmount: payload.estimatedDamageAmount,
    evidenceUrls: payload.evidenceUrls || [],
    policeReportNumber: payload.policeReportNumber,
    status: 'submitted',
    timeline: [{ status: 'submitted', note: 'Insurance claim submitted by customer' }],
  });
}

async function listInsuranceClaims(customerId, { skip, limit }) {
  const filter = { customer: customerId };
  const [items, total] = await Promise.all([
    InsuranceClaim.find(filter)
      .populate('vehicle', 'make model registrationNumber')
      .populate('insurance', 'providerName policyNumber policyType')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    InsuranceClaim.countDocuments(filter),
  ]);
  return { items, total };
}

async function getInsuranceClaimById(customerId, claimId) {
  const claim = await InsuranceClaim.findOne({ _id: claimId, customer: customerId })
    .populate('vehicle', 'category make model registrationNumber')
    .populate('insurance', 'providerName policyNumber policyType expiryDate')
    .populate('workshop', 'businessName phone address');
  if (!claim) throw ApiError.notFound('Insurance claim not found', 'CLAIM_NOT_FOUND');
  return claim;
}

async function cancelInsuranceClaim(customerId, claimId) {
  const claim = await InsuranceClaim.findOne({ _id: claimId, customer: customerId });
  if (!claim) throw ApiError.notFound('Insurance claim not found', 'CLAIM_NOT_FOUND');
  if (!['submitted', 'under_review', 'inspection_required'].includes(claim.status)) {
    throw ApiError.badRequest(
      `Cannot cancel claim with status '${claim.status}'`,
      null,
      'INVALID_STATUS_TRANSITION'
    );
  }
  claim.status = 'cancelled';
  claim.timeline.push({ status: 'cancelled', note: 'Cancelled by customer', timestamp: new Date() });
  await claim.save();
  return claim;
}

// --- Resale Evaluation Requests ---
async function createResaleRequest(customerId, payload) {
  const vehicle = await Vehicle.findOne({ _id: payload.vehicleId, customer: customerId, isActive: true });
  if (!vehicle) throw ApiError.notFound('Vehicle not found');

  let workshop = null;
  if (payload.workshopId) {
    workshop = await Workshop.findOne({
      _id: payload.workshopId,
      approvalStatus: 'approved',
      isActive: true,
      supportsResaleInspection: true,
    });
    if (!workshop) {
      throw ApiError.notFound('Approved resale-inspection workshop not found');
    }
  }

  const resale = await ResaleRequest.create({
    resaleId: generateResaleId(),
    customer: customerId,
    vehicle: vehicle._id,
    workshop: workshop ? workshop._id : undefined,
    currentOdometerKm: payload.currentOdometerKm,
    ownersCount: payload.ownersCount || 1,
    conditionSelfReport: payload.conditionSelfReport || 'good',
    accidentHistory: Boolean(payload.accidentHistory),
    expectedPrice: payload.expectedPrice,
    imageUrls: payload.imageUrls || [],
    notes: payload.notes,
    status: workshop ? 'assigned_to_workshop' : 'requested',
    progressPercent: workshop ? 20 : 10,
    timeline: [
      {
        status: workshop ? 'assigned_to_workshop' : 'requested',
        note: workshop
          ? `Resale inspection request sent to ${workshop.businessName}`
          : 'Resale evaluation requested by customer',
        updatedByRole: ROLES.CUSTOMER,
      },
    ],
  });

  if (workshop) {
    await createNotification({
      recipientRole: ROLES.WORKSHOP,
      recipientId: workshop._id,
      title: `New Resale Inspection Request (${resale.resaleId})`,
      message: `Customer requested resale evaluation for ${vehicle.make} ${vehicle.model} (${vehicle.year}).`,
      type: 'resale_update',
      relatedEntity: { entityType: 'ResaleRequest', entityId: resale._id },
    });
  }

  return resale;
}

async function listResaleRequests(customerId, { skip, limit }) {
  const filter = { customer: customerId };
  const [items, total] = await Promise.all([
    ResaleRequest.find(filter)
      .populate('vehicle', 'category make model year registrationNumber')
      .populate('workshop', 'businessName address phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    ResaleRequest.countDocuments(filter),
  ]);
  return { items, total };
}

async function getResaleRequestById(customerId, resaleId) {
  const resale = await ResaleRequest.findOne({ _id: resaleId, customer: customerId })
    .populate('vehicle', 'category make model variant year registrationNumber fuelType')
    .populate('workshop', 'businessName address phone')
    .populate('assignedInspector', 'fullName phone');
  if (!resale) throw ApiError.notFound('Resale request not found', 'RESALE_NOT_FOUND');
  return resale;
}

async function respondToResaleOffer(customerId, resaleId, { decision, note }) {
  const resale = await ResaleRequest.findOne({ _id: resaleId, customer: customerId });
  if (!resale) throw ApiError.notFound('Resale request not found', 'RESALE_NOT_FOUND');
  if (resale.status !== 'offer_shared') {
    throw ApiError.badRequest(
      `Cannot respond to resale offer while status is '${resale.status}'`,
      null,
      'INVALID_STATUS_TRANSITION'
    );
  }
  const newStatus = decision === 'accept' ? 'accepted' : 'rejected';
  resale.status = newStatus;
  resale.progressPercent = 100;
  resale.timeline.push({
    status: newStatus,
    note: note || `Customer ${newStatus} the resale offer`,
    updatedByRole: ROLES.CUSTOMER,
    timestamp: new Date(),
  });
  await resale.save();

  if (resale.workshop) {
    await createNotification({
      recipientRole: ROLES.WORKSHOP,
      recipientId: resale.workshop,
      title: `Resale Offer ${newStatus.toUpperCase()} (${resale.resaleId})`,
      message: note || `Customer has ${newStatus} your resale evaluation offer.`,
      type: 'resale_update',
      relatedEntity: { entityType: 'ResaleRequest', entityId: resale._id },
    });
  }
  return resale;
}

async function cancelResaleRequest(customerId, resaleId) {
  const resale = await ResaleRequest.findOne({ _id: resaleId, customer: customerId });
  if (!resale) throw ApiError.notFound('Resale request not found', 'RESALE_NOT_FOUND');
  if (['accepted', 'rejected', 'cancelled'].includes(resale.status)) {
    throw ApiError.badRequest(
      `Cannot cancel resale request in '${resale.status}' status`,
      null,
      'INVALID_STATUS_TRANSITION'
    );
  }
  resale.status = 'cancelled';
  resale.progressPercent = 0;
  resale.timeline.push({
    status: 'cancelled',
    note: 'Cancelled by customer',
    updatedByRole: ROLES.CUSTOMER,
    timestamp: new Date(),
  });
  await resale.save();

  if (resale.workshop) {
    await createNotification({
      recipientRole: ROLES.WORKSHOP,
      recipientId: resale.workshop,
      title: `Resale Request Cancelled (${resale.resaleId})`,
      message: 'The customer has cancelled this resale evaluation request.',
      type: 'resale_update',
      relatedEntity: { entityType: 'ResaleRequest', entityId: resale._id },
    });
  }
  return resale;
}

async function requestPredictiveMaintenance(customerId, vehicleId, payload = {}) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, customer: customerId, isActive: true });
  if (!vehicle) throw ApiError.notFound('Vehicle not found', 'VEHICLE_NOT_FOUND');

  if (vehicle.category === 'ev') {
    throw ApiError.badRequest(
      'AI predictive maintenance does not support EV category yet',
      null,
      'AI_UNSUPPORTED_VEHICLE_CATEGORY'
    );
  }

  const latestService = await ServiceHistory.findOne({ vehicle: vehicle._id })
    .sort({ serviceDate: -1 })
    .select('serviceDate odometerKm');

  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const vehicleAgeYears = Math.min(40, Math.max(0, currentYear - Number(vehicle.year)));
  const kmDriven = Math.min(2000000, Math.max(0, Number(vehicle.odometerKm || 0)));

  const lastServiceDate = latestService?.serviceDate || vehicle.lastServiceDate || vehicle.purchaseDate || null;
  const computedDaysSince = lastServiceDate
    ? Math.max(0, Math.min(3650, Math.floor((now.getTime() - new Date(lastServiceDate).getTime()) / (1000 * 60 * 60 * 24))))
    : Math.min(3650, Math.max(0, Math.round(vehicleAgeYears * 365)));

  const computedKmSince =
    latestService && typeof latestService.odometerKm === 'number'
      ? Math.max(0, Math.min(500000, kmDriven - latestService.odometerKm))
      : Math.min(500000, kmDriven);

  const aiPayload = {
    vehicle_type: vehicle.category,
    vehicle_age_years: vehicleAgeYears,
    km_driven: kmDriven,
    km_since_last_service: payload.kmSinceLastService ?? computedKmSince,
    days_since_last_service: payload.daysSinceLastService ?? computedDaysSince,
    past_issue_count: payload.pastIssueCount ?? 0,
    overdue_service_count: payload.overdueServiceCount ?? 0,
    battery_age_months: payload.batteryAgeMonths ?? null,
    brake_wear_pct: payload.brakeWearPct ?? null,
    tire_age_months: payload.tireAgeMonths ?? null,
    avg_monthly_km: payload.avgMonthlyKm ?? null,
  };

  const aiResult = await predictMaintenanceNeed(aiPayload);
  const mlRisk = aiResult.ml_risk_estimate || {};
  const isSyntheticBenchmark = Boolean(
    mlRisk.available && (mlRisk.is_production_ready !== true || mlRisk.data_source === 'synthetic_benchmark')
  );

  return {
    ...aiResult,
    vehicleId: String(vehicle._id),
    predictionSource: 'ai_ml_service',
    isSyntheticBenchmark,
  };
}

async function requestAiResaleEstimate(customerId, resaleId, options = {}) {
  const resale = await ResaleRequest.findOne({ _id: resaleId, customer: customerId }).populate('vehicle');
  if (!resale) throw ApiError.notFound('Resale request not found');

  const vehicle = resale.vehicle;
  if (!vehicle) throw ApiError.notFound('Associated vehicle not found');

  if (vehicle.category === 'ev') {
    throw ApiError.badRequest(
      'AI resale prediction does not support EV category yet',
      null,
      'AI_UNSUPPORTED_VEHICLE_CATEGORY'
    );
  }

  const mfgYear = Number(vehicle.year);
  if (!Number.isInteger(mfgYear) || mfgYear < 1980 || mfgYear > 2030) {
    throw ApiError.badRequest('Vehicle manufacturing year must be between 1980 and 2030 for AI resale estimation');
  }

  const ownerCount = Number(resale.ownersCount || 1);
  if (!Number.isInteger(ownerCount) || ownerCount < 1 || ownerCount > 10) {
    throw ApiError.badRequest('Owner count must be between 1 and 10 for AI resale estimation');
  }

  const conditionMap = {
    excellent: 'excellent',
    good: 'good',
    fair: 'fair',
    needs_repair: 'poor',
  };
  const supportedFuelTypes = new Set(['petrol', 'diesel', 'electric', 'cng', 'hybrid']);
  const mappedFuelType = supportedFuelTypes.has(vehicle.fuelType) ? vehicle.fuelType : null;

  // Strictly block synthetic benchmark previews unless explicitly enabled in non-production env
  const allowBenchmarkPreview = Boolean(
    options.allowBenchmarkPreview === true && config.aiMl.allowSyntheticPreview && !config.isProduction
  );

  const serviceHistoryCount = await ServiceHistory.countDocuments({ vehicle: vehicle._id });
  // Strictly delegates to external AI/ML service; throws 503 if not configured
  const aiResult = await estimateResaleValue({
    vehicle_type: vehicle.category,
    brand: vehicle.make,
    model: vehicle.model,
    manufacturing_year: mfgYear,
    km_driven: Math.min(2000000, Math.max(0, Number(resale.currentOdometerKm || 0))),
    condition: conditionMap[resale.conditionSelfReport] || 'good',
    owner_count: ownerCount,
    accident_history: Boolean(resale.accidentHistory),
    verified_service_count: Math.min(200, Math.max(0, serviceHistoryCount)),
    fuel_type: mappedFuelType,
    allow_benchmark_preview: allowBenchmarkPreview,
  });

  const interval = aiResult.uncertainty_interval_80;
  const isProductionReadyEstimate = Boolean(
    aiResult.estimate_supported && aiResult.is_production_ready === true && !aiResult.is_experimental_benchmark
  );

  let persistedToRecord = false;
  // Never persist synthetic/experimental benchmark previews onto the customer's resale record
  if (isProductionReadyEstimate && Array.isArray(interval) && interval.length >= 2) {
    resale.aiEstimatedValueRange = {
      min: interval[0],
      max: interval[1],
      source: aiResult.model_version || 'gearbeacon-ai-ml',
      evaluatedAt: new Date(),
    };
    await resale.save();
    persistedToRecord = true;
  }

  const isSyntheticBenchmark = Boolean(
    aiResult.is_experimental_benchmark ||
      (aiResult.estimate_supported && aiResult.is_production_ready !== true) ||
      aiResult.data_source === 'synthetic_benchmark'
  );

  return {
    ...aiResult,
    predictionSource: 'ai_ml_service',
    isSyntheticBenchmark,
    persistedToRecord,
  };
}

// --- Feedback & Complaints ---
async function submitFeedback(customerId, payload) {
  if (payload.workshopId) {
    const workshopExists = await Workshop.exists({ _id: payload.workshopId });
    if (!workshopExists) throw ApiError.notFound('Workshop not found');
  }

  const entry = await Feedback.create({
    ticketId: generateTicketId(),
    type: payload.type || 'feedback',
    customer: customerId,
    workshop: payload.workshopId,
    booking: payload.bookingId,
    rating: payload.rating,
    subject: payload.subject,
    category: payload.category || 'general',
    comment: payload.comment,
    attachments: payload.attachments || [],
    priority: payload.type === 'complaint' ? payload.priority || 'high' : payload.priority || 'low',
  });

  // Recalculate workshop average rating when a rated feedback is submitted
  if (payload.workshopId && typeof payload.rating === 'number') {
    const stats = await Feedback.aggregate([
      { $match: { workshop: entry.workshop, type: 'feedback', rating: { $gte: 1 } } },
      { $group: { _id: '$workshop', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    if (stats.length > 0) {
      await Workshop.findByIdAndUpdate(payload.workshopId, {
        $set: {
          ratingAverage: Number(stats[0].avgRating.toFixed(2)),
          ratingCount: stats[0].count,
        },
      });
    }
  }

  return entry;
}

async function listMyFeedback(customerId, { skip, limit }) {
  const filter = { customer: customerId };
  const [items, total] = await Promise.all([
    Feedback.find(filter)
      .populate('workshop', 'businessName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Feedback.countDocuments(filter),
  ]);
  return { items, total };
}

// --- Payments ---
async function recordPayment(customerId, payload) {
  const booking = await Booking.findOne({ _id: payload.bookingId, customer: customerId });
  if (!booking) throw ApiError.notFound('Booking not found');

  const payment = await PaymentRecord.create({
    paymentId: generatePaymentId(),
    customer: customerId,
    workshop: booking.workshop,
    booking: booking._id,
    amount: payload.amount,
    taxAmount: payload.taxAmount || 0,
    method: payload.method,
    gatewayProvider: payload.gatewayProvider || 'manual',
    gatewayTransactionId: payload.gatewayTransactionId,
    status: payload.status || 'pending',
    paidAt: payload.status === 'paid' ? new Date() : undefined,
  });

  if (payment.status === 'paid') {
    booking.paymentStatus = 'paid';
    await booking.save();
  }

  return payment;
}

async function listPayments(customerId, { skip, limit, status }) {
  const filter = { customer: customerId };
  if (status) filter.status = status;
  const [items, total] = await Promise.all([
    PaymentRecord.find(filter)
      .populate('workshop', 'businessName')
      .populate('booking', 'bookingId scheduledDate status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    PaymentRecord.countDocuments(filter),
  ]);
  return { items, total };
}

// --- Chatbot Proxy ---
async function askSupportChatbot(customerId, { sessionId, message, context = {} }) {
  return querySupportChatbot({
    customerId: String(customerId),
    sessionId,
    message,
    context,
  });
}

module.exports = {
  getProfile,
  updateProfile,
  listVehicles,
  createVehicle,
  getVehicleById,
  updateVehicle,
  deleteVehicle,
  listCustomerRequests,
  getCustomerRequestById,
  cancelCustomerRequest,
  listBookings,
  getBookingById,
  getBookingTracking,
  createRoadsideRequest,
  listRoadsideRequests,
  getRoadsideRequestById,
  cancelRoadsideRequest,
  listServiceHistory,
  listInsurances,
  createInsurance,
  updateInsurance,
  deleteInsurance,
  listWarranties,
  createWarranty,
  updateWarranty,
  deleteWarranty,
  createInsuranceClaim,
  listInsuranceClaims,
  getInsuranceClaimById,
  cancelInsuranceClaim,
  createResaleRequest,
  listResaleRequests,
  getResaleRequestById,
  respondToResaleOffer,
  cancelResaleRequest,
  requestPredictiveMaintenance,
  requestAiResaleEstimate,
  submitFeedback,
  listMyFeedback,
  recordPayment,
  listPayments,
  askSupportChatbot,
};
