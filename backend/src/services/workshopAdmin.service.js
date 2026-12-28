'use strict';

const {
  Workshop,
  WorkshopCapacity,
  AvailabilitySlot,
  Service,
  ServicePackage,
  Booking,
  Mechanic,
  MechanicAssignment,
  ResaleRequest,
  RoadsideAssistance,
  PaymentRecord,
  Feedback,
} = require('../models');
const { ROLES, ACTIVE_BOOKING_STATUSES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { createNotification } = require('./notification.service');
const { predictWorkshopCapacity } = require('./aiMl.service');
const { updateBookingStatus } = require('./booking.service');

// --- Profile ---
async function getWorkshopProfile(workshopId) {
  const workshop = await Workshop.findById(workshopId);
  if (!workshop) throw ApiError.notFound('Workshop profile not found');
  return workshop;
}

async function updateWorkshopProfile(workshopId, updates) {
  // Never allow workshops to self-approve or alter rating metrics directly
  const allowedFields = [
    'businessName',
    'ownerName',
    'phone',
    'registrationNumber',
    'gstNumber',
    'description',
    'logoUrl',
    'galleryUrls',
    'address',
    'location',
    'supportedVehicleCategories',
    'supportedBrands',
    'serviceModes',
    'supportsRoadsideAssistance',
    'supportsResaleInspection',
    'serviceRadiusKm',
    'pickupCharge',
    'doorstepCharge',
    'operatingHours',
    'defaultCapacityByCategory',
    'certifications',
  ];
  const safeUpdates = {};
  for (const field of allowedFields) {
    if (updates[field] !== undefined) safeUpdates[field] = updates[field];
  }
  const workshop = await Workshop.findByIdAndUpdate(
    workshopId,
    { $set: safeUpdates },
    { new: true, runValidators: true }
  );
  if (!workshop) throw ApiError.notFound('Workshop not found');
  return workshop;
}

// --- Dashboard ---
async function getDashboard(workshopId) {
  const today = new Date().toISOString().slice(0, 10);

  const [
    activeBookingsCount,
    todayBookingsCount,
    completedBookingsCount,
    mechanicsCount,
    availableMechanicsCount,
    todayCapacities,
    pendingResalesCount,
    revenueAgg,
  ] = await Promise.all([
    Booking.countDocuments({ workshop: workshopId, status: { $in: ACTIVE_BOOKING_STATUSES } }),
    Booking.countDocuments({ workshop: workshopId, scheduledDate: today }),
    Booking.countDocuments({ workshop: workshopId, status: 'completed' }),
    Mechanic.countDocuments({ workshop: workshopId, isActive: true }),
    Mechanic.countDocuments({
      workshop: workshopId,
      isActive: true,
      availabilityStatus: 'available',
    }),
    WorkshopCapacity.find({ workshop: workshopId, date: today }),
    ResaleRequest.countDocuments({
      workshop: workshopId,
      status: { $in: ['assigned_to_workshop', 'inspection_scheduled', 'inspecting'] },
    }),
    PaymentRecord.aggregate([
      { $match: { workshop: workshopId, status: 'paid' } },
      { $group: { _id: null, totalRevenue: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
  ]);

  return {
    today,
    bookings: {
      active: activeBookingsCount,
      today: todayBookingsCount,
      completed: completedBookingsCount,
    },
    mechanics: {
      total: mechanicsCount,
      available: availableMechanicsCount,
    },
    todayCapacity: todayCapacities,
    pendingResaleInspections: pendingResalesCount,
    revenue: revenueAgg[0] || { totalRevenue: 0, count: 0 },
  };
}

// --- Capacity Management ---
async function upsertCapacity(workshopId, payload) {
  const existing = await WorkshopCapacity.findOne({
    workshop: workshopId,
    date: payload.date,
    vehicleCategory: payload.vehicleCategory,
  });

  if (existing && payload.totalCapacity < existing.bookedCount + (existing.reservedWalkInCount || 0)) {
    throw ApiError.conflict(
      `Cannot reduce total capacity below already booked count (${existing.bookedCount})`,
      'CAPACITY_BELOW_BOOKED'
    );
  }

  const bookedCount = existing ? existing.bookedCount : 0;
  const reservedWalkIn = payload.reservedWalkInCount ?? (existing ? existing.reservedWalkInCount : 0);
  const util =
    payload.totalCapacity > 0
      ? Number((((bookedCount + reservedWalkIn) / payload.totalCapacity) * 100).toFixed(2))
      : 0;

  const historyEntry = {
    recordedAt: new Date(),
    totalCapacity: payload.totalCapacity,
    bookedCount,
    utilizationPercent: Math.min(100, util),
    reason: payload.reason || 'manual_update',
    updatedBy: workshopId,
  };

  if (existing) {
    existing.totalCapacity = payload.totalCapacity;
    existing.reservedWalkInCount = reservedWalkIn;
    if (typeof payload.isOpen === 'boolean') existing.isOpen = payload.isOpen;
    if (payload.notes !== undefined) existing.notes = payload.notes;
    existing.usageHistory.push(historyEntry);
    return existing.save();
  }

  return WorkshopCapacity.create({
    workshop: workshopId,
    date: payload.date,
    vehicleCategory: payload.vehicleCategory,
    totalCapacity: payload.totalCapacity,
    reservedWalkInCount: reservedWalkIn,
    isOpen: payload.isOpen ?? true,
    notes: payload.notes,
    usageHistory: [historyEntry],
  });
}

async function listCapacity(workshopId, { fromDate, toDate, vehicleCategory }) {
  const filter = { workshop: workshopId };
  if (vehicleCategory) filter.vehicleCategory = vehicleCategory;
  if (fromDate || toDate) {
    filter.date = {};
    if (fromDate) filter.date.$gte = fromDate;
    if (toDate) filter.date.$lte = toDate;
  }
  return WorkshopCapacity.find(filter).sort({ date: 1, vehicleCategory: 1 });
}

async function getCapacityHistory(workshopId, { vehicleCategory, limit = 60 }) {
  const filter = { workshop: workshopId };
  if (vehicleCategory) filter.vehicleCategory = vehicleCategory;
  return WorkshopCapacity.find(filter)
    .select('date vehicleCategory totalCapacity bookedCount reservedWalkInCount usageHistory')
    .sort({ date: -1 })
    .limit(limit);
}

async function getAiCapacityPrediction(workshopId, { vehicleCategory, horizonDays = 7 }) {
  const category = vehicleCategory && vehicleCategory !== 'all' ? vehicleCategory : null;
  if (category === 'ev') {
    throw ApiError.badRequest(
      'AI capacity prediction does not support EV category yet',
      null,
      'AI_UNSUPPORTED_VEHICLE_CATEGORY'
    );
  }

  const parsedHorizon = Number(horizonDays);
  if (!Number.isInteger(parsedHorizon) || parsedHorizon < 1 || parsedHorizon > 30) {
    throw ApiError.badRequest('horizonDays must be an integer between 1 and 30');
  }

  const workshop = await WorkshopCapacity.db.model('Workshop').findById(workshopId);
  if (!workshop) throw ApiError.notFound('Workshop not found');

  const defaults = workshop.defaultCapacityByCategory || {};
  const keys = category ? [category] : ['two_wheeler', 'car', 'commercial', 'other'];
  let capacity = keys.reduce((sum, key) => sum + (defaults[key] || 0), 0);

  const historical = await WorkshopCapacity.find({
    workshop: workshopId,
    ...(category ? { vehicleCategory: category } : {}),
  })
    .select('date totalCapacity bookedCount')
    .sort({ date: -1 })
    .limit(1000);

  // Fallback to latest recorded capacity when defaultCapacityByCategory is unset/zero
  if (capacity < 1 && Array.isArray(historical) && historical.length > 0) {
    const latestDay =
      typeof historical[0].date === 'string'
        ? historical[0].date.slice(0, 10)
        : new Date(historical[0].date).toISOString().slice(0, 10);
    capacity = historical
      .filter((h) => {
        const d = typeof h.date === 'string' ? h.date.slice(0, 10) : new Date(h.date).toISOString().slice(0, 10);
        return d === latestDay;
      })
      .reduce((sum, h) => sum + (Number(h.totalCapacity) || 0), 0);
  }

  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
    throw ApiError.badRequest('Set a workshop capacity between 1 and 500 first');
  }

  const today = new Date().toISOString().slice(0, 10);
  const daily = {};
  for (const h of historical) {
    const day = typeof h.date === 'string' ? h.date.slice(0, 10) : new Date(h.date).toISOString().slice(0, 10);
    if (day < today) daily[day] = (daily[day] || 0) + (Number(h.bookedCount) || 0);
  }
  const bookings = Object.keys(daily)
    .sort()
    .slice(-90)
    .map((day) => daily[day]);

  const aiResult = await predictWorkshopCapacity({
    workshop_id: String(workshopId),
    workshop_capacity: capacity,
    horizon_days: parsedHorizon,
    ...(bookings.length ? { recent_daily_bookings: bookings } : {}),
  });

  const isSyntheticBenchmark = Boolean(
    aiResult.available && (aiResult.is_production_ready !== true || aiResult.data_source === 'synthetic_benchmark')
  );

  return {
    ...aiResult,
    vehicleCategory: category || 'all',
    predictionSource: 'ai_ml_service',
    isSyntheticBenchmark,
  };
}

// --- Availability Slots ---
async function createSlots(workshopId, slots) {
  const results = [];
  for (const slot of slots) {
    const doc = await AvailabilitySlot.findOneAndUpdate(
      {
        workshop: workshopId,
        date: slot.date,
        startTime: slot.startTime,
        vehicleCategory: slot.vehicleCategory,
      },
      {
        $set: {
          endTime: slot.endTime,
          maxCapacity: slot.maxCapacity,
          isActive: slot.isActive ?? true,
        },
        $setOnInsert: { bookedCount: 0 },
      },
      { new: true, upsert: true, runValidators: true }
    );
    results.push(doc);
  }
  return results;
}

async function listSlots(workshopId, { date, vehicleCategory }) {
  const filter = { workshop: workshopId };
  if (date) filter.date = date;
  if (vehicleCategory) filter.vehicleCategory = vehicleCategory;
  return AvailabilitySlot.find(filter).sort({ date: 1, startTime: 1 });
}

async function deactivateSlot(workshopId, slotId) {
  const slot = await AvailabilitySlot.findOne({ _id: slotId, workshop: workshopId });
  if (!slot) throw ApiError.notFound('Availability slot not found', 'SLOT_NOT_FOUND');
  if (slot.bookedCount > 0) {
    throw ApiError.conflict(
      `Cannot deactivate slot with ${slot.bookedCount} active booking(s)`,
      'SLOT_HAS_BOOKINGS'
    );
  }
  slot.isActive = false;
  await slot.save();
  return { deactivated: true, id: slot._id };
}

// --- Services & Packages ---
async function listServices(workshopId) {
  return Service.find({ workshop: workshopId }).sort({ createdAt: -1 });
}

async function createService(workshopId, payload) {
  return Service.create({
    ...payload,
    workshop: workshopId,
    isPlatformTemplate: false,
  });
}

async function updateService(workshopId, serviceId, updates) {
  const service = await Service.findOneAndUpdate(
    { _id: serviceId, workshop: workshopId },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!service) throw ApiError.notFound('Service not found');
  return service;
}

async function deleteService(workshopId, serviceId) {
  const service = await Service.findOneAndUpdate(
    { _id: serviceId, workshop: workshopId },
    { $set: { isActive: false } },
    { new: true }
  );
  if (!service) throw ApiError.notFound('Service not found');
  return { deactivated: true, id: service._id };
}

async function listPackages(workshopId) {
  return ServicePackage.find({ workshop: workshopId })
    .populate('services', 'name basePrice category')
    .sort({ createdAt: -1 });
}

async function createPackage(workshopId, payload) {
  const ownedServices = await Service.countDocuments({
    _id: { $in: payload.services },
    workshop: workshopId,
    isActive: true,
  });
  if (ownedServices !== payload.services.length) {
    throw ApiError.badRequest('All services in a package must be active services owned by this workshop');
  }
  return ServicePackage.create({ ...payload, workshop: workshopId });
}

async function updatePackage(workshopId, packageId, updates) {
  const pkg = await ServicePackage.findOneAndUpdate(
    { _id: packageId, workshop: workshopId },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!pkg) throw ApiError.notFound('Service package not found');
  return pkg;
}

async function deactivatePackage(workshopId, packageId) {
  const pkg = await ServicePackage.findOneAndUpdate(
    { _id: packageId, workshop: workshopId },
    { $set: { isActive: false } },
    { new: true }
  );
  if (!pkg) throw ApiError.notFound('Service package not found');
  return { deactivated: true, id: pkg._id };
}

// --- Bookings ---
async function listBookings(workshopId, { status, date, skip, limit }) {
  const filter = { workshop: workshopId };
  if (status) filter.status = status;
  if (date) filter.scheduledDate = date;
  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate('customer', 'fullName email phone')
      .populate('vehicle', 'category make model variant year registrationNumber odometerKm')
      .populate('assignedMechanic', 'fullName phone availabilityStatus')
      .sort({ scheduledDate: 1, scheduledStartTime: 1 })
      .skip(skip)
      .limit(limit),
    Booking.countDocuments(filter),
  ]);
  return { items, total };
}

async function getBookingById(workshopId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, workshop: workshopId })
    .populate('customer', 'fullName email phone addresses')
    .populate('vehicle', 'category make model variant year registrationNumber fuelType odometerKm')
    .populate('servicePackage', 'name packagePrice originalPrice')
    .populate('assignedMechanic', 'fullName phone specializations availabilityStatus');
  if (!booking) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  return booking;
}

