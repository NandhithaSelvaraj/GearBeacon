'use strict';

const {
  Admin,
  Customer,
  Workshop,
  Vehicle,
  Service,
  Booking,
  Feedback,
  InsuranceClaim,
  RoadsideAssistance,
  ResaleRequest,
  PaymentRecord,
} = require('../models');
const { ROLES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { createNotification, createBulkNotifications } = require('./notification.service');
const { updateBookingStatus } = require('./booking.service');

// --- Admin Profile ---
async function getAdminProfile(adminId) {
  const admin = await Admin.findById(adminId);
  if (!admin) throw ApiError.notFound('Admin account not found');
  return admin;
}

async function updateAdminProfile(adminId, updates) {
  const allowed = {};
  ['fullName', 'phone', 'avatarUrl'].forEach((key) => {
    if (updates[key] !== undefined) allowed[key] = updates[key];
  });
  const admin = await Admin.findByIdAndUpdate(adminId, { $set: allowed }, { new: true, runValidators: true });
  if (!admin) throw ApiError.notFound('Admin account not found');
  return admin;
}

// --- Customer Management ---
async function listCustomers({ search, isActive, skip, limit }) {
  const filter = {};
  if (typeof isActive === 'boolean') filter.isActive = isActive;
  if (search) {
    filter.$or = [
      { fullName: new RegExp(search, 'i') },
      { email: new RegExp(search, 'i') },
      { phone: new RegExp(search, 'i') },
    ];
  }
  const [items, total] = await Promise.all([
    Customer.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Customer.countDocuments(filter),
  ]);
  return { items, total };
}

async function updateCustomerStatus(customerId, { isActive }) {
  const customer = await Customer.findByIdAndUpdate(
    customerId,
    { $set: { isActive }, ...(isActive ? {} : { $inc: { tokenVersion: 1 } }) },
    { new: true }
  );
  if (!customer) throw ApiError.notFound('Customer not found');
  return customer;
}

// --- Workshop Management & Approvals ---
async function listWorkshops({ approvalStatus, city, search, skip, limit }) {
  const filter = {};
  if (approvalStatus) filter.approvalStatus = approvalStatus;
  if (city) filter['address.city'] = new RegExp(city, 'i');
  if (search) {
    filter.$or = [
      { businessName: new RegExp(search, 'i') },
      { ownerName: new RegExp(search, 'i') },
      { email: new RegExp(search, 'i') },
    ];
  }
  const [items, total] = await Promise.all([
    Workshop.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Workshop.countDocuments(filter),
  ]);
  return { items, total };
}

async function updateWorkshopApproval(adminId, workshopId, { approvalStatus, approvalNotes }) {
  const workshop = await Workshop.findByIdAndUpdate(
    workshopId,
    {
      $set: {
        approvalStatus,
        approvalNotes,
        approvedBy: adminId,
        approvedAt: approvalStatus === 'approved' ? new Date() : undefined,
      },
    },
    { new: true, runValidators: true }
  );
  if (!workshop) throw ApiError.notFound('Workshop not found');

  await createNotification({
    recipientRole: ROLES.WORKSHOP,
    recipientId: workshop._id,
    title: `Workshop Approval Status: ${approvalStatus.toUpperCase()}`,
    message:
      approvalNotes ||
      `Your workshop account status has been updated to '${approvalStatus}' by GearBeacon Administration.`,
    type: 'workshop_approval',
    priority: 'high',
    relatedEntity: { entityType: 'Workshop', entityId: workshop._id },
  });

  return workshop;
}

// --- Vehicle Management ---
async function listVehicles({ category, search, skip, limit }) {
  const filter = {};
  if (category) filter.category = category;
  if (search) {
    filter.$or = [
      { make: new RegExp(search, 'i') },
      { model: new RegExp(search, 'i') },
      { registrationNumber: new RegExp(search, 'i') },
    ];
  }
  const [items, total] = await Promise.all([
    Vehicle.find(filter)
      .populate('customer', 'fullName email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Vehicle.countDocuments(filter),
  ]);
  return { items, total };
}

async function getVehicleById(vehicleId) {
  const vehicle = await Vehicle.findById(vehicleId).populate('customer', 'fullName email phone');
  if (!vehicle) throw ApiError.notFound('Vehicle not found', 'VEHICLE_NOT_FOUND');
  return vehicle;
}

async function updateVehicleStatus(vehicleId, { isActive }) {
  const vehicle = await Vehicle.findByIdAndUpdate(vehicleId, { $set: { isActive } }, { new: true });
  if (!vehicle) throw ApiError.notFound('Vehicle not found', 'VEHICLE_NOT_FOUND');
  return vehicle;
}

// --- Platform Service Templates ---
async function listCatalogServices({ category, skip, limit }) {
  const filter = { isPlatformTemplate: true };
  if (category) filter.category = category;
  const [items, total] = await Promise.all([
    Service.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Service.countDocuments(filter),
  ]);
  return { items, total };
}

async function createCatalogService(payload) {
  return Service.create({
    ...payload,
    workshop: null,
    isPlatformTemplate: true,
  });
}

async function updateCatalogService(serviceId, updates) {
  const service = await Service.findOneAndUpdate(
    { _id: serviceId, isPlatformTemplate: true },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!service) throw ApiError.notFound('Platform catalog service not found');
  return service;
}

async function deleteCatalogService(serviceId) {
  const service = await Service.findOneAndUpdate(
    { _id: serviceId, isPlatformTemplate: true },
    { $set: { isActive: false } },
    { new: true }
  );
  if (!service) throw ApiError.notFound('Platform catalog service not found');
  return { deactivated: true, id: service._id };
}

// --- Bookings Administration ---
async function listAllBookings({ status, workshopId, date, skip, limit }) {
  const filter = {};
  if (status) filter.status = status;
  if (workshopId) filter.workshop = workshopId;
  if (date) filter.scheduledDate = date;
  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate('customer', 'fullName email phone')
      .populate('workshop', 'businessName address approvalStatus')
      .populate('vehicle', 'category make model registrationNumber')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Booking.countDocuments(filter),
  ]);
  return { items, total };
}

