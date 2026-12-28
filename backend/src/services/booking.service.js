'use strict';

const {
  Booking,
  Workshop,
  Vehicle,
  Service,
  ServicePackage,
  AvailabilitySlot,
  WorkshopCapacity,
  CustomerRequest,
  ServiceHistory,
} = require('../models');
const {
  BOOKING_TRANSITIONS,
  ACTIVE_BOOKING_STATUSES,
  ROLES,
} = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { generateBookingId } = require('../utils/idGenerator');
const { withTransaction } = require('../utils/transactions');
const { createNotification } = require('./notification.service');

const STATUS_PROGRESS_MAP = {
  pending: 5,
  confirmed: 15,
  checked_in: 30,
  in_progress: 55,
  awaiting_parts: 50,
  quality_check: 85,
  ready_for_pickup: 95,
  completed: 100,
  cancelled: 0,
  rejected: 0,
};

async function ensureDailyCapacityDoc(workshop, date, vehicleCategory, session) {
  const defaultCap = workshop.defaultCapacityByCategory?.[vehicleCategory] || 0;
  let cap = await WorkshopCapacity.findOne({ workshop: workshop._id, date, vehicleCategory }).session(
    session || null
  );

  if (!cap && defaultCap > 0) {
    const payload = {
      workshop: workshop._id,
      date,
      vehicleCategory,
      totalCapacity: defaultCap,
      bookedCount: 0,
      isOpen: true,
    };
    if (session) {
      [cap] = await WorkshopCapacity.create([payload], { session });
    } else {
      cap = await WorkshopCapacity.create(payload);
    }
  }
  return cap;
}

/**
 * Releases slot and daily capacity atomically (idempotent via booking.isCapacityReleased).
 */
async function releaseBookingCapacity(booking, reason, session = null) {
  if (booking.isCapacityReleased) return;

  await AvailabilitySlot.findOneAndUpdate(
    { _id: booking.slot, bookedCount: { $gt: 0 } },
    { $inc: { bookedCount: -1 } },
    { session: session || undefined }
  );

  const cap = await WorkshopCapacity.findOneAndUpdate(
    {
      workshop: booking.workshop,
      date: booking.scheduledDate,
      vehicleCategory: booking.vehicleCategory,
      bookedCount: { $gt: 0 },
    },
    { $inc: { bookedCount: -1 } },
    { new: true, session: session || undefined }
  );

  if (cap) {
    const util = cap.totalCapacity > 0
      ? Number((((cap.bookedCount + (cap.reservedWalkInCount || 0)) / cap.totalCapacity) * 100).toFixed(2))
      : 0;
    cap.usageHistory.push({
      recordedAt: new Date(),
      totalCapacity: cap.totalCapacity,
      bookedCount: cap.bookedCount,
      utilizationPercent: Math.min(100, util),
      reason,
    });
    await cap.save({ session: session || undefined });
  }

  booking.isCapacityReleased = true;
}

/**
 * Creates a confirmed booking with strict validation, atomic slot & capacity reservation,
 * double-booking prevention, unique booking ID generation, and bi-directional notifications.
 */