async function updateWorkshopBookingStatus(workshopId, bookingId, payload) {
  return updateBookingStatus({
    bookingId,
    actorRole: ROLES.WORKSHOP,
    actorId: workshopId,
    workshopId,
    newStatus: payload.status,
    note: payload.note,
    progressPercent: payload.progressPercent,
    finalAmount: payload.finalAmount,
    odometerInKm: payload.odometerInKm,
    odometerOutKm: payload.odometerOutKm,
    estimatedCompletionAt: payload.estimatedCompletionAt,
    cancellationReason: payload.cancellationReason,
    recommendations: payload.recommendations,
  });
}

// --- Mechanics & Assignments ---
async function listMechanics(workshopId) {
  return Mechanic.find({ workshop: workshopId, isActive: true }).sort({ createdAt: -1 });
}

async function createMechanic(workshopId, payload) {
  return Mechanic.create({ ...payload, workshop: workshopId });
}

async function updateMechanic(workshopId, mechanicId, updates) {
  const mech = await Mechanic.findOneAndUpdate(
    { _id: mechanicId, workshop: workshopId, isActive: true },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!mech) throw ApiError.notFound('Mechanic not found');
  return mech;
}

async function deactivateMechanic(workshopId, mechanicId) {
  const mech = await Mechanic.findOne({ _id: mechanicId, workshop: workshopId, isActive: true });
  if (!mech) throw ApiError.notFound('Mechanic not found');
  if (mech.activeJobsCount > 0) {
    throw ApiError.conflict(
      `Cannot deactivate mechanic with ${mech.activeJobsCount} active job(s). Reassign jobs first.`,
      'MECHANIC_HAS_ACTIVE_JOBS'
    );
  }
  mech.isActive = false;
  mech.availabilityStatus = 'inactive';
  await mech.save();
  return { deactivated: true, id: mech._id };
}

