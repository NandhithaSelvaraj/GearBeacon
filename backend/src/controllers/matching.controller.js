'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const matchingService = require('../services/matching.service');
const bookingService = require('../services/booking.service');
const { AvailabilitySlot, WorkshopCapacity, Service } = require('../models');
const ApiError = require('../utils/ApiError');

const createMatchRequest = asyncHandler(async (req, res) => {
  const data = await matchingService.createCustomerRequestAndMatch({
    customerId: req.user.id,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Service request created and workshops matched',
    data,
  });
});

const discoverWorkshops = asyncHandler(async (req, res) => {
  const data = await matchingService.discoverAndMatchWorkshops(req.body);
  return sendSuccess(res, {
    message: 'Matching workshops discovered',
    data,
  });
});

const compareWorkshops = asyncHandler(async (req, res) => {
  const data = await matchingService.compareWorkshops(req.body);
  return sendSuccess(res, {
    message: 'Workshop comparison generated',
    data,
  });
});

const getWorkshopSlots = asyncHandler(async (req, res) => {
  const { date, vehicleCategory } = req.query;
  const filter = {
    workshop: req.params.id,
    isActive: true,
    $expr: { $lt: ['$bookedCount', '$maxCapacity'] },
  };
  if (date) filter.date = date;
  if (vehicleCategory) filter.vehicleCategory = vehicleCategory;

  const [slots, capacity] = await Promise.all([
    AvailabilitySlot.find(filter).sort({ date: 1, startTime: 1 }),
    date
      ? WorkshopCapacity.find({
          workshop: req.params.id,
          date,
          ...(vehicleCategory ? { vehicleCategory } : {}),
        })
      : Promise.resolve([]),
  ]);

  return sendSuccess(res, {
    message: 'Available slots fetched',
    data: { slots, capacity },
  });
});

const verifySlotAvailability = asyncHandler(async (req, res) => {
  const slot = await AvailabilitySlot.findById(req.params.id);
  if (!slot) throw ApiError.notFound('Booking slot not found', 'SLOT_NOT_FOUND');

  const capacity = await WorkshopCapacity.findOne({
    workshop: slot.workshop,
    date: slot.date,
    vehicleCategory: slot.vehicleCategory,
  });

  const slotHasSpace = slot.isActive && slot.bookedCount < slot.maxCapacity;
  const capacityHasSpace = capacity
    ? capacity.isOpen && capacity.bookedCount + (capacity.reservedWalkInCount || 0) < capacity.totalCapacity
    : true;

  return sendSuccess(res, {
    message: 'Slot availability checked',
    data: {
      slotId: slot._id,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      slotRemaining: Math.max(0, slot.maxCapacity - slot.bookedCount),
      isAvailable: slotHasSpace && capacityHasSpace,
      capacityOpen: capacity ? capacity.isOpen : true,
    },
  });
});

const listCatalogServices = asyncHandler(async (req, res) => {
  const filter = { isPlatformTemplate: true, isActive: true };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.vehicleCategory) filter.vehicleCategories = req.query.vehicleCategory;
  const data = await Service.find(filter).sort({ category: 1, name: 1 });
  return sendSuccess(res, { message: 'Service catalog fetched', data });
});

const getWorkshopDetail = asyncHandler(async (req, res) => {
  const data = await matchingService.getPublicWorkshopDetail(req.params.id);
  return sendSuccess(res, {
    message: 'Workshop details fetched',
    data,
  });
});

const getRequestAlternatives = asyncHandler(async (req, res) => {
  const limit = Math.min(20, Math.max(1, Number.parseInt(req.query.limit, 10) || 5));
  const data = await matchingService.getAlternativeWorkshopsForRequest({
    customerId: req.user.id,
    requestId: req.params.id,
    excludeWorkshopId: req.query.excludeWorkshopId || null,
    limit,
  });
  return sendSuccess(res, {
    message: 'Alternative workshop recommendations fetched',
    data,
  });
});

const createBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.createBooking({
    customerId: req.user.id,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Booking confirmed successfully',
    data: booking,
  });
});

module.exports = {
  createMatchRequest,
  discoverWorkshops,
  compareWorkshops,
  getWorkshopDetail,
  getWorkshopSlots,
  verifySlotAvailability,
  getRequestAlternatives,
  listCatalogServices,
  createBooking,
};
