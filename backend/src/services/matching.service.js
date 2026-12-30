'use strict';

const { config } = require('../config/env');
const {
  Workshop,
  Service,
  ServicePackage,
  WorkshopCapacity,
  AvailabilitySlot,
  CustomerRequest,
  Vehicle,
} = require('../models');
const ApiError = require('../utils/ApiError');
const { calculateDistanceKm } = require('../utils/geo');
const { generateRequestId } = require('../utils/idGenerator');
const { tryRerankWorkshops } = require('./aiMl.service');

/**
 * Normalizes matching weights so they sum to 1.0.
 */
function normalizeWeights(customWeights = {}) {
  const merged = {
    distance: customWeights.distance ?? config.matching.weights.distance,
    price: customWeights.price ?? config.matching.weights.price,
    rating: customWeights.rating ?? config.matching.weights.rating,
    availability: customWeights.availability ?? config.matching.weights.availability,
    compatibility: customWeights.compatibility ?? config.matching.weights.compatibility,
  };

  const sum = Object.values(merged).reduce((acc, v) => acc + Math.max(0, Number(v) || 0), 0);
  if (sum <= 0) {
    return {
      distance: 0.25,
      price: 0.2,
      rating: 0.2,
      availability: 0.2,
      compatibility: 0.15,
    };
  }

  return Object.fromEntries(
    Object.entries(merged).map(([key, val]) => [key, Number((Math.max(0, Number(val) || 0) / sum).toFixed(4))])
  );
}

/**
 * Computes normalized [0..100] factor scores and weighted total score for a candidate workshop.
 */
function computeWorkshopMatchScore({
  distanceKm,
  maxDistanceKm,
  estimatedTotalPrice,
  minPrice,
  maxPrice,
  ratingAverage,
  ratingCount,
  availableCapacity,
  totalCapacity,
  availableSlotsCount,
  requestedServicesCount,
  matchedServicesCount,
  brandSupported,
  weights,
}) {
  // 1. Distance score (closer = higher; null distance gets neutral 60)
  let distanceScore = 60;
  if (distanceKm !== null && maxDistanceKm > 0) {
    distanceScore = Math.max(0, Math.min(100, (1 - distanceKm / maxDistanceKm) * 100));
  }

  // 2. Price score (cheaper relative to matched set = higher)
  let priceScore = 70;
  if (estimatedTotalPrice !== null && maxPrice > minPrice) {
    priceScore = Math.max(0, Math.min(100, ((maxPrice - estimatedTotalPrice) / (maxPrice - minPrice)) * 100));
  } else if (estimatedTotalPrice !== null && maxPrice === minPrice && minPrice > 0) {
    priceScore = 100;
  }

  // 3. Rating score (Bayesian-dampened rating so new workshops aren't unfairly zeroed)
  const effectiveRating = ratingCount > 0 ? (ratingAverage * ratingCount + 3.5 * 2) / (ratingCount + 2) : 3.5;
  const ratingScore = Math.max(0, Math.min(100, (effectiveRating / 5) * 100));

  // 4. Availability score (slots + remaining daily capacity)
  let availabilityScore = 0;
  if (availableSlotsCount > 0) {
    const capRatio = totalCapacity > 0 ? Math.min(1, availableCapacity / totalCapacity) : 0.5;
    const slotBonus = Math.min(1, availableSlotsCount / 4);
    availabilityScore = (capRatio * 0.6 + slotBonus * 0.4) * 100;
  }

  // 5. Compatibility score (service coverage + brand specialization)
  let compatibilityScore = 75;
  if (requestedServicesCount > 0) {
    const coverage = matchedServicesCount / requestedServicesCount;
    compatibilityScore = coverage * 85 + (brandSupported ? 15 : 0);
  } else if (brandSupported) {
    compatibilityScore = 100;
  }

  const scoreBreakdown = {
    distance: Number(distanceScore.toFixed(2)),
    price: Number(priceScore.toFixed(2)),
    rating: Number(ratingScore.toFixed(2)),
    availability: Number(availabilityScore.toFixed(2)),
    compatibility: Number(Math.min(100, compatibilityScore).toFixed(2)),
  };

  const totalScore = Number(
    (
      scoreBreakdown.distance * weights.distance +
      scoreBreakdown.price * weights.price +
      scoreBreakdown.rating * weights.rating +
      scoreBreakdown.availability * weights.availability +
      scoreBreakdown.compatibility * weights.compatibility
    ).toFixed(2)
  );

  return { totalScore, scoreBreakdown };
}

