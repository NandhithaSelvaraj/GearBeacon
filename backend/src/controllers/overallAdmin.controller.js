'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendPaginated } = require('../utils/response');
const { parsePagination } = require('../utils/pagination');
const { ROLES } = require('../config/constants');
const adminService = require('../services/overallAdmin.service');
const notificationService = require('../services/notification.service');

const getProfile = asyncHandler(async (req, res) => {
  const data = await adminService.getAdminProfile(req.user.id);
  return sendSuccess(res, { message: 'Admin profile fetched', data });
});

const updateProfile = asyncHandler(async (req, res) => {
  const data = await adminService.updateAdminProfile(req.user.id, req.body);
  return sendSuccess(res, { message: 'Admin profile updated', data });
});

const listCustomers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const isActive = req.query.isActive === undefined ? undefined : req.query.isActive === 'true';
  const { items, total } = await adminService.listCustomers({
    search: req.query.search,
    isActive,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Customers fetched', items, total, page, limit });
});

const updateCustomerStatus = asyncHandler(async (req, res) => {
  const data = await adminService.updateCustomerStatus(req.params.id, req.body);
  return sendSuccess(res, { message: 'Customer status updated', data });
});

const listWorkshops = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await adminService.listWorkshops({
    approvalStatus: req.query.approvalStatus,
    city: req.query.city,
    search: req.query.search,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Workshops fetched', items, total, page, limit });
});

const updateWorkshopApproval = asyncHandler(async (req, res) => {
  const data = await adminService.updateWorkshopApproval(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Workshop approval status updated', data });
});

const listVehicles = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await adminService.listVehicles({
    category: req.query.category,
    search: req.query.search,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Vehicles fetched', items, total, page, limit });
});

const getVehicleById = asyncHandler(async (req, res) => {
  const data = await adminService.getVehicleById(req.params.id);
  return sendSuccess(res, { message: 'Vehicle fetched', data });
});

const updateVehicleStatus = asyncHandler(async (req, res) => {
  const data = await adminService.updateVehicleStatus(req.params.id, req.body);
  return sendSuccess(res, { message: 'Vehicle status updated', data });
});

const listCatalogServices = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await adminService.listCatalogServices({
    category: req.query.category,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Catalog services fetched', items, total, page, limit });
});

const createCatalogService = asyncHandler(async (req, res) => {
  const data = await adminService.createCatalogService(req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Catalog service created', data });
});

const updateCatalogService = asyncHandler(async (req, res) => {
  const data = await adminService.updateCatalogService(req.params.id, req.body);
  return sendSuccess(res, { message: 'Catalog service updated', data });
});

const deleteCatalogService = asyncHandler(async (req, res) => {
  const data = await adminService.deleteCatalogService(req.params.id);
  return sendSuccess(res, { message: 'Catalog service deactivated', data });
});

const listAllBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await adminService.listAllBookings({
    status: req.query.status,
    workshopId: req.query.workshopId,
    date: req.query.date,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Bookings fetched', items, total, page, limit });
});

const getBookingById = asyncHandler(async (req, res) => {
  const data = await adminService.getBookingById(req.params.id);
  return sendSuccess(res, { message: 'Booking fetched', data });
});

const updateBookingStatus = asyncHandler(async (req, res) => {
  const data = await adminService.adminUpdateBookingStatus(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Booking status updated', data });
});

const listClaims = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await adminService.listClaims({
    status: req.query.status,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Insurance claims fetched', items, total, page, limit });
});

const reviewClaim = asyncHandler(async (req, res) => {
  const data = await adminService.reviewClaim(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Insurance claim reviewed', data });
});

const listRoadside = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await adminService.listRoadsideRequests({
    status: req.query.status,
    severity: req.query.severity,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Roadside requests fetched', items, total, page, limit });
});

const listResaleRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await adminService.listResaleRequests({
    status: req.query.status,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Resale requests fetched', items, total, page, limit });
});

const listFeedback = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await adminService.listFeedback({
    type: req.query.type,
    status: req.query.status,
    priority: req.query.priority,
    skip,
    limit,
  });
  return sendPaginated(res, { message: 'Feedback and complaints fetched', items, total, page, limit });
});

const resolveFeedback = asyncHandler(async (req, res) => {
  const data = await adminService.resolveFeedback(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { message: 'Feedback/complaint updated', data });
});

const broadcastNotification = asyncHandler(async (req, res) => {
  const data = await adminService.broadcastNotification(req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Broadcast notification sent', data });
});

const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const isRead = req.query.isRead === undefined ? undefined : req.query.isRead === 'true';
  const { items, total, unreadCount } = await notificationService.getNotificationsForRecipient({
    recipientRole: ROLES.ADMIN,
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
    recipientRole: ROLES.ADMIN,
    recipientId: req.user.id,
  });
  return sendSuccess(res, { message: 'Notification marked read', data });
});

const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllRead({
    recipientRole: ROLES.ADMIN,
    recipientId: req.user.id,
  });
  return sendSuccess(res, { message: 'All notifications marked read', data });
});

const getAnalytics = asyncHandler(async (_req, res) => {
  const data = await adminService.getPlatformAnalytics();
  return sendSuccess(res, { message: 'Platform analytics generated', data });
});

const getReportSummary = asyncHandler(async (req, res) => {
  const data = await adminService.getPlatformReportSummary({
    fromDate: req.query.fromDate,
    toDate: req.query.toDate,
  });
  return sendSuccess(res, { message: 'Platform report summary generated', data });
});

module.exports = {
  getProfile,
  updateProfile,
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
  updateBookingStatus,
  listClaims,
  reviewClaim,
  listRoadside,
  listResaleRequests,
  listFeedback,
  resolveFeedback,
  broadcastNotification,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getAnalytics,
  getReportSummary,
};
