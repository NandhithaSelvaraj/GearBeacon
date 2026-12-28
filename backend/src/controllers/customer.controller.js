'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendPaginated } = require('../utils/response');
const { parsePagination } = require('../utils/pagination');
const { ROLES } = require('../config/constants');
const customerService = require('../services/customer.service');
const bookingService = require('../services/booking.service');
const notificationService = require('../services/notification.service');

// Profile
const getProfile = asyncHandler(async (req, res) => {
  const data = await customerService.getProfile(req.user.id);
  return sendSuccess(res, { message: 'Profile fetched', data });
});

const updateProfile = asyncHandler(async (req, res) => {
  const data = await customerService.updateProfile(req.user.id, req.body);
  return sendSuccess(res, { message: 'Profile updated', data });
});

// Vehicles
const listVehicles = asyncHandler(async (req, res) => {
  const data = await customerService.listVehicles(req.user.id);
  return sendSuccess(res, { message: 'Vehicles fetched', data });
});

const createVehicle = asyncHandler(async (req, res) => {
  const data = await customerService.createVehicle(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Vehicle added', data });
});

const getVehicle = asyncHandler(async (req, res) => {
  const data = await customerService.getVehicleById(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Vehicle fetched', data });
});

const updateVehicle = asyncHandler(async (req, res) => {
  const data = await customerService.updateVehicle(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Vehicle updated', data });
});

const deleteVehicle = asyncHandler(async (req, res) => {
  const data = await customerService.deleteVehicle(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Vehicle deleted', data });
});

// Service Requests & Bookings
const listRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await customerService.listCustomerRequests(req.user.id, {
    skip,
    limit,
    status: req.query.status,
  });
  return sendPaginated(res, { message: 'Service requests fetched', items, total, page, limit });
});

const getRequestById = asyncHandler(async (req, res) => {
  const data = await customerService.getCustomerRequestById(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Service request fetched', data });
});

const cancelRequest = asyncHandler(async (req, res) => {
  const data = await customerService.cancelCustomerRequest(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Service request cancelled', data });
});

const listBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await customerService.listBookings(req.user.id, {
    skip,
    limit,
    status: req.query.status,
  });
  return sendPaginated(res, { message: 'Bookings fetched', items, total, page, limit });
});

const getBookingById = asyncHandler(async (req, res) => {
  const data = await customerService.getBookingById(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Booking fetched', data });
});

const getBookingTracking = asyncHandler(async (req, res) => {
  const data = await customerService.getBookingTracking(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Booking tracking fetched', data });
});

const cancelBooking = asyncHandler(async (req, res) => {
  const data = await bookingService.updateBookingStatus({
    bookingId: req.params.id,
    actorRole: ROLES.CUSTOMER,
    actorId: req.user.id,
    customerId: req.user.id,
    newStatus: 'cancelled',
    cancellationReason: req.body.cancellationReason,
    note: req.body.cancellationReason,
  });
  return sendSuccess(res, { message: 'Booking cancelled and capacity released', data });
});

// Roadside Assistance
const createRoadside = asyncHandler(async (req, res) => {
  const data = await customerService.createRoadsideRequest(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Roadside assistance requested', data });
});

const listRoadside = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await customerService.listRoadsideRequests(req.user.id, { skip, limit });
  return sendPaginated(res, { message: 'Roadside requests fetched', items, total, page, limit });
});

const getRoadsideById = asyncHandler(async (req, res) => {
  const data = await customerService.getRoadsideRequestById(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Roadside request fetched', data });
});

const cancelRoadside = asyncHandler(async (req, res) => {
  const data = await customerService.cancelRoadsideRequest(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Roadside request cancelled', data });
});

// Service History
const listServiceHistory = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await customerService.listServiceHistory(req.user.id, {
    vehicleId: req.query.vehicleId,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Service history fetched', items, total, page, limit });
});

// Insurance & Warranty
const listInsurances = asyncHandler(async (req, res) => {
  const data = await customerService.listInsurances(req.user.id, req.query.vehicleId);
  return sendSuccess(res, { message: 'Insurance policies fetched', data });
});

const createInsurance = asyncHandler(async (req, res) => {
  const data = await customerService.createInsurance(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Insurance policy added', data });
});

const updateInsurance = asyncHandler(async (req, res) => {
  const data = await customerService.updateInsurance(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Insurance policy updated', data });
});

const deleteInsurance = asyncHandler(async (req, res) => {
  const data = await customerService.deleteInsurance(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Insurance policy deleted', data });
});

const listWarranties = asyncHandler(async (req, res) => {
  const data = await customerService.listWarranties(req.user.id, req.query.vehicleId);
  return sendSuccess(res, { message: 'Warranties fetched', data });
});

const createWarranty = asyncHandler(async (req, res) => {
  const data = await customerService.createWarranty(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Warranty added', data });
});

const updateWarranty = asyncHandler(async (req, res) => {
  const data = await customerService.updateWarranty(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Warranty updated', data });
});

const deleteWarranty = asyncHandler(async (req, res) => {
  const data = await customerService.deleteWarranty(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Warranty deleted', data });
});

// Insurance Claims
const createClaim = asyncHandler(async (req, res) => {
  const data = await customerService.createInsuranceClaim(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Insurance claim submitted', data });
});

const listClaims = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await customerService.listInsuranceClaims(req.user.id, { skip, limit });
  return sendPaginated(res, { message: 'Insurance claims fetched', items, total, page, limit });
});

const getClaimById = asyncHandler(async (req, res) => {
  const data = await customerService.getInsuranceClaimById(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Insurance claim fetched', data });
});

const cancelClaim = asyncHandler(async (req, res) => {
  const data = await customerService.cancelInsuranceClaim(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Insurance claim cancelled', data });
});

// Resale Requests
const createResale = asyncHandler(async (req, res) => {
  const data = await customerService.createResaleRequest(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Resale evaluation request created', data });
});

const listResales = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await customerService.listResaleRequests(req.user.id, { skip, limit });
  return sendPaginated(res, { message: 'Resale requests fetched', items, total, page, limit });
});

const getResaleById = asyncHandler(async (req, res) => {
  const data = await customerService.getResaleRequestById(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Resale request fetched', data });
});

const respondResaleOffer = asyncHandler(async (req, res) => {
  const data = await customerService.respondToResaleOffer(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Resale offer response recorded', data });
});

const cancelResale = asyncHandler(async (req, res) => {
  const data = await customerService.cancelResaleRequest(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Resale request cancelled', data });
});

const estimateResale = asyncHandler(async (req, res) => {
  const data = await customerService.requestAiResaleEstimate(req.user.id, req.params.id, req.body || {});
  return sendSuccess(res, { message: 'AI resale estimate retrieved', data });
});

const predictVehicleMaintenance = asyncHandler(async (req, res) => {
  const data = await customerService.requestPredictiveMaintenance(req.user.id, req.params.id, req.body || {});
  return sendSuccess(res, { message: 'AI predictive maintenance evaluation retrieved', data });
});

// Feedback & Complaints
const submitFeedback = asyncHandler(async (req, res) => {
  const data = await customerService.submitFeedback(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Feedback submitted', data });
});

const listFeedback = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await customerService.listMyFeedback(req.user.id, { skip, limit });
  return sendPaginated(res, { message: 'Feedback history fetched', items, total, page, limit });
});

// Payments
const recordPayment = asyncHandler(async (req, res) => {
  const data = await customerService.recordPayment(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Payment record created', data });
});

const listPayments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await customerService.listPayments(req.user.id, {
    skip,
    limit,
    status: req.query.status,
  });
  return sendPaginated(res, { message: 'Payments fetched', items, total, page, limit });
});

// Notifications
const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const isRead = req.query.isRead === undefined ? undefined : req.query.isRead === 'true';
  const { items, total, unreadCount } = await notificationService.getNotificationsForRecipient({
    recipientRole: ROLES.CUSTOMER,
    recipientId: req.user.id,
    skip,
    limit,
    isRead,
  });
  return sendPaginated(res, {
    message: 'Notifications fetched',
    items,
    total,
    page,
    limit,
    extraMeta: { unreadCount },
  });
});

const markNotificationRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markNotificationRead({
    notificationId: req.params.id,
    recipientRole: ROLES.CUSTOMER,
    recipientId: req.user.id,
  });
  return sendSuccess(res, { message: 'Notification marked read', data });
});

const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllRead({
    recipientRole: ROLES.CUSTOMER,
    recipientId: req.user.id,
  });
  return sendSuccess(res, { message: 'All notifications marked read', data });
});

// Chatbot
const chatbotQuery = asyncHandler(async (req, res) => {
  const data = await customerService.askSupportChatbot(req.user.id, req.body);
  return sendSuccess(res, { message: 'Chatbot response received', data });
});

module.exports = {
  getProfile,
  updateProfile,
  listVehicles,
  createVehicle,
  getVehicle,
  updateVehicle,
  deleteVehicle,
  listRequests,
  getRequestById,
  cancelRequest,
  listBookings,
  getBookingById,
  getBookingTracking,
  cancelBooking,
  createRoadside,
  listRoadside,
  getRoadsideById,
  cancelRoadside,
  listServiceHistory,
  listInsurances,
  createInsurance,
  updateInsurance,
  deleteInsurance,
  listWarranties,
  createWarranty,
  updateWarranty,
  deleteWarranty,
  createClaim,
  listClaims,
  getClaimById,
  cancelClaim,
  createResale,
  listResales,
  getResaleById,
  respondResaleOffer,
  cancelResale,
  estimateResale,
  predictVehicleMaintenance,
  submitFeedback,
  listFeedback,
  recordPayment,
  listPayments,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  chatbotQuery,
};