async function getBookingById(bookingId) {
  const booking = await Booking.findById(bookingId)
    .populate('customer', 'fullName email phone')
    .populate('workshop', 'businessName address phone approvalStatus')
    .populate('vehicle', 'category make model variant year registrationNumber')
    .populate('assignedMechanic', 'fullName phone');
  if (!booking) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  return booking;
}

async function adminUpdateBookingStatus(adminId, bookingId, payload) {
  return updateBookingStatus({
    bookingId,
    actorRole: ROLES.ADMIN,
    actorId: adminId,
    newStatus: payload.status,
    note: payload.note || `Updated by Overall Admin`,
    cancellationReason: payload.cancellationReason,
  });
}

// --- Insurance Claims, Roadside & Resale Oversight ---
async function listClaims({ status, skip, limit }) {
  const filter = {};
  if (status) filter.status = status;
  const [items, total] = await Promise.all([
    InsuranceClaim.find(filter)
      .populate('customer', 'fullName email phone')
      .populate('vehicle', 'category make model registrationNumber')
      .populate('insurance', 'providerName policyNumber policyType')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    InsuranceClaim.countDocuments(filter),
  ]);
  return { items, total };
}

async function reviewClaim(adminId, claimId, { status, approvedAmount, reviewerNotes }) {
  const claim = await InsuranceClaim.findById(claimId);
  if (!claim) throw ApiError.notFound('Insurance claim not found', 'CLAIM_NOT_FOUND');

  claim.status = status;
  claim.reviewedBy = adminId;
  if (typeof approvedAmount === 'number') claim.approvedAmount = approvedAmount;
  if (reviewerNotes !== undefined) claim.reviewerNotes = reviewerNotes;
  if (status === 'settled' && !claim.settledAt) claim.settledAt = new Date();
  claim.timeline.push({
    status,
    note: reviewerNotes || `Claim status updated to '${status}' by admin`,
    timestamp: new Date(),
  });
  await claim.save();

  await createNotification({
    recipientRole: ROLES.CUSTOMER,
    recipientId: claim.customer,
    title: `Insurance Claim Update (${claim.claimId})`,
    message: reviewerNotes || `Your insurance claim status is now '${status}'.`,
    type: 'claim_update',
    priority: 'high',
    relatedEntity: { entityType: 'InsuranceClaim', entityId: claim._id },
  });
  return claim;
}

async function listRoadsideRequests({ status, severity, skip, limit }) {
  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  const [items, total] = await Promise.all([
    RoadsideAssistance.find(filter)
      .populate('customer', 'fullName phone email')
      .populate('vehicle', 'category make model registrationNumber')
      .populate('assignedWorkshop', 'businessName phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    RoadsideAssistance.countDocuments(filter),
  ]);
  return { items, total };
}

async function listResaleRequests({ status, skip, limit }) {
  const filter = {};
  if (status) filter.status = status;
  const [items, total] = await Promise.all([
    ResaleRequest.find(filter)
      .populate('customer', 'fullName phone email')
      .populate('vehicle', 'category make model year registrationNumber')
      .populate('workshop', 'businessName address')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    ResaleRequest.countDocuments(filter),
  ]);
  return { items, total };
}

async function getPlatformReportSummary({ fromDate, toDate }) {
  const analytics = await getPlatformAnalytics();
  const bookingDateMatch = {};
  if (fromDate || toDate) {
    bookingDateMatch.scheduledDate = {};
    if (fromDate) bookingDateMatch.scheduledDate.$gte = fromDate;
    if (toDate) bookingDateMatch.scheduledDate.$lte = toDate;
  }

  const periodBookings = await Booking.aggregate([
    { $match: bookingDateMatch },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalValue: { $sum: '$pricing.totalAmount' },
      },
    },
  ]);

  return {
    generatedAt: new Date().toISOString(),
    period: { fromDate: fromDate || null, toDate: toDate || null },
    periodBookings,
    platformSnapshot: analytics,
  };
}