async function assignMechanicToBooking(workshopId, bookingId, payload) {
  const [booking, mechanic] = await Promise.all([
    Booking.findOne({ _id: bookingId, workshop: workshopId }),
    Mechanic.findOne({ _id: payload.mechanicId, workshop: workshopId, isActive: true }),
  ]);

  if (!booking) throw ApiError.notFound('Booking not found');
  if (!mechanic) throw ApiError.notFound('Mechanic not found in this workshop');
  if (mechanic.availabilityStatus === 'on_leave' || mechanic.availabilityStatus === 'inactive') {
    throw ApiError.conflict(`Mechanic is currently '${mechanic.availabilityStatus}'`, 'MECHANIC_UNAVAILABLE');
  }

  const assignment = await MechanicAssignment.create({
    workshop: workshopId,
    booking: booking._id,
    mechanic: mechanic._id,
    assignedBy: workshopId,
    roleInJob: payload.roleInJob || 'lead',
    estimatedMinutes: payload.estimatedMinutes,
    notes: payload.notes,
    status: 'assigned',
  });

  if (payload.roleInJob === 'lead' || !booking.assignedMechanic) {
    booking.assignedMechanic = mechanic._id;
    booking.timeline.push({
      status: booking.status,
      note: `Mechanic ${mechanic.fullName} assigned to this job`,
      updatedByRole: ROLES.WORKSHOP,
      updatedById: workshopId,
      timestamp: new Date(),
    });
    await booking.save();
  }

  await Mechanic.findByIdAndUpdate(mechanic._id, {
    $inc: { activeJobsCount: 1 },
    $set: { availabilityStatus: 'busy' },
  });

  await createNotification({
    recipientRole: ROLES.CUSTOMER,
    recipientId: booking.customer,
    title: `Mechanic Assigned (${booking.bookingId})`,
    message: `${mechanic.fullName} has been assigned to service your vehicle.`,
    type: 'booking_update',
    relatedEntity: { entityType: 'Booking', entityId: booking._id },
  });

  return assignment;
}

