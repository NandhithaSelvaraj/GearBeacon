'use strict';

const express = require('express');
const controller = require('../controllers/matching.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize, optionalAuthenticate } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const { idParamSchema } = require('../validators/customer.validator');
const {
  createMatchRequestSchema,
  discoverWorkshopsSchema,
  compareWorkshopsSchema,
  createBookingSchema,
} = require('../validators/matching.validator');

const router = express.Router();

// Public / optional-auth discovery endpoints
router.get('/services/catalog', optionalAuthenticate, controller.listCatalogServices);
router.post(
  '/workshops/discover',
  optionalAuthenticate,
  validate({ body: discoverWorkshopsSchema }),
  controller.discoverWorkshops
);
router.post(
  '/workshops/compare',
  optionalAuthenticate,
  validate({ body: compareWorkshopsSchema }),
  controller.compareWorkshops
);
router.get(
  '/workshops/:id',
  optionalAuthenticate,
  validate({ params: idParamSchema }),
  controller.getWorkshopDetail
);
router.get(
  '/workshops/:id/slots',
  optionalAuthenticate,
  validate({ params: idParamSchema }),
  controller.getWorkshopSlots
);
router.get(
  '/slots/:id/availability',
  optionalAuthenticate,
  validate({ params: idParamSchema }),
  controller.verifySlotAvailability
);

// Customer-authenticated request matching & booking confirmation
router.post(
  '/requests',
  authenticate,
  authorize(ROLES.CUSTOMER),
  validate({ body: createMatchRequestSchema }),
  controller.createMatchRequest
);
router.get(
  '/requests/:id/alternatives',
  authenticate,
  authorize(ROLES.CUSTOMER),
  validate({ params: idParamSchema }),
  controller.getRequestAlternatives
);
router.post(
  '/bookings',
  authenticate,
  authorize(ROLES.CUSTOMER),
  validate({ body: createBookingSchema }),
  controller.createBooking
);

module.exports = router;
