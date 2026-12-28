'use strict';

const express = require('express');
const controller = require('../controllers/overallAdmin.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize, requireAdminPermission } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const { idParamSchema } = require('../validators/customer.validator');
const {
  updateAdminProfileSchema,
  updateCustomerStatusSchema,
  updateWorkshopApprovalSchema,
  createCatalogServiceSchema,
  updateCatalogServiceSchema,
  resolveFeedbackSchema,
  broadcastNotificationSchema,
  updateVehicleStatusSchema,
  adminUpdateBookingStatusSchema,
  reviewClaimSchema,
} = require('../validators/overallAdmin.validator');

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN));

// Profile & Notifications
router.get('/profile', controller.getProfile);
router.patch('/profile', validate({ body: updateAdminProfileSchema }), controller.updateProfile);
router.get('/notifications', controller.listNotifications);
router.patch('/notifications/read-all', controller.markAllNotificationsRead);
router.patch(
  '/notifications/:id/read',
  validate({ params: idParamSchema }),
  controller.markNotificationRead
);
router.post(
  '/notifications/broadcast',
  validate({ body: broadcastNotificationSchema }),
  controller.broadcastNotification
);

// Customers
router.get('/customers', controller.listCustomers);
router.patch(
  '/customers/:id/status',
  requireAdminPermission('manage:customers'),
  validate({ params: idParamSchema, body: updateCustomerStatusSchema }),
  controller.updateCustomerStatus
);

// Workshops & Approvals
router.get('/workshops', controller.listWorkshops);
router.patch(
  '/workshops/:id/approval',
  requireAdminPermission('manage:workshops'),
  validate({ params: idParamSchema, body: updateWorkshopApprovalSchema }),
  controller.updateWorkshopApproval
);

// Vehicles
router.get('/vehicles', controller.listVehicles);
router.get('/vehicles/:id', validate({ params: idParamSchema }), controller.getVehicleById);
router.patch(
  '/vehicles/:id/status',
  requireAdminPermission('manage:customers'),
  validate({ params: idParamSchema, body: updateVehicleStatusSchema }),
  controller.updateVehicleStatus
);

// Platform Service Catalog
router.get('/services', controller.listCatalogServices);
router.post(
  '/services',
  requireAdminPermission('manage:services'),
  validate({ body: createCatalogServiceSchema }),
  controller.createCatalogService
);
router.patch(
  '/services/:id',
  requireAdminPermission('manage:services'),
  validate({ params: idParamSchema, body: updateCatalogServiceSchema }),
  controller.updateCatalogService
);
router.delete(
  '/services/:id',
  requireAdminPermission('manage:services'),
  validate({ params: idParamSchema }),
  controller.deleteCatalogService
);

// Bookings Monitoring & Admin Override
router.get('/bookings', controller.listAllBookings);
router.get('/bookings/:id', validate({ params: idParamSchema }), controller.getBookingById);
router.patch(
  '/bookings/:id/status',
  requireAdminPermission('manage:bookings'),
  validate({ params: idParamSchema, body: adminUpdateBookingStatusSchema }),
  controller.updateBookingStatus
);

// Claims, Roadside & Resale Oversight
router.get('/claims', controller.listClaims);
router.patch(
  '/claims/:id/review',
  requireAdminPermission('manage:bookings'),
  validate({ params: idParamSchema, body: reviewClaimSchema }),
  controller.reviewClaim
);
router.get('/roadside', controller.listRoadside);
router.get('/resale-requests', controller.listResaleRequests);

// Feedback & Complaints
router.get('/feedback', controller.listFeedback);
router.patch(
  '/feedback/:id',
  requireAdminPermission('manage:feedback'),
  validate({ params: idParamSchema, body: resolveFeedbackSchema }),
  controller.resolveFeedback
);

// Platform-Wide Analytics & Reports
router.get('/analytics', controller.getAnalytics);
router.get('/reports/summary', controller.getReportSummary);

module.exports = router;
