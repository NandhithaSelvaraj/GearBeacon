'use strict';

const express = require('express');
const controller = require('../controllers/customer.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const {
  idParamSchema,
  updateCustomerProfileSchema,
  createVehicleSchema,
  updateVehicleSchema,
  roadsideRequestSchema,
  createInsuranceSchema,
  updateInsuranceSchema,
  createWarrantySchema,
  updateWarrantySchema,
  createClaimSchema,
  createResaleSchema,
  feedbackSchema,
  paymentRecordSchema,
  chatbotQuerySchema,
  cancelBookingSchema,
  respondResaleOfferSchema,
  resaleEstimateSchema,
  maintenancePredictionSchema,
} = require('../validators/customer.validator');

const router = express.Router();

// All Customer routes require authenticated customer role
router.use(authenticate, authorize(ROLES.CUSTOMER));

// Profile
router.get('/profile', controller.getProfile);
router.patch('/profile', validate({ body: updateCustomerProfileSchema }), controller.updateProfile);

// Vehicles
router.get('/vehicles', controller.listVehicles);
router.post('/vehicles', validate({ body: createVehicleSchema }), controller.createVehicle);
router.get('/vehicles/:id', validate({ params: idParamSchema }), controller.getVehicle);
router.patch(
  '/vehicles/:id',
  validate({ params: idParamSchema, body: updateVehicleSchema }),
  controller.updateVehicle
);
router.delete('/vehicles/:id', validate({ params: idParamSchema }), controller.deleteVehicle);
router.post(
  '/vehicles/:id/maintenance-prediction',
  validate({ params: idParamSchema, body: maintenancePredictionSchema }),
  controller.predictVehicleMaintenance
);

// Service Requests & Bookings
router.get('/requests', controller.listRequests);
router.get('/requests/:id', validate({ params: idParamSchema }), controller.getRequestById);
router.patch('/requests/:id/cancel', validate({ params: idParamSchema }), controller.cancelRequest);
router.get('/bookings', controller.listBookings);
router.get('/bookings/:id', validate({ params: idParamSchema }), controller.getBookingById);
router.get('/bookings/:id/tracking', validate({ params: idParamSchema }), controller.getBookingTracking);
router.patch(
  '/bookings/:id/cancel',
  validate({ params: idParamSchema, body: cancelBookingSchema }),
  controller.cancelBooking
);

// Roadside Assistance
router.post('/roadside', validate({ body: roadsideRequestSchema }), controller.createRoadside);
router.get('/roadside', controller.listRoadside);
router.get('/roadside/:id', validate({ params: idParamSchema }), controller.getRoadsideById);
router.patch('/roadside/:id/cancel', validate({ params: idParamSchema }), controller.cancelRoadside);

// Service History
router.get('/service-history', controller.listServiceHistory);

// Insurance & Warranty
router.get('/insurance', controller.listInsurances);
router.post('/insurance', validate({ body: createInsuranceSchema }), controller.createInsurance);
router.patch(
  '/insurance/:id',
  validate({ params: idParamSchema, body: updateInsuranceSchema }),
  controller.updateInsurance
);
router.delete('/insurance/:id', validate({ params: idParamSchema }), controller.deleteInsurance);
router.get('/warranties', controller.listWarranties);
router.post('/warranties', validate({ body: createWarrantySchema }), controller.createWarranty);
router.patch(
  '/warranties/:id',
  validate({ params: idParamSchema, body: updateWarrantySchema }),
  controller.updateWarranty
);
router.delete('/warranties/:id', validate({ params: idParamSchema }), controller.deleteWarranty);

// Insurance Claims
router.post('/claims', validate({ body: createClaimSchema }), controller.createClaim);
router.get('/claims', controller.listClaims);
router.get('/claims/:id', validate({ params: idParamSchema }), controller.getClaimById);
router.patch('/claims/:id/cancel', validate({ params: idParamSchema }), controller.cancelClaim);

// Resale Evaluation Requests
router.post('/resale-requests', validate({ body: createResaleSchema }), controller.createResale);
router.get('/resale-requests', controller.listResales);
router.get('/resale-requests/:id', validate({ params: idParamSchema }), controller.getResaleById);
router.patch(
  '/resale-requests/:id/respond',
  validate({ params: idParamSchema, body: respondResaleOfferSchema }),
  controller.respondResaleOffer
);
router.patch('/resale-requests/:id/cancel', validate({ params: idParamSchema }), controller.cancelResale);
router.post(
  '/resale-requests/:id/ai-estimate',
  validate({ params: idParamSchema, body: resaleEstimateSchema }),
  controller.estimateResale
);

// Feedback & Complaints
router.post('/feedback', validate({ body: feedbackSchema }), controller.submitFeedback);
router.get('/feedback', controller.listFeedback);

// Payments
router.get('/payments', controller.listPayments);
router.post('/payments', validate({ body: paymentRecordSchema }), controller.recordPayment);

// Notifications (static route registered before parameterized route)
router.get('/notifications', controller.listNotifications);
router.patch('/notifications/read-all', controller.markAllNotificationsRead);
router.patch(
  '/notifications/:id/read',
  validate({ params: idParamSchema }),
  controller.markNotificationRead
);

// AI Support Chatbot Proxy
router.post('/chatbot/query', validate({ body: chatbotQuerySchema }), controller.chatbotQuery);

module.exports = router;
