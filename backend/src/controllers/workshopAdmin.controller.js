'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendPaginated } = require('../utils/response');
const { parsePagination } = require('../utils/pagination');
const { ROLES } = require('../config/constants');
const workshopAdminService = require('../services/workshopAdmin.service');
const notificationService = require('../services/notification.service');

const getProfile = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.getWorkshopProfile(req.user.id);
  return sendSuccess(res, { message: 'Workshop profile fetched', data });
});

const updateProfile = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.updateWorkshopProfile(req.user.id, req.body);
  return sendSuccess(res, { message: 'Workshop profile updated', data });
});

const getDashboard = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.getDashboard(req.user.id);
  return sendSuccess(res, { message: 'Workshop dashboard fetched', data });
});

const upsertCapacity = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.upsertCapacity(req.user.id, req.body);
  return sendSuccess(res, { message: 'Workshop capacity updated', data });
});

const listCapacity = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.listCapacity(req.user.id, req.query);
  return sendSuccess(res, { message: 'Capacity records fetched', data });
});

const getCapacityHistory = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.getCapacityHistory(req.user.id, {
    vehicleCategory: req.query.vehicleCategory,
    limit: Number.parseInt(req.query.limit, 10) || 60,
  });
  return sendSuccess(res, { message: 'Capacity usage history fetched', data });
});

const getAiCapacityPrediction = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.getAiCapacityPrediction(req.user.id, {
    vehicleCategory: req.query.vehicleCategory,
    horizonDays: Number.parseInt(req.query.horizonDays, 10) || 7,
  });
  return sendSuccess(res, { message: 'AI capacity prediction fetched', data });
});

const createSlots = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.createSlots(req.user.id, req.body.slots);
  return sendSuccess(res, { statusCode: 201, message: 'Availability slots saved', data });
});

const listSlots = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.listSlots(req.user.id, req.query);
  return sendSuccess(res, { message: 'Availability slots fetched', data });
});

const deactivateSlot = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.deactivateSlot(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Availability slot deactivated', data });
});

const listServices = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.listServices(req.user.id);
  return sendSuccess(res, { message: 'Workshop services fetched', data });
});

const createService = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.createService(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Service created', data });
});

const updateService = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.updateService(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Service updated', data });
});

const deleteService = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.deleteService(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Service deactivated', data });
});

const listPackages = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.listPackages(req.user.id);
  return sendSuccess(res, { message: 'Service packages fetched', data });
});

const createPackage = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.createPackage(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Service package created', data });
});

const updatePackage = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.updatePackage(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Service package updated', data });
});

const deactivatePackage = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.deactivatePackage(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Service package deactivated', data });
});

const listBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await workshopAdminService.listBookings(req.user.id, {
    status: req.query.status,
    date: req.query.date,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Workshop bookings fetched', items, total, page, limit });
});

const getBookingById = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.getBookingById(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Booking fetched', data });
});

const updateBookingStatus = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.updateWorkshopBookingStatus(
    req.user.id,
    req.params.id,
    req.body
  );
  return sendSuccess(res, { message: 'Booking status synchronized', data });
});

const listMechanics = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.listMechanics(req.user.id);
  return sendSuccess(res, { message: 'Mechanics fetched', data });
});

const createMechanic = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.createMechanic(req.user.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Mechanic added', data });
});

const updateMechanic = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.updateMechanic(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Mechanic updated', data });
});

const deactivateMechanic = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.deactivateMechanic(req.user.id, req.params.id);
  return sendSuccess(res, { message: 'Mechanic deactivated', data });
});

const assignMechanic = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.assignMechanicToBooking(
    req.user.id,
    req.params.id,
    req.body
  );
  return sendSuccess(res, { statusCode: 201, message: 'Mechanic assigned to booking', data });
});

const listAssignments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await workshopAdminService.listAssignments(req.user.id, {
    status: req.query.status,
    mechanicId: req.query.mechanicId,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Mechanic assignments fetched', items, total, page, limit });
});

const updateAssignmentStatus = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.updateAssignmentStatus(
    req.user.id,
    req.params.id,
    req.body
  );
  return sendSuccess(res, { message: 'Assignment status updated', data });
});

const listRoadside = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await workshopAdminService.listAssignedRoadside(req.user.id, {
    status: req.query.status,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Assigned roadside requests fetched', items, total, page, limit });
});

const updateRoadsideStatus = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.updateAssignedRoadsideStatus(
    req.user.id,
    req.params.id,
    req.body
  );
  return sendSuccess(res, { message: 'Roadside request status updated', data });
});

const listFeedback = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await workshopAdminService.listWorkshopFeedback(req.user.id, {
    type: req.query.type,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Workshop feedback fetched', items, total, page, limit });
});

const respondFeedback = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.respondToFeedback(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Feedback response saved', data });
});

const listCustomers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await workshopAdminService.listWorkshopCustomers(req.user.id, {
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Workshop customers fetched', items, total, page, limit });
});

const listResaleRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await workshopAdminService.listResaleRequests(req.user.id, {
    status: req.query.status,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Resale inspection requests fetched', items, total, page, limit });
});

const updateResaleInspection = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.updateResaleInspection(
    req.user.id,
    req.params.id,
    req.body
  );
  return sendSuccess(res, { message: 'Resale inspection updated', data });
});

const getAnalytics = asyncHandler(async (req, res) => {
  const data = await workshopAdminService.getAnalyticsReport(req.user.id, {
    fromDate: req.query.fromDate,
    toDate: req.query.toDate,
  });
  return sendSuccess(res, { message: 'Workshop analytics generated', data });
});

const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const isRead = req.query.isRead === undefined ? undefined : req.query.isRead === 'true';
  const { items, total, unreadCount } = await notificationService.getNotificationsForRecipient({
    recipientRole: ROLES.WORKSHOP,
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
    recipientRole: ROLES.WORKSHOP,
    recipientId: req.user.id,
  });
  return sendSuccess(res, { message: 'Notification marked read', data });
});

const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllRead({
    recipientRole: ROLES.WORKSHOP,
    recipientId: req.user.id,
  });
  return sendSuccess(res, { message: 'All notifications marked read', data });
});

module.exports = {
  getProfile,
  updateProfile,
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
  updateBookingStatus,
  listMechanics,
  createMechanic,
  updateMechanic,
  deactivateMechanic,
  assignMechanic,
  listAssignments,
  updateAssignmentStatus,
  listRoadside,
  updateRoadsideStatus,
  listFeedback,
  respondFeedback,
  listCustomers,
  listResaleRequests,
  updateResaleInspection,
  getAnalytics,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