async function createBooking({ customerId, payload }) {
  const [vehicle, workshop] = await Promise.all([
    Vehicle.findOne({ _id: payload.vehicleId, customer: customerId, isActive: true }),
    Workshop.findOne({ _id: payload.workshopId, isActive: true }),
  ]);

  if (!vehicle) {
    throw ApiError.notFound('Vehicle not found or does not belong to customer', 'VEHICLE_NOT_FOUND');
  }
  if (!workshop) {
    throw ApiError.notFound('Workshop not found', 'WORKSHOP_NOT_FOUND');
  }
  if (workshop.approvalStatus !== 'approved') {
    throw ApiError.forbidden(
      'Selected workshop is not approved to accept bookings',
      'WORKSHOP_NOT_APPROVED'
    );
  }
  if (!workshop.supportedVehicleCategories.includes(vehicle.category)) {
    throw ApiError.badRequest(
      `Workshop does not support '${vehicle.category}' vehicles`,
      null,
      'VEHICLE_CATEGORY_UNSUPPORTED'
    );
  }

  const servicePreference = payload.servicePreference || 'walk_in';
  if (!workshop.serviceModes.includes(servicePreference)) {
    throw ApiError.badRequest(
      `Workshop does not support '${servicePreference}' service mode`,
      null,
      'SERVICE_MODE_UNSUPPORTED'
    );
  }

  // Validate services and/or package belong to workshop and are active
  let bookingServices = [];
  let subtotal = 0;
  let packageDoc = null;

  if (payload.servicePackageId) {
    packageDoc = await ServicePackage.findOne({
      _id: payload.servicePackageId,
      workshop: workshop._id,
      vehicleCategory: vehicle.category,
      isActive: true,
    }).populate('services');

    if (!packageDoc) {
      throw ApiError.notFound(
        'Selected service package is not available at this workshop for this vehicle category',
        'PACKAGE_NOT_FOUND'
      );
    }

    bookingServices = packageDoc.services.map((s) => ({
      service: s._id,
      name: s.name,
      price: s.basePrice,
      estimatedDurationMinutes: s.estimatedDurationMinutes,
    }));
    subtotal = packageDoc.packagePrice;
  } else if (Array.isArray(payload.serviceIds) && payload.serviceIds.length > 0) {
    const services = await Service.find({
      _id: { $in: payload.serviceIds },
      workshop: workshop._id,
      isActive: true,
      vehicleCategories: vehicle.category,
    });

    if (services.length !== payload.serviceIds.length) {
      throw ApiError.badRequest(
        'One or more requested services are unavailable at this workshop for this vehicle category',
        null,
        'SERVICE_UNAVAILABLE'
      );
    }

    bookingServices = services.map((s) => ({
      service: s._id,
      name: s.name,
      price: s.basePrice,
      estimatedDurationMinutes: s.estimatedDurationMinutes,
    }));
    subtotal = services.reduce((sum, s) => sum + s.basePrice, 0);
  } else {
    throw ApiError.badRequest('Either serviceIds or servicePackageId is required', null, 'SERVICES_REQUIRED');
  }

  const serviceModeFee =
    servicePreference === 'pickup_drop'
      ? workshop.pickupCharge || 0
      : servicePreference === 'doorstep'
        ? workshop.doorstepCharge || 0
        : 0;
  const totalAmount = Number((subtotal + serviceModeFee).toFixed(2));

  // Execute atomic reservation & booking creation inside transaction (with standalone fallback)
  let slotReservedId = null;
  let capReservedId = null;

  const { result: booking } = await withTransaction(async (session) => {
    const sessionOpts = session ? { session } : {};

    // 1. Validate optional customerRequestId ownership and state
    if (payload.customerRequestId) {
      const linkedRequest = await CustomerRequest.findOne({
        _id: payload.customerRequestId,
        customer: customerId,
      }).session(session || null);
      if (!linkedRequest) {
        throw ApiError.notFound('Referenced customer service request not found', 'REQUEST_NOT_FOUND');
      }
      if (!['open', 'matched'].includes(linkedRequest.status)) {
        throw ApiError.conflict(
          `Cannot create booking from a service request with status '${linkedRequest.status}'`,
          'REQUEST_NOT_BOOKABLE'
        );
      }
    }

    // 2. Check duplicate active booking for same customer, vehicle, slot
    const existingDuplicate = await Booking.findOne({
      customer: customerId,
      vehicle: vehicle._id,
      slot: payload.slotId,
      status: { $in: ACTIVE_BOOKING_STATUSES },
    }).session(session || null);

    if (existingDuplicate) {
      throw ApiError.conflict(
        'An active booking already exists for this vehicle and time slot',
        'DUPLICATE_BOOKING'
      );
    }

    // 2. Atomically recheck & reserve slot capacity
    const slot = await AvailabilitySlot.findOneAndUpdate(
      {
        _id: payload.slotId,
        workshop: workshop._id,
        vehicleCategory: vehicle.category,
        isActive: true,
        $expr: { $lt: ['$bookedCount', '$maxCapacity'] },
      },
      { $inc: { bookedCount: 1 } },
      { new: true, ...sessionOpts }
    );

    if (!slot) {
      throw ApiError.conflict(
        'Selected booking slot is full or unavailable. Please pick another slot or alternative workshop.',
        'SLOT_UNAVAILABLE'
      );
    }
    slotReservedId = slot._id;

    try {
      // 3. Ensure & atomically reserve daily workshop capacity
      const capDoc = await ensureDailyCapacityDoc(workshop, slot.date, vehicle.category, session);
      if (!capDoc || !capDoc.isOpen) {
        throw ApiError.conflict(
          'Workshop is closed or has no available capacity for this date and vehicle category',
          'CAPACITY_UNAVAILABLE'
        );
      }

      const updatedCap = await WorkshopCapacity.findOneAndUpdate(
        {
          _id: capDoc._id,
          isOpen: true,
          $expr: {
            $lt: [
              { $add: ['$bookedCount', '$reservedWalkInCount'] },
              '$totalCapacity',
            ],
          },
        },
        { $inc: { bookedCount: 1 } },
        { new: true, ...sessionOpts }
      );

      if (!updatedCap) {
        throw ApiError.conflict(
          'Workshop daily capacity has been reached. Please choose another date or alternative workshop.',
          'CAPACITY_EXCEEDED'
        );
      }
      capReservedId = updatedCap._id;

      const util =
        updatedCap.totalCapacity > 0
          ? Number(
              (
                ((updatedCap.bookedCount + (updatedCap.reservedWalkInCount || 0)) /
                  updatedCap.totalCapacity) *
                100
              ).toFixed(2)
            )
          : 0;
      updatedCap.usageHistory.push({
        recordedAt: new Date(),
        totalCapacity: updatedCap.totalCapacity,
        bookedCount: updatedCap.bookedCount,
        utilizationPercent: Math.min(100, util),
        reason: 'booking_confirmed',
      });
      await updatedCap.save(sessionOpts);

      // 4. Create booking with unique bookingId
      const bookingData = {
        bookingId: generateBookingId(),
        customer: customerId,
        workshop: workshop._id,
        vehicle: vehicle._id,
        vehicleCategory: vehicle.category,
        customerRequest: payload.customerRequestId || undefined,
        slot: slot._id,
        scheduledDate: slot.date,
        scheduledStartTime: slot.startTime,
        scheduledEndTime: slot.endTime,
        services: bookingServices,
        servicePackage: packageDoc ? packageDoc._id : undefined,
        servicePreference,
        pickupAddress: payload.pickupAddress,
        pricing: {
          subtotal: Number(subtotal.toFixed(2)),
          serviceModeFee: Number(serviceModeFee.toFixed(2)),
          discountAmount: 0,
          taxAmount: 0,
          totalAmount,
          currency: 'INR',
        },
        status: 'confirmed',
        progressPercent: STATUS_PROGRESS_MAP.confirmed,
        currentStageNote: 'Booking confirmed and slot reserved',
        customerNotes: payload.customerNotes,
        timeline: [
          {
            status: 'confirmed',
            note: 'Booking confirmed and slot reserved atomically',
            updatedByRole: ROLES.CUSTOMER,
            updatedById: customerId,
            timestamp: new Date(),
          },
        ],
      };

      const createdBooking = session
        ? (await Booking.create([bookingData], { session }))[0]
        : await Booking.create(bookingData);

      // 5. Link CustomerRequest if provided
      if (payload.customerRequestId) {
        await CustomerRequest.findOneAndUpdate(
          { _id: payload.customerRequestId, customer: customerId },
          {
            $set: {
              selectedWorkshop: workshop._id,
              booking: createdBooking._id,
              status: 'booked',
            },
          },
          sessionOpts
        );
      }

      // 6. Send synchronized notifications to both Customer and Workshop
      await createNotification({
        recipientRole: ROLES.CUSTOMER,
        recipientId: customerId,
        title: `Booking Confirmed (${createdBooking.bookingId})`,
        message: `Your service booking at ${workshop.businessName} for ${slot.date} (${slot.startTime}-${slot.endTime}) is confirmed.`,
        type: 'booking_update',
        relatedEntity: { entityType: 'Booking', entityId: createdBooking._id },
        session,
      });

      await createNotification({
        recipientRole: ROLES.WORKSHOP,
        recipientId: workshop._id,
        title: `New Confirmed Booking (${createdBooking.bookingId})`,
        message: `New ${vehicle.category} booking scheduled for ${slot.date} at ${slot.startTime}.`,
        type: 'booking_update',
        priority: 'high',
        relatedEntity: { entityType: 'Booking', entityId: createdBooking._id },
        session,
      });

      return createdBooking;
    } catch (err) {
      // Compensating rollback for standalone MongoDB mode (no session)
      if (!session) {
        if (slotReservedId) {
          await AvailabilitySlot.findOneAndUpdate(
            { _id: slotReservedId, bookedCount: { $gt: 0 } },
            { $inc: { bookedCount: -1 } }
          );
        }
        if (capReservedId) {
          await WorkshopCapacity.findOneAndUpdate(
            { _id: capReservedId, bookedCount: { $gt: 0 } },
            { $inc: { bookedCount: -1 } }
          );
        }
      }
      throw err;
    }
  });

  return booking;
}

