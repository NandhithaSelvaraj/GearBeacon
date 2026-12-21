'use strict';

const express = require('express');
const controller = require('../controllers/workshopAdmin.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize, requireApprovedWorkshop } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const { idParamSchema } = require('../validators/customer.validator');
const {
  updateWorkshopProfileSchema,
  upsertCapacitySchema,
  createSlotsSchema,
  createServiceSchema,
  updateServiceSchema,
  createPackageSchema,
  updatePackageSchema,
  updateBookingStatusSchema,
  createMechanicSchema,
  updateMechanicSchema,
  assignMechanicSchema,
  updateResaleInspectionSchema,
  updateAssignmentStatusSchema,
  updateRoadsideStatusSchema,
  respondFeedbackSchema,
} = require('../validators/workshopAdmin.validator');

const router = express.Router();

router.use(authenticate, authorize(ROLES.WORKSHOP));

// Allowed even while approvalStatus === 'pending'
router.get('/profile', controller.getProfile);
router.patch('/profile', validate({ body: updateWorkshopProfileSchema }), controller.updateProfile);
router.get('/notifications', controller.listNotifications);
router.patch('/notifications/read-all', controller.markAllNotificationsRead);
router.patch(
  '/notifications/:id/read',
  validate({ params: idParamSchema }),
  controller.markNotificationRead
);

// Operational routes require Overall Admin approval
router.use(requireApprovedWorkshop);

router.get('/dashboard', controller.getDashboard);

// Capacity & AI predictions
router.put('/capacity', validate({ body: upsertCapacitySchema }), controller.upsertCapacity);
router.get('/capacity', controller.listCapacity);
router.get('/capacity/history', controller.getCapacityHistory);
router.get('/capacity/ai-predictions', controller.getAiCapacityPrediction);

// Slots
router.post('/slots', validate({ body: createSlotsSchema }), controller.createSlots);
router.get('/slots', controller.listSlots);
router.delete('/slots/:id', validate({ params: idParamSchema }), controller.deactivateSlot);

// Services & Packages
router.get('/services', controller.listServices);
router.post('/services', validate({ body: createServiceSchema }), controller.createService);
router.patch(
  '/services/:id',
  validate({ params: idParamSchema, body: updateServiceSchema }),
  controller.updateService
);
router.delete('/services/:id', validate({ params: idParamSchema }), controller.deleteService);

router.get('/packages', controller.listPackages);
router.post('/packages', validate({ body: createPackageSchema }), controller.createPackage);
router.patch(
  '/packages/:id',
  validate({ params: idParamSchema, body: updatePackageSchema }),
  controller.updatePackage
);
router.delete('/packages/:id', validate({ params: idParamSchema }), controller.deactivatePackage);

// Bookings
router.get('/bookings', controller.listBookings);
router.get('/bookings/:id', validate({ params: idParamSchema }), controller.getBookingById);
router.patch(
  '/bookings/:id/status',
  validate({ params: idParamSchema, body: updateBookingStatusSchema }),
  controller.updateBookingStatus
);
router.post(
  '/bookings/:id/assign-mechanic',
  validate({ params: idParamSchema, body: assignMechanicSchema }),
  controller.assignMechanic
);

// Mechanics & Assignments
router.get('/mechanics', controller.listMechanics);
router.post('/mechanics', validate({ body: createMechanicSchema }), controller.createMechanic);
router.patch(
  '/mechanics/:id',
  validate({ params: idParamSchema, body: updateMechanicSchema }),
  controller.updateMechanic
);
router.delete('/mechanics/:id', validate({ params: idParamSchema }), controller.deactivateMechanic);
router.get('/assignments', controller.listAssignments);
router.patch(
  '/assignments/:id/status',
  validate({ params: idParamSchema, body: updateAssignmentStatusSchema }),
  controller.updateAssignmentStatus
);

// Roadside Assistance (assigned to this workshop)
router.get('/roadside', controller.listRoadside);
router.patch(
  '/roadside/:id/status',
  validate({ params: idParamSchema, body: updateRoadsideStatusSchema }),
  controller.updateRoadsideStatus
);

// Feedback & Customers
router.get('/feedback', controller.listFeedback);
router.patch(
  '/feedback/:id/respond',
  validate({ params: idParamSchema, body: respondFeedbackSchema }),
  controller.respondFeedback
);
router.get('/customers', controller.listCustomers);

// Resale Inspections
router.get('/resale-requests', controller.listResaleRequests);
router.patch(
  '/resale-requests/:id',
  validate({ params: idParamSchema, body: updateResaleInspectionSchema }),
  controller.updateResaleInspection
);

// Analytics & Reports
router.get('/analytics', controller.getAnalytics);

module.exports = router;