async function listAssignments(workshopId, { status, mechanicId, skip, limit }) {
  const filter = { workshop: workshopId };
  if (status) filter.status = status;
  if (mechanicId) filter.mechanic = mechanicId;
  const [items, total] = await Promise.all([
    MechanicAssignment.find(filter)
      .populate('mechanic', 'fullName phone specializations')
      .populate('booking', 'bookingId status scheduledDate vehicleCategory')
      .sort({ assignedAt: -1 })
      .skip(skip)
      .limit(limit),
    MechanicAssignment.countDocuments(filter),
  ]);
  return { items, total };
}

async function updateAssignmentStatus(workshopId, assignmentId, payload) {
  const assignment = await MechanicAssignment.findOne({ _id: assignmentId, workshop: workshopId });
  if (!assignment) throw ApiError.notFound('Mechanic assignment not found', 'ASSIGNMENT_NOT_FOUND');

  const prevStatus = assignment.status;
  assignment.status = payload.status;
  if (payload.notes !== undefined) assignment.notes = payload.notes;
  if (typeof payload.actualMinutes === 'number') assignment.actualMinutes = payload.actualMinutes;
  if (payload.status === 'in_progress' && !assignment.startedAt) assignment.startedAt = new Date();
  if (payload.status === 'completed' && !assignment.completedAt) assignment.completedAt = new Date();
  await assignment.save();

  const wasOpen = !['completed', 'reassigned'].includes(prevStatus);
  const nowClosed = ['completed', 'reassigned'].includes(payload.status);
  if (wasOpen && nowClosed) {
    const incObj = { activeJobsCount: -1 };
    if (payload.status === 'completed') incObj.completedJobsCount = 1;
    const mech = await Mechanic.findOneAndUpdate(
      { _id: assignment.mechanic, activeJobsCount: { $gt: 0 } },
      { $inc: incObj },
      { new: true }
    );
    if (mech && mech.activeJobsCount === 0 && mech.availabilityStatus === 'busy') {
      mech.availabilityStatus = 'available';
      await mech.save();
    }
  }
  return assignment;
}