async function discoverAndMatchWorkshops({
  vehicleCategory,
  vehicleMake,
  requestedServiceIds = [],
  requestedServiceCategories = [],
  preferredDate,
  servicePreference = 'walk_in',
  coordinates = null,
  pincode = null,
  maxDistanceKm = config.matching.defaultRadiusKm,
  maxBudget = null,
  weights: customWeights = {},
  excludeWorkshopIds = [],
  limit = 15,
  useAiRerank = false,
}) {
  const weights = normalizeWeights(customWeights);

  const workshopQuery = {
    approvalStatus: 'approved',
    isActive: true,
    supportedVehicleCategories: vehicleCategory,
    serviceModes: servicePreference,
  };

  if (excludeWorkshopIds.length > 0) {
    workshopQuery._id = { $nin: excludeWorkshopIds };
  }

  if (Array.isArray(coordinates) && coordinates.length === 2) {
    workshopQuery.location = {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates },
        $maxDistance: maxDistanceKm * 1000,
      },
    };
  } else if (pincode && /^\d{6}$/.test(String(pincode).trim())) {
    const prefix3 = String(pincode).trim().slice(0, 3);
    workshopQuery['address.postalCode'] = new RegExp(`^${prefix3}`);
  }

  const workshops = await Workshop.find(workshopQuery).limit(100);
  if (workshops.length === 0) {
    return {
      weightsUsed: weights,
      rankingSource: 'rule_based_backend',
      aiRankingApplied: false,
      aiRankingReason: useAiRerank ? 'no_candidates' : 'not_requested',
      matches: [],
      alternatives: [],
    };
  }

  const workshopIds = workshops.map((w) => w._id);

  const serviceFilter = {
    workshop: { $in: workshopIds },
    isActive: true,
    vehicleCategories: vehicleCategory,
  };
  if (requestedServiceIds.length > 0) {
    serviceFilter.$or = [
      { _id: { $in: requestedServiceIds } },
      { catalogService: { $in: requestedServiceIds } },
    ];
  } else if (requestedServiceCategories.length > 0) {
    serviceFilter.category = { $in: requestedServiceCategories };
  }

  const [services, packages, capacities, slots] = await Promise.all([
    Service.find(serviceFilter),
    ServicePackage.find({
      workshop: { $in: workshopIds },
      vehicleCategory,
      isActive: true,
    }),
    WorkshopCapacity.find({
      workshop: { $in: workshopIds },
      date: preferredDate,
      vehicleCategory,
    }),
    AvailabilitySlot.find({
      workshop: { $in: workshopIds },
      date: preferredDate,
      vehicleCategory,
      isActive: true,
      $expr: { $lt: ['$bookedCount', '$maxCapacity'] },
    }).sort({ startTime: 1 }),
  ]);

  const servicesByWorkshop = new Map();
  for (const svc of services) {
    const key = String(svc.workshop);
    if (!servicesByWorkshop.has(key)) servicesByWorkshop.set(key, []);
    servicesByWorkshop.get(key).push(svc);
  }

  const packagesByWorkshop = new Map();
  for (const pkg of packages) {
    const key = String(pkg.workshop);
    if (!packagesByWorkshop.has(key)) packagesByWorkshop.set(key, []);
    packagesByWorkshop.get(key).push(pkg);
  }

  const capacityByWorkshop = new Map(capacities.map((c) => [String(c.workshop), c]));

  const slotsByWorkshop = new Map();
  for (const slot of slots) {
    const key = String(slot.workshop);
    if (!slotsByWorkshop.has(key)) slotsByWorkshop.set(key, []);
    slotsByWorkshop.get(key).push(slot);
  }

  const requestedCount = requestedServiceIds.length || requestedServiceCategories.length;

  const rawCandidates = workshops.map((workshop) => {
    const wId = String(workshop._id);
    const wServices = servicesByWorkshop.get(wId) || [];
    const wPackages = packagesByWorkshop.get(wId) || [];
    const capacity = capacityByWorkshop.get(wId) || null;
    const wSlots = slotsByWorkshop.get(wId) || [];

    const distanceKm = coordinates ? calculateDistanceKm(coordinates, workshop.location?.coordinates) : null;

    const serviceModeFee =
      servicePreference === 'pickup_drop'
        ? workshop.pickupCharge || 0
        : servicePreference === 'doorstep'
          ? workshop.doorstepCharge || 0
          : 0;

    const servicesTotal =
      wServices.length > 0 ? wServices.reduce((sum, s) => sum + (s.basePrice || 0), 0) : null;
    const estimatedTotalPrice =
      servicesTotal !== null ? Number((servicesTotal + serviceModeFee).toFixed(2)) : null;

    const totalCapacity = capacity
      ? capacity.totalCapacity
      : workshop.defaultCapacityByCategory?.[vehicleCategory] || 0;
    const bookedCount = capacity ? capacity.bookedCount + (capacity.reservedWalkInCount || 0) : 0;
    const isDayOpen = capacity ? capacity.isOpen : true;
    const availableCapacity = isDayOpen ? Math.max(0, totalCapacity - bookedCount) : 0;

    const brandSupported =
      !vehicleMake ||
      workshop.supportedBrands.length === 0 ||
      workshop.supportedBrands.some((b) => b.toLowerCase() === vehicleMake.toLowerCase());

    return {
      workshop,
      wServices,
      wPackages,
      wSlots: isDayOpen && availableCapacity > 0 ? wSlots : [],
      distanceKm,
      serviceModeFee,
      estimatedTotalPrice,
      totalCapacity,
      availableCapacity,
      isDayOpen,
      brandSupported,
      matchedServicesCount: wServices.length,
    };
  });

  // Apply budget filter if requested
  const budgetFiltered = maxBudget
    ? rawCandidates.filter((c) => c.estimatedTotalPrice === null || c.estimatedTotalPrice <= maxBudget)
    : rawCandidates;

  const prices = budgetFiltered
    .map((c) => c.estimatedTotalPrice)
    .filter((p) => typeof p === 'number' && p >= 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

  let scored = budgetFiltered.map((c) => {
    const { totalScore, scoreBreakdown } = computeWorkshopMatchScore({
      distanceKm: c.distanceKm,
      maxDistanceKm,
      estimatedTotalPrice: c.estimatedTotalPrice,
      minPrice,
      maxPrice,
      ratingAverage: c.workshop.ratingAverage || 0,
      ratingCount: c.workshop.ratingCount || 0,
      availableCapacity: c.availableCapacity,
      totalCapacity: c.totalCapacity,
      availableSlotsCount: c.wSlots.length,
      requestedServicesCount: requestedCount,
      matchedServicesCount: c.matchedServicesCount,
      brandSupported: c.brandSupported,
      weights,
    });

    const isBookable = c.isDayOpen && c.availableCapacity > 0 && c.wSlots.length > 0;
    const isCompatible = requestedCount === 0 || c.matchedServicesCount > 0;

    return {
      workshop: c.workshop,
      totalScore,
      scoreBreakdown,
      distanceKm: c.distanceKm,
      serviceModeFee: c.serviceModeFee,
      estimatedTotalPrice: c.estimatedTotalPrice,
      matchedServices: c.wServices,
      matchedServicesCount: c.matchedServicesCount,
      packages: c.wPackages,
      capacity: {
        totalCapacity: c.totalCapacity,
        availableCapacity: c.availableCapacity,
        isOpen: c.isDayOpen,
      },
      availableSlots: c.wSlots,
      availableSlotsCount: c.wSlots.length,
      isBookable,
      isCompatible,
    };
  });

  scored.sort((a, b) => {
    if (a.isBookable !== b.isBookable) return a.isBookable ? -1 : 1;
    if (a.isCompatible !== b.isCompatible) return a.isCompatible ? -1 : 1;
    return b.totalScore - a.totalScore;
  });

  let rankingSource = 'rule_based_backend';
  let aiRankingApplied = false;
  let aiRankingReason = useAiRerank ? 'no_eligible_candidates' : 'not_requested';
  let aiRankingMeta = null;

  const SUPPORTED_AI_VEHICLE_CATEGORIES = new Set(['two_wheeler', 'car', 'commercial', 'other']);

  if (useAiRerank && scored.length > 0) {
    if (!SUPPORTED_AI_VEHICLE_CATEGORIES.has(vehicleCategory)) {
      aiRankingReason = 'vehicle_category_not_supported_by_ai_matching';
    } else {
      const eligible = scored.filter((item) => item.isBookable && item.isCompatible);
      const explicitCategories = requestedServiceCategories.filter(
        (category) => typeof category === 'string' && category.trim().length > 0
      );
      const derivedCategories =
        explicitCategories.length > 0
          ? explicitCategories
          : [
              ...new Set(
                eligible.flatMap((item) =>
                  item.matchedServices
                    .map((service) => service.category)
                    .filter((category) => typeof category === 'string' && category.trim().length > 0)
                )
              ),
            ];

      if (eligible.length > 0 && derivedCategories.length > 0) {
        const aiCandidates = eligible
          .map((item) => {
            const supportedServices = [
              ...new Set(
                item.matchedServices
                  .map((service) => service.category)
                  .filter((category) => typeof category === 'string' && category.trim().length > 0)
              ),
            ];

            if (supportedServices.length === 0) return null;

            const workshop = item.workshop;
            const workshopCoordinates = workshop.location?.coordinates;
            const hasValidWorkshopCoords =
              Array.isArray(workshopCoordinates) &&
              workshopCoordinates.length === 2 &&
              Number.isFinite(workshopCoordinates[0]) &&
              Number.isFinite(workshopCoordinates[1]);
            const ratingValue =
              typeof workshop.ratingAverage === 'number' && workshop.ratingAverage >= 0 && workshop.ratingAverage <= 5
                ? workshop.ratingAverage
                : undefined;

            return {
              workshop_id: String(workshop._id),
              name: workshop.businessName,
              is_active: Boolean(workshop.isActive),
              is_approved: workshop.approvalStatus === 'approved',
              supported_vehicle_categories: [vehicleCategory],
              supported_services: supportedServices,
              specialized_brands: workshop.supportedBrands || [],
              distance_km:
                typeof item.distanceKm === 'number' && item.distanceKm >= 0 && item.distanceKm <= 1000
                  ? item.distanceKm
                  : null,
              latitude: hasValidWorkshopCoords ? workshopCoordinates[1] : undefined,
              longitude: hasValidWorkshopCoords ? workshopCoordinates[0] : undefined,
              available_slots: Math.max(0, item.availableSlotsCount),
              current_load: Math.max(0, item.capacity.totalCapacity - item.capacity.availableCapacity),
              max_capacity: Math.max(1, item.capacity.totalCapacity),
              estimated_price:
                typeof item.estimatedTotalPrice === 'number' && item.estimatedTotalPrice >= 0
                  ? item.estimatedTotalPrice
                  : undefined,
              rating: ratingValue,
              pickup_available: (workshop.serviceModes || []).includes('pickup_drop'),
              doorstep_available: (workshop.serviceModes || []).includes('doorstep'),
            };
          })
          .filter(Boolean);

        if (aiCandidates.length > 0) {
          const safeMaxDistanceKm = Math.min(500, Math.max(0.1, Number(maxDistanceKm) || 25));
          const hasValidRequestCoords =
            Array.isArray(coordinates) &&
            coordinates.length === 2 &&
            Number.isFinite(coordinates[0]) &&
            Number.isFinite(coordinates[1]);

          const aiResponse = await tryRerankWorkshops({
            request: {
              vehicle_category: vehicleCategory,
              vehicle_brand: vehicleMake || null,
              requested_services: derivedCategories,
              latitude: hasValidRequestCoords ? coordinates[1] : null,
              longitude: hasValidRequestCoords ? coordinates[0] : null,
              max_distance_km: safeMaxDistanceKm,
              budget: typeof maxBudget === 'number' && maxBudget > 0 ? maxBudget : null,
              pickup_required: servicePreference === 'pickup_drop',
              doorstep_required: servicePreference === 'doorstep',
              allow_partial_service_match: explicitCategories.length === 0,
              include_full_workshops: false,
            },
            workshops: aiCandidates,
            top_n: Math.min(50, aiCandidates.length),
            include_alternatives: true,
          });

          if (aiResponse.applied && Array.isArray(aiResponse.result?.recommendations)) {
            const rankOrder = new Map(
              aiResponse.result.recommendations.map((item, index) => [String(item.workshop_id), index])
            );

            // Reorder only eligible (bookable & compatible) items to preserve eligibility invariants
            scored.sort((a, b) => {
              if (a.isBookable !== b.isBookable) return a.isBookable ? -1 : 1;
              if (a.isCompatible !== b.isCompatible) return a.isCompatible ? -1 : 1;
              const ra = rankOrder.has(String(a.workshop._id))
                ? rankOrder.get(String(a.workshop._id))
                : Number.MAX_SAFE_INTEGER;
              const rb = rankOrder.has(String(b.workshop._id))
                ? rankOrder.get(String(b.workshop._id))
                : Number.MAX_SAFE_INTEGER;
              if (ra !== rb) return ra - rb;
              return b.totalScore - a.totalScore;
            });

            rankingSource = 'ai_ml_reranked';
            aiRankingApplied = true;
            aiRankingReason = null;
            aiRankingMeta = {
              modelVersion: aiResponse.result.model_version || null,
              algorithmType: aiResponse.result.algorithm_type || 'rule_based_weighted_scoring',
              totalEvaluated: aiResponse.result.total_evaluated ?? aiCandidates.length,
              totalEligible: aiResponse.result.total_eligible ?? aiResponse.result.recommendations.length,
              warnings: Array.isArray(aiResponse.result.warnings) ? aiResponse.result.warnings : [],
            };
          } else {
            aiRankingReason = aiResponse.reason || 'ai_no_recommendations';
          }
        } else {
          aiRankingReason = 'no_valid_ai_candidates';
        }
      } else {
        aiRankingReason = eligible.length === 0 ? 'no_eligible_candidates' : 'service_categories_required_for_ai_matching';
      }
    }
  }

  if (!coordinates && pincode && /^\d{6}$/.test(String(pincode).trim())) {
    const exactPin = String(pincode).trim();
    scored.sort((a, b) => {
      const aExact = a.workshop?.address?.postalCode === exactPin ? 0 : 1;
      const bExact = b.workshop?.address?.postalCode === exactPin ? 0 : 1;
      return aExact - bExact;
    });
  }

  const primaryMatches = scored.filter((item) => item.isBookable && item.isCompatible).slice(0, limit);
  const alternatives = scored
    .filter((item) => !primaryMatches.includes(item))
    .slice(0, Math.min(5, limit));

  return {
    weightsUsed: weights,
    rankingSource,
    aiRankingApplied,
    aiRankingReason,
    ...(aiRankingMeta ? { aiRankingMeta } : {}),
    matches: primaryMatches,
    alternatives,
  };
}