// --- Feedback & Complaints ---
async function listFeedback({ type, status, priority, skip, limit }) {
  const filter = {};
  if (type) filter.type = type;
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  const [items, total] = await Promise.all([
    Feedback.find(filter)
      .populate('customer', 'fullName email phone')
      .populate('workshop', 'businessName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Feedback.countDocuments(filter),
  ]);
  return { items, total };
}

async function resolveFeedback(adminId, feedbackId, { status, adminResolutionNotes }) {
  const feedback = await Feedback.findByIdAndUpdate(
    feedbackId,
    {
      $set: {
        status,
        adminResolutionNotes,
        resolvedBy: adminId,
        resolvedAt: status === 'resolved' || status === 'dismissed' ? new Date() : undefined,
      },
    },
    { new: true, runValidators: true }
  );
  if (!feedback) throw ApiError.notFound('Feedback/complaint record not found');

  await createNotification({
    recipientRole: ROLES.CUSTOMER,
    recipientId: feedback.customer,
    title: `${feedback.type === 'complaint' ? 'Complaint' : 'Feedback'} Update (${feedback.ticketId})`,
    message: adminResolutionNotes || `Status updated to '${status}'.`,
    type: 'feedback_update',
    relatedEntity: { entityType: 'Feedback', entityId: feedback._id },
  });

  return feedback;
}

// --- Broadcast Notifications ---
async function broadcastNotification({ targetRole, title, message, priority = 'normal' }) {
  let recipients = [];
  if (targetRole === 'customer' || targetRole === 'all') {
    const customers = await Customer.find({ isActive: true }).select('_id');
    recipients.push(...customers.map((c) => ({ recipientRole: 'customer', recipientId: c._id })));
  }
  if (targetRole === 'workshop' || targetRole === 'all') {
    const workshops = await Workshop.find({ isActive: true }).select('_id');
    recipients.push(...workshops.map((w) => ({ recipientRole: 'workshop', recipientId: w._id })));
  }

  const entries = recipients.map((r) => ({
    ...r,
    title,
    message,
    type: 'system_announcement',
    priority,
    channel: 'in_app',
  }));

  await createBulkNotifications(entries);
  return { sentCount: entries.length };
}

// --- Platform-Wide Analytics & Reports ---
async function getPlatformAnalytics() {
  const [
    customersTotal,
    workshopsByApproval,
    vehiclesByCategory,
    bookingsByStatus,
    openComplaintsCount,
    pendingClaimsCount,
    revenueStats,
  ] = await Promise.all([
    Customer.countDocuments({ isActive: true }),
    Workshop.aggregate([{ $group: { _id: '$approvalStatus', count: { $sum: 1 } } }]),
    Vehicle.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    Booking.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 }, gmv: { $sum: '$pricing.totalAmount' } } },
    ]),
    Feedback.countDocuments({ type: 'complaint', status: { $in: ['open', 'in_review'] } }),
    InsuranceClaim.countDocuments({ status: { $in: ['submitted', 'under_review'] } }),
    PaymentRecord.aggregate([
      { $match: { status: 'paid' } },
      { $group: { _id: null, totalPaid: { $sum: '$amount' }, transactions: { $sum: 1 } } },
    ]),
  ]);

  return {
    customersTotal,
    workshopsByApproval,
    vehiclesByCategory,
    bookingsByStatus,
    openComplaintsCount,
    pendingClaimsCount,
    revenue: revenueStats[0] || { totalPaid: 0, transactions: 0 },
  };
}

module.exports = {
  getAdminProfile,
  updateAdminProfile,
  listCustomers,
  updateCustomerStatus,
  listWorkshops,
  updateWorkshopApproval,
  listVehicles,
  getVehicleById,
  updateVehicleStatus,
  listCatalogServices,
  createCatalogService,
  updateCatalogService,
  deleteCatalogService,
  listAllBookings,
  getBookingById,
  adminUpdateBookingStatus,
  listClaims,
  reviewClaim,
  listRoadsideRequests,
  listResaleRequests,
  listFeedback,
  resolveFeedback,
  broadcastNotification,
  getPlatformAnalytics,
  getPlatformReportSummary,
};