async function updateBookingStatus({
  bookingId,
  actorRole,
  actorId,
  workshopId = null,
  customerId = null,
  newStatus,
  note = '',
  progressPercent = undefined,
  finalAmount = undefined,
  odometerInKm = undefined,
  odometerOutKm = undefined,
  estimatedCompletionAt = undefined,
  cancellationReason = undefined,
  recommendations = undefined,
}) {
  const filter = { _id: bookingId };
  if (workshopId) filter.workshop = workshopId;
  if (customerId) filter.customer = customerId;

  const { result: updatedBooking } = await withTransaction(async (session) => {
    const booking = await Booking.findOne(filter).session(session || null);
    if (!booking) {
      throw ApiError.notFound('Booking not found or access denied', 'BOOKING_NOT_FOUND');
    }

    const allowedNext = BOOKING_TRANSITIONS[booking.status] || [];
    if (!allowedNext.includes(newStatus)) {
      throw ApiError.badRequest(
        `Cannot transition booking from '${booking.status}' to '${newStatus}'`,
        { allowedTransitions: allowedNext },
        'INVALID_STATUS_TRANSITION'
      );
    }

    if (actorRole === ROLES.CUSTOMER && newStatus !== 'cancelled') {
      throw ApiError.forbidden('Customers can only cancel their own bookings', 'FORBIDDEN_TRANSITION');
    }

    booking.status = newStatus;
    booking.progressPercent =
      typeof progressPercent === 'number'
        ? progressPercent
        : STATUS_PROGRESS_MAP[newStatus] ?? booking.progressPercent;
    if (note) booking.currentStageNote = note;
    if (cancellationReason) booking.cancellationReason = cancellationReason;
    if (typeof finalAmount === 'number') booking.pricing.finalAmount = finalAmount;
    if (typeof odometerInKm === 'number') booking.tracking.odometerInKm = odometerInKm;
    if (typeof odometerOutKm === 'number') booking.tracking.odometerOutKm = odometerOutKm;
    if (estimatedCompletionAt) booking.tracking.estimatedCompletionAt = new Date(estimatedCompletionAt);

    if (newStatus === 'checked_in' && !booking.tracking.checkedInAt) {
      booking.tracking.checkedInAt = new Date();
    }
    if (newStatus === 'in_progress' && !booking.tracking.startedAt) {
      booking.tracking.startedAt = new Date();
    }
    if (newStatus === 'completed' && !booking.tracking.completedAt) {
      booking.tracking.completedAt = new Date();
    }

    booking.timeline.push({
      status: newStatus,
      note: note || cancellationReason || `Status updated to ${newStatus}`,
      updatedByRole: actorRole,
      updatedById: actorId,
      timestamp: new Date(),
    });

    // Release capacity on cancel / reject
    if (newStatus === 'cancelled' || newStatus === 'rejected') {
      await releaseBookingCapacity(booking, `booking_${newStatus}`, session);
    }

    const sessionOpts = session ? { session } : {};
    await booking.save(sessionOpts);

    // On completion: create ServiceHistory record & update counters
    if (newStatus === 'completed') {
      const existingHistory = await ServiceHistory.findOne({ booking: booking._id }).session(
        session || null
      );
      if (!existingHistory) {
        const historyPayload = {
          customer: booking.customer,
          vehicle: booking.vehicle,
          workshop: booking.workshop,
          booking: booking._id,
          serviceDate: new Date(),
          odometerKm: booking.tracking.odometerOutKm || booking.tracking.odometerInKm,
          servicesPerformed: booking.services.map((s) => ({ name: s.name, price: s.price })),
          totalCost: booking.pricing.finalAmount ?? booking.pricing.totalAmount,
          currency: booking.pricing.currency || 'INR',
          recommendations,
        };
        if (session) {
          await ServiceHistory.create([historyPayload], { session });
        } else {
          await ServiceHistory.create(historyPayload);
        }
      }

      await Workshop.findByIdAndUpdate(
        booking.workshop,
        { $inc: { completedBookingsCount: 1 } },
        sessionOpts
      );
      await Vehicle.findByIdAndUpdate(
        booking.vehicle,
        {
          $set: {
            lastServiceDate: new Date(),
            ...(typeof booking.tracking.odometerOutKm === 'number'
              ? { odometerKm: booking.tracking.odometerOutKm }
              : {}),
          },
        },
        sessionOpts
      );
    }

    // Synchronize notification to the opposite party
    if (actorRole !== ROLES.CUSTOMER) {
      await createNotification({
        recipientRole: ROLES.CUSTOMER,
        recipientId: booking.customer,
        title: `Booking ${booking.bookingId} - ${newStatus.replace(/_/g, ' ').toUpperCase()}`,
        message: note || `Your booking status has been updated to '${newStatus}'.`,
        type: 'booking_update',
        relatedEntity: { entityType: 'Booking', entityId: booking._id },
        session,
      });
    }
    if (actorRole !== ROLES.WORKSHOP) {
      await createNotification({
        recipientRole: ROLES.WORKSHOP,
        recipientId: booking.workshop,
        title: `Booking ${booking.bookingId} - ${newStatus.replace(/_/g, ' ').toUpperCase()}`,
        message: note || cancellationReason || `Booking status changed to '${newStatus}' by ${actorRole}.`,
        type: 'booking_update',
        relatedEntity: { entityType: 'Booking', entityId: booking._id },
        session,
      });
    }

    return booking;
  });

  return updatedBooking;
}

module.exports = {
  createBooking,
  updateBookingStatus,
  releaseBookingCapacity,
  STATUS_PROGRESS_MAP,
};