async function createCustomerRequestAndMatch({ customerId, payload }) {
  const vehicle = await Vehicle.findOne({
    _id: payload.vehicleId,
    customer: customerId,
    isActive: true,
  });
  if (!vehicle) {
    throw ApiError.notFound('Vehicle not found or does not belong to customer', 'VEHICLE_NOT_FOUND');
  }

  const matchingResult = await discoverAndMatchWorkshops({
    vehicleCategory: vehicle.category,
    vehicleMake: vehicle.make,
    requestedServiceIds: payload.requestedServiceIds || [],
    requestedServiceCategories: payload.requestedServiceCategories || [],
    preferredDate: payload.preferredDate,
    servicePreference: payload.servicePreference || 'walk_in',
    coordinates: payload.coordinates || null,
    pincode: payload.pincode || null,
    maxDistanceKm: payload.maxDistanceKm || config.matching.defaultRadiusKm,
    maxBudget: payload.maxBudget || null,
    weights: payload.weights || {},
    useAiRerank: Boolean(payload.useAiRerank),
  });

  const matchedEntries = [
    ...matchingResult.matches.map((m) => ({
      workshop: m.workshop._id,
      totalScore: m.totalScore,
      scoreBreakdown: m.scoreBreakdown,
      distanceKm: m.distanceKm ?? undefined,
      estimatedTotalPrice: m.estimatedTotalPrice ?? undefined,
      matchedServicesCount: m.matchedServicesCount,
      availableSlotsCount: m.availableSlotsCount,
      isAlternative: false,
    })),
    ...matchingResult.alternatives.map((m) => ({
      workshop: m.workshop._id,
      totalScore: m.totalScore,
      scoreBreakdown: m.scoreBreakdown,
      distanceKm: m.distanceKm ?? undefined,
      estimatedTotalPrice: m.estimatedTotalPrice ?? undefined,
      matchedServicesCount: m.matchedServicesCount,
      availableSlotsCount: m.availableSlotsCount,
      isAlternative: true,
    })),
  ];

  const request = await CustomerRequest.create({
    requestId: generateRequestId(),
    customer: customerId,
    vehicle: vehicle._id,
    vehicleCategory: vehicle.category,
    requestedServices: payload.requestedServiceIds || [],
    requestedServiceCategories: payload.requestedServiceCategories || [],
    issueDescription: payload.issueDescription,
    preferredDate: payload.preferredDate,
    preferredTimeWindow: payload.preferredTimeWindow,
    servicePreference: payload.servicePreference || 'walk_in',
    location: payload.coordinates
      ? { type: 'Point', coordinates: payload.coordinates }
      : undefined,
    maxDistanceKm: payload.maxDistanceKm || config.matching.defaultRadiusKm,
    maxBudget: payload.maxBudget,
    matchingWeightsUsed: matchingResult.weightsUsed,
    rankingSource: matchingResult.rankingSource,
    matchedWorkshops: matchedEntries,
    status: matchedEntries.length > 0 ? 'matched' : 'open',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  return { request, matchingResult };
}

async function compareWorkshops({ workshopIds, vehicleCategory, serviceCategories = [], date }) {
  const workshops = await Workshop.find({
    _id: { $in: workshopIds },
    approvalStatus: 'approved',
    isActive: true,
  });

  if (workshops.length === 0) {
    throw ApiError.notFound('No approved workshops found for comparison', 'WORKSHOPS_NOT_FOUND');
  }

  const foundIds = workshops.map((w) => w._id);
  const serviceFilter = { workshop: { $in: foundIds }, isActive: true };
  if (vehicleCategory) serviceFilter.vehicleCategories = vehicleCategory;
  if (serviceCategories.length > 0) serviceFilter.category = { $in: serviceCategories };

  const [services, packages, capacities] = await Promise.all([
    Service.find(serviceFilter),
    ServicePackage.find({
      workshop: { $in: foundIds },
      isActive: true,
      ...(vehicleCategory ? { vehicleCategory } : {}),
    }),
    date
      ? WorkshopCapacity.find({
          workshop: { $in: foundIds },
          date,
          ...(vehicleCategory ? { vehicleCategory } : {}),
        })
      : Promise.resolve([]),
  ]);

  return workshops.map((w) => {
    const id = String(w._id);
    const wServices = services.filter((s) => String(s.workshop) === id);
    const wPackages = packages.filter((p) => String(p.workshop) === id);
    const wCaps = capacities.filter((c) => String(c.workshop) === id);
    const totalServiceEstimate = wServices.reduce((sum, s) => sum + (s.basePrice || 0), 0);

    return {
      workshop: {
        _id: w._id,
        businessName: w.businessName,
        address: w.address,
        ratingAverage: w.ratingAverage,
        ratingCount: w.ratingCount,
        serviceModes: w.serviceModes,
        pickupCharge: w.pickupCharge,
        doorstepCharge: w.doorstepCharge,
        supportedVehicleCategories: w.supportedVehicleCategories,
        certifications: w.certifications,
      },
      services: wServices,
      packages: wPackages,
      totalServiceEstimate: Number(totalServiceEstimate.toFixed(2)),
      capacitySnapshot: wCaps,
    };
  });
}

async function getPublicWorkshopDetail(workshopId) {
  const workshop = await Workshop.findOne({
    _id: workshopId,
    approvalStatus: 'approved',
    isActive: true,
  }).select(
    'businessName ownerName description logoUrl galleryUrls address location supportedVehicleCategories supportedBrands serviceModes supportsRoadsideAssistance supportsResaleInspection serviceRadiusKm pickupCharge doorstepCharge operatingHours certifications ratingAverage ratingCount completedBookingsCount'
  );
  if (!workshop) {
    throw ApiError.notFound('Approved workshop not found', 'WORKSHOP_NOT_FOUND');
  }

  const [services, packages] = await Promise.all([
    Service.find({ workshop: workshop._id, isActive: true }).sort({ category: 1, basePrice: 1 }),
    ServicePackage.find({ workshop: workshop._id, isActive: true })
      .populate('services', 'name category basePrice')
      .sort({ packagePrice: 1 }),
  ]);

  return { workshop, services, packages };
}

async function getAlternativeWorkshopsForRequest({ customerId, requestId, excludeWorkshopId = null, limit = 5 }) {
  const request = await CustomerRequest.findOne({ _id: requestId, customer: customerId }).populate('vehicle');
  if (!request) {
    throw ApiError.notFound('Service request not found', 'REQUEST_NOT_FOUND');
  }

  const excludeIds = [];
  if (excludeWorkshopId) excludeIds.push(excludeWorkshopId);
  if (request.selectedWorkshop) excludeIds.push(request.selectedWorkshop);

  const coordinates = request.location?.coordinates || null;

  return discoverAndMatchWorkshops({
    vehicleCategory: request.vehicleCategory,
    vehicleMake: request.vehicle?.make,
    requestedServiceIds: request.requestedServices || [],
    requestedServiceCategories: request.requestedServiceCategories || [],
    preferredDate: request.preferredDate,
    servicePreference: request.servicePreference || 'walk_in',
    coordinates,
    maxDistanceKm: request.maxDistanceKm || config.matching.defaultRadiusKm,
    maxBudget: request.maxBudget || null,
    weights: request.matchingWeightsUsed || {},
    excludeWorkshopIds: excludeIds,
    limit,
  });
}

module.exports = {
  normalizeWeights,
  computeWorkshopMatchScore,
  discoverAndMatchWorkshops,
  createCustomerRequestAndMatch,
  compareWorkshops,
  getPublicWorkshopDetail,
  getAlternativeWorkshopsForRequest,
};