// --- Roadside Assistance (Assigned to Workshop) ---
async function listAssignedRoadside(workshopId, { status, skip, limit }) {
  const filter = { assignedWorkshop: workshopId };
  if (status) filter.status = status;
  const [items, total] = await Promise.all([
    RoadsideAssistance.find(filter)
      .populate('customer', 'fullName phone email')
      .populate('vehicle', 'category make model registrationNumber')
      .populate('assignedMechanic', 'fullName phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    RoadsideAssistance.countDocuments(filter),
  ]);
  return { items, total };
}

async function updateAssignedRoadsideStatus(workshopId, roadsideId, payload) {
  const rsa = await RoadsideAssistance.findOne({ _id: roadsideId, assignedWorkshop: workshopId });
  if (!rsa) throw ApiError.notFound('Assigned roadside request not found', 'ROADSIDE_NOT_FOUND');

  if (payload.assignedMechanicId) {
    const mech = await Mechanic.findOne({
      _id: payload.assignedMechanicId,
      workshop: workshopId,
      isActive: true,
    });
    if (!mech) throw ApiError.notFound('Mechanic not found in this workshop');
    rsa.assignedMechanic = mech._id;
  }

  rsa.status = payload.status;
  if (typeof payload.estimatedArrivalMinutes === 'number') {
    rsa.estimatedArrivalMinutes = payload.estimatedArrivalMinutes;
  }
  if (typeof payload.estimatedCost === 'number') rsa.estimatedCost = payload.estimatedCost;
  if (typeof payload.finalCost === 'number') rsa.finalCost = payload.finalCost;
  if (payload.status === 'resolved' && !rsa.resolvedAt) rsa.resolvedAt = new Date();
  rsa.timeline.push({
    status: payload.status,
    note: payload.note || `Roadside status updated to '${payload.status}' by workshop`,
    timestamp: new Date(),
  });
  await rsa.save();

  await createNotification({
    recipientRole: ROLES.CUSTOMER,
    recipientId: rsa.customer,
    title: `Roadside Update (${rsa.requestId})`,
    message: payload.note || `Your roadside assistance status is now '${payload.status}'.`,
    type: 'roadside_update',
    priority: 'high',
    relatedEntity: { entityType: 'RoadsideAssistance', entityId: rsa._id },
  });

  return rsa;
}

// --- Feedback & Workshop Customers ---
async function listWorkshopFeedback(workshopId, { type, skip, limit }) {
  const filter = { workshop: workshopId };
  if (type) filter.type = type;
  const [items, total] = await Promise.all([
    Feedback.find(filter)
      .populate('customer', 'fullName email')
      .populate('booking', 'bookingId scheduledDate')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Feedback.countDocuments(filter),
  ]);
  return { items, total };
}

async function respondToFeedback(workshopId, feedbackId, { workshopResponse }) {
  const entry = await Feedback.findOneAndUpdate(
    { _id: feedbackId, workshop: workshopId },
    { $set: { workshopResponse } },
    { new: true, runValidators: true }
  );
  if (!entry) throw ApiError.notFound('Feedback record not found for this workshop', 'FEEDBACK_NOT_FOUND');

  await createNotification({
    recipientRole: ROLES.CUSTOMER,
    recipientId: entry.customer,
    title: `Workshop Replied to Your Feedback (${entry.ticketId})`,
    message: workshopResponse,
    type: 'feedback_update',
    relatedEntity: { entityType: 'Feedback', entityId: entry._id },
  });
  return entry;
}

async function listWorkshopCustomers(workshopId, { skip, limit }) {
  const [rows, countRows] = await Promise.all([
    Booking.aggregate([
      { $match: { workshop: workshopId } },
      {
        $group: {
          _id: '$customer',
          totalBookings: { $sum: 1 },
          lastBookingDate: { $max: '$scheduledDate' },
          vehicles: { $addToSet: '$vehicle' },
        },
      },
      { $sort: { lastBookingDate: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $lookup: {
          from: 'customers',
          localField: '_id',
          foreignField: '_id',
          pipeline: [{ $project: { fullName: 1, email: 1, phone: 1 } }],
          as: 'customer',
        },
      },
      { $unwind: '$customer' },
      {
        $lookup: {
          from: 'vehicles',
          localField: 'vehicles',
          foreignField: '_id',
          pipeline: [{ $project: { category: 1, make: 1, model: 1, year: 1, registrationNumber: 1 } }],
          as: 'vehicleDetails',
        },
      },
    ]),
    Booking.aggregate([
      { $match: { workshop: workshopId } },
      { $group: { _id: '$customer' } },
      { $count: 'total' },
    ]),
  ]);

  return { items: rows, total: countRows[0]?.total || 0 };
}

// --- Resale Inspection Management ---
async function listResaleRequests(workshopId, { status, skip, limit }) {
  const filter = { workshop: workshopId };
  if (status) filter.status = status;
  const [items, total] = await Promise.all([
    ResaleRequest.find(filter)
      .populate('customer', 'fullName phone email')
      .populate('vehicle', 'category make model variant year registrationNumber fuelType')
      .populate('assignedInspector', 'fullName phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    ResaleRequest.countDocuments(filter),
  ]);
  return { items, total };
}

async function updateResaleInspection(workshopId, resaleId, payload) {
  const resale = await ResaleRequest.findOne({ _id: resaleId, workshop: workshopId });
  if (!resale) throw ApiError.notFound('Resale request not found for this workshop');

  if (payload.assignedInspectorId) {
    const inspector = await Mechanic.findOne({
      _id: payload.assignedInspectorId,
      workshop: workshopId,
      isActive: true,
    });
    if (!inspector) throw ApiError.notFound('Assigned inspector mechanic not found');
    resale.assignedInspector = inspector._id;
  }

  if (payload.inspectionScheduledAt) {
    resale.inspectionScheduledAt = new Date(payload.inspectionScheduledAt);
  }
  if (payload.inspectionReport) {
    resale.inspectionReport = {
      ...resale.inspectionReport?.toObject?.(),
      ...payload.inspectionReport,
      inspectedAt: new Date(),
    };
  }
  if (typeof payload.offeredPrice === 'number') {
    resale.offeredPrice = payload.offeredPrice;
  }
  if (payload.status) {
    resale.status = payload.status;
    const progressMap = {
      assigned_to_workshop: 20,
      inspection_scheduled: 35,
      inspecting: 60,
      evaluated: 80,
      offer_shared: 90,
      accepted: 100,
      rejected: 100,
      cancelled: 0,
    };
    resale.progressPercent = progressMap[payload.status] ?? resale.progressPercent;
  }

  resale.timeline.push({
    status: resale.status,
    note: payload.note || `Resale inspection updated to '${resale.status}'`,
    updatedByRole: ROLES.WORKSHOP,
    timestamp: new Date(),
  });

  await resale.save();

  await createNotification({
    recipientRole: ROLES.CUSTOMER,
    recipientId: resale.customer,
    title: `Resale Request Update (${resale.resaleId})`,
    message: payload.note || `Your vehicle resale evaluation status is now '${resale.status}'.`,
    type: 'resale_update',
    relatedEntity: { entityType: 'ResaleRequest', entityId: resale._id },
  });

  return resale;
}

// --- Analytics & Reports ---
async function getAnalyticsReport(workshopId, { fromDate, toDate }) {
  const match = { workshop: workshopId };
  if (fromDate || toDate) {
    match.scheduledDate = {};
    if (fromDate) match.scheduledDate.$gte = fromDate;
    if (toDate) match.scheduledDate.$lte = toDate;
  }

  const [bookingsByStatus, bookingsByCategory, feedbackStats, topMechanics] = await Promise.all([
    Booking.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 }, totalValue: { $sum: '$pricing.totalAmount' } } },
    ]),
    Booking.aggregate([
      { $match: match },
      { $group: { _id: '$vehicleCategory', count: { $sum: 1 } } },
    ]),
    Feedback.aggregate([
      { $match: { workshop: workshopId, type: 'feedback', rating: { $gte: 1 } } },
      { $group: { _id: null, averageRating: { $avg: '$rating' }, totalReviews: { $sum: 1 } } },
    ]),
    Mechanic.find({ workshop: workshopId, isActive: true })
      .select('fullName completedJobsCount activeJobsCount ratingAverage')
      .sort({ completedJobsCount: -1 })
      .limit(10),
  ]);

  return {
    bookingsByStatus,
    bookingsByCategory,
    ratings: feedbackStats[0] || { averageRating: 0, totalReviews: 0 },
    topMechanics,
  };
}

module.exports = {
  getWorkshopProfile,
  updateWorkshopProfile,
  getDashboard,
  upsertCapacity,
  listCapacity,
  getCapacityHistory,
  getAiCapacityPrediction,
  createSlots,
  listSlots,
  deactivateSlot,
  listServices,
  createService,
  updateService,
  deleteService,
  listPackages,
  createPackage,
  updatePackage,
  deactivatePackage,
  listBookings,
  getBookingById,
  updateWorkshopBookingStatus,
  listMechanics,
  createMechanic,
  updateMechanic,
  deactivateMechanic,
  assignMechanicToBooking,
  listAssignments,
  updateAssignmentStatus,
  listAssignedRoadside,
  updateAssignedRoadsideStatus,
  listWorkshopFeedback,
  respondToFeedback,
  listWorkshopCustomers,
  listResaleRequests,
  updateResaleInspection,
  getAnalyticsReport,
};
