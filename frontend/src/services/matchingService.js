import { api, isDemoModeActive, requestEnvelope } from './api';
import {
  DEMO_CATALOG_SERVICES,
  DEMO_WORKSHOPS,
  DEMO_MATCH_RESULTS,
  DEMO_SLOTS,
  DEMO_REQUESTS,
} from '../data/mockData';

const demoOk = (data, meta = null) =>
  Promise.resolve({ data, meta, message: 'Sample preview data', isDemo: true });

function normalizeMatchItem(item) {
  if (!item || typeof item !== 'object') return item;
  const ws = item.workshop && typeof item.workshop === 'object' ? item.workshop : {};
  return {
    ...ws,
    ...item,
    _id: item._id || ws._id,
    workshopName: item.workshopName || item.businessName || ws.businessName,
    businessName: item.businessName || ws.businessName,
    address: item.address || ws.address,
    ratingAverage: item.ratingAverage ?? ws.ratingAverage,
    estimatedPrice: item.estimatedPrice ?? item.estimatedTotalPrice ?? 0,
    matchScore: item.matchScore ?? item.totalScore,
    remainingCapacity: item.remainingCapacity ?? item.capacity?.availableCapacity,
  };
}

export const matchingService = {
  getCatalogServices: () =>
    isDemoModeActive() ? demoOk(DEMO_CATALOG_SERVICES) : requestEnvelope(api.get('/matching/services/catalog')),

  discoverWorkshops: (payload) => {
    if (isDemoModeActive()) {
      const w = payload?.weights || { distance: 0.3, price: 0.2, rating: 0.2, availability: 0.2, compatibility: 0.1 };
      const sum = Object.values(w).reduce((a, b) => a + Number(b || 0), 0) || 1;
      const matches = DEMO_MATCH_RESULTS
        .filter((m) => !payload?.vehicleCategory || m.supportedVehicleCategories.includes(payload.vehicleCategory))
        .filter((m) => !payload?.excludeWorkshopIds?.includes(m._id))
        .map((m) => {
          const b = m.scoreBreakdown;
          const total = Math.round(
            ((b.distance * Number(w.distance || 0) +
              b.price * Number(w.price || 0) +
              b.rating * Number(w.rating || 0) +
              b.availability * Number(w.availability || 0) +
              b.compatibility * Number(w.compatibility || 0)) /
              sum) *
              10
          ) / 10;
          return { ...m, matchScore: total };
        })
        .sort((a, b) => b.matchScore - a.matchScore);

      return demoOk({
        weightsUsed: w,
        rankingSource: 'rule_based_backend',
        aiRankingApplied: false,
        aiRankingReason: 'Demo preview computes deterministic sample scores client-side only.',
        matches,
        alternatives: matches.slice(2),
      });
    }
    return requestEnvelope(api.post('/matching/workshops/discover', payload)).then((res) => {
      if (res?.data) {
        if (Array.isArray(res.data.matches)) res.data.matches = res.data.matches.map(normalizeMatchItem);
        if (Array.isArray(res.data.alternatives)) res.data.alternatives = res.data.alternatives.map(normalizeMatchItem);
      }
      return res;
    });
  },

  compareWorkshops: (payload) => {
    if (isDemoModeActive()) {
      const ids = payload?.workshopIds || [];
      const selected = DEMO_WORKSHOPS.filter((w) => ids.includes(w._id));
      return demoOk({ workshops: selected });
    }
    return requestEnvelope(api.post('/matching/workshops/compare', payload)).then((res) => {
      if (res?.data && Array.isArray(res.data.workshops)) {
        res.data.workshops = res.data.workshops.map(normalizeMatchItem);
      }
      return res;
    });
  },

  getWorkshopDetail: (id) =>
    isDemoModeActive()
      ? demoOk(DEMO_WORKSHOPS.find((w) => w._id === id) || DEMO_WORKSHOPS[0])
      : requestEnvelope(api.get(`/matching/workshops/${id}`)),

  getWorkshopSlots: (id, params = {}) => {
    if (isDemoModeActive()) {
      return demoOk({
        slots: DEMO_SLOTS.filter((s) => !params.vehicleCategory || s.vehicleCategory === params.vehicleCategory),
        capacity: { totalCapacity: 12, bookedCount: 5, remainingCapacity: 7, isOpen: true },
      });
    }
    return requestEnvelope(api.get(`/matching/workshops/${id}/slots`, { params }));
  },

  checkSlotAvailability: (slotId) => {
    if (isDemoModeActive()) {
      const slot = DEMO_SLOTS.find((s) => s._id === slotId) || DEMO_SLOTS[0];
      return demoOk({
        slotId: slot._id,
        available: slot.bookedCount < slot.maxCapacity && slot.isActive,
        remainingSlots: Math.max(0, slot.maxCapacity - slot.bookedCount),
        checkedAt: new Date().toISOString(),
      });
    }
    return requestEnvelope(api.get(`/matching/slots/${slotId}/availability`));
  },

  createMatchRequest: (payload) =>
    isDemoModeActive()
      ? demoOk({
          request: { _id: `demo-req-${Date.now()}`, status: 'matched', ...payload },
          matches: DEMO_MATCH_RESULTS,
          alternatives: DEMO_MATCH_RESULTS.slice(2),
          rankingSource: 'rule_based_backend',
          aiRankingApplied: false,
        })
      : requestEnvelope(api.post('/matching/requests', payload)),

  getAlternatives: (requestId, params = {}) => {
    if (isDemoModeActive()) {
      const excluded = params.excludeWorkshopId;
      return demoOk({
        requestId,
        alternatives: DEMO_MATCH_RESULTS.filter((m) => m._id !== excluded).slice(0, Number(params.limit || 4)),
      });
    }
    return requestEnvelope(api.get(`/matching/requests/${requestId}/alternatives`, { params }));
  },

  createBooking: (payload) => {
    if (isDemoModeActive()) {
      return demoOk({
        _id: `demo-bk-${Date.now()}`,
        bookingCode: `GB-DEMO-${Math.floor(10000 + Math.random() * 90000)}`,
        status: 'confirmed',
        ...payload,
        note: 'Demo preview confirmation only — no real slot was reserved.',
      });
    }
    return requestEnvelope(api.post('/matching/bookings', payload));
  },

  getSampleRequests: () => DEMO_REQUESTS,
};
