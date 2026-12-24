import { api, isDemoModeActive, requestEnvelope } from './api';
import {
  DEMO_USERS,
  DEMO_VEHICLES,
  DEMO_BOOKINGS,
  DEMO_REQUESTS,
  DEMO_ROADSIDE,
  DEMO_HISTORY,
  DEMO_INSURANCE,
  DEMO_WARRANTIES,
  DEMO_CLAIMS,
  DEMO_RESALE,
  DEMO_FEEDBACK,
  DEMO_PAYMENTS,
  DEMO_NOTIFICATIONS,
} from '../data/mockData';

const demoOk = (data, meta = null) =>
  Promise.resolve({ data, meta, message: 'Sample preview data', isDemo: true });

export const customerService = {
  // Profile
  getProfile: () => (isDemoModeActive() ? demoOk(DEMO_USERS.customer) : requestEnvelope(api.get('/customer/profile'))),
  updateProfile: (payload) =>
    isDemoModeActive() ? demoOk({ ...DEMO_USERS.customer, ...payload }) : requestEnvelope(api.patch('/customer/profile', payload)),

  // Vehicles
  getVehicles: () => (isDemoModeActive() ? demoOk(DEMO_VEHICLES) : requestEnvelope(api.get('/customer/vehicles'))),
  getVehicle: (id) =>
    isDemoModeActive()
      ? demoOk(DEMO_VEHICLES.find((v) => v._id === id) || DEMO_VEHICLES[0])
      : requestEnvelope(api.get(`/customer/vehicles/${id}`)),
  createVehicle: (payload) =>
    isDemoModeActive()
      ? demoOk({ _id: `demo-v-${Date.now()}`, isActive: true, ...payload })
      : requestEnvelope(api.post('/customer/vehicles', payload)),
  updateVehicle: (id, payload) =>
    isDemoModeActive()
      ? demoOk({ ...DEMO_VEHICLES.find((v) => v._id === id), ...payload })
      : requestEnvelope(api.patch(`/customer/vehicles/${id}`, payload)),
  deleteVehicle: (id) =>
    isDemoModeActive() ? demoOk({ deleted: true, id }) : requestEnvelope(api.delete(`/customer/vehicles/${id}`)),

  // Matching Requests
  getRequests: (params = {}) =>
    isDemoModeActive()
      ? demoOk(DEMO_REQUESTS, { total: DEMO_REQUESTS.length, page: 1, limit: 20, totalPages: 1 })
      : requestEnvelope(api.get('/customer/requests', { params })),
  getRequest: (id) =>
    isDemoModeActive()
      ? demoOk(DEMO_REQUESTS.find((r) => r._id === id) || DEMO_REQUESTS[0])
      : requestEnvelope(api.get(`/customer/requests/${id}`)),
  cancelRequest: (id) =>
    isDemoModeActive() ? demoOk({ _id: id, status: 'cancelled' }) : requestEnvelope(api.patch(`/customer/requests/${id}/cancel`)),

  // Bookings & Tracking
  getBookings: (params = {}) => {
    if (isDemoModeActive()) {
      const filtered = params.status ? DEMO_BOOKINGS.filter((b) => b.status === params.status) : DEMO_BOOKINGS;
      return demoOk(filtered, { total: filtered.length, page: 1, limit: 20, totalPages: 1 });
    }
    return requestEnvelope(api.get('/customer/bookings', { params }));
  },
  getBooking: (id) =>
    isDemoModeActive()
      ? demoOk(DEMO_BOOKINGS.find((b) => b._id === id) || DEMO_BOOKINGS[0])
      : requestEnvelope(api.get(`/customer/bookings/${id}`)),
  getBookingTracking: (id) => {
    if (isDemoModeActive()) {
      const booking = DEMO_BOOKINGS.find((b) => b._id === id) || DEMO_BOOKINGS[0];
      return demoOk({
        bookingId: booking.bookingCode,
        status: booking.status,
        progressPercent: booking.progressPercent,
        stageNote: booking.stageNote,
        mechanic: booking.assignedMechanic,
        workshop: booking.workshop,
        vehicle: booking.vehicle,
        timeline: booking.timeline || [],
      });
    }
    return requestEnvelope(api.get(`/customer/bookings/${id}/tracking`));
  },
  cancelBooking: (id, cancellationReason) =>
    isDemoModeActive()
      ? demoOk({ _id: id, status: 'cancelled', cancellationReason })
      : requestEnvelope(api.patch(`/customer/bookings/${id}/cancel`, { cancellationReason })),

  // Roadside
  getRoadside: () => (isDemoModeActive() ? demoOk(DEMO_ROADSIDE) : requestEnvelope(api.get('/customer/roadside'))),
  getRoadsideById: (id) =>
    isDemoModeActive()
      ? demoOk(DEMO_ROADSIDE.find((r) => r._id === id) || DEMO_ROADSIDE[0])
      : requestEnvelope(api.get(`/customer/roadside/${id}`)),
  createRoadside: (payload) =>
    isDemoModeActive()
      ? demoOk({ _id: `demo-rs-${Date.now()}`, requestCode: `RS-${Date.now().toString().slice(-5)}`, status: 'requested', ...payload })
      : requestEnvelope(api.post('/customer/roadside', payload)),
  cancelRoadside: (id) =>
    isDemoModeActive() ? demoOk({ _id: id, status: 'cancelled' }) : requestEnvelope(api.patch(`/customer/roadside/${id}/cancel`)),

  // Service History
  getServiceHistory: (params = {}) => {
    if (isDemoModeActive()) {
      const list = params.vehicleId ? DEMO_HISTORY.filter((h) => h.vehicle?._id === params.vehicleId) : DEMO_HISTORY;
      return demoOk(list, { total: list.length, page: 1, limit: 20, totalPages: 1 });
    }
    return requestEnvelope(api.get('/customer/service-history', { params }));
  },

  // Insurance
  getInsurance: (params = {}) =>
    isDemoModeActive() ? demoOk(DEMO_INSURANCE) : requestEnvelope(api.get('/customer/insurance', { params })),
  createInsurance: (payload) =>
    isDemoModeActive()
      ? demoOk({ _id: `demo-ins-${Date.now()}`, status: 'active', ...payload })
      : requestEnvelope(api.post('/customer/insurance', payload)),
  updateInsurance: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/customer/insurance/${id}`, payload)),
  deleteInsurance: (id) =>
    isDemoModeActive() ? demoOk({ deleted: true }) : requestEnvelope(api.delete(`/customer/insurance/${id}`)),

  // Warranties
  getWarranties: (params = {}) =>
    isDemoModeActive() ? demoOk(DEMO_WARRANTIES) : requestEnvelope(api.get('/customer/warranties', { params })),
  createWarranty: (payload) =>
    isDemoModeActive()
      ? demoOk({ _id: `demo-war-${Date.now()}`, status: 'active', ...payload })
      : requestEnvelope(api.post('/customer/warranties', payload)),
  updateWarranty: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/customer/warranties/${id}`, payload)),
  deleteWarranty: (id) =>
    isDemoModeActive() ? demoOk({ deleted: true }) : requestEnvelope(api.delete(`/customer/warranties/${id}`)),

  // Claims
  getClaims: () => (isDemoModeActive() ? demoOk(DEMO_CLAIMS) : requestEnvelope(api.get('/customer/claims'))),
  createClaim: (payload) =>
    isDemoModeActive()
      ? demoOk({ _id: `demo-clm-${Date.now()}`, claimNumber: `CLM-${Date.now().toString().slice(-5)}`, status: 'submitted', ...payload })
      : requestEnvelope(api.post('/customer/claims', payload)),
  cancelClaim: (id) =>
    isDemoModeActive() ? demoOk({ _id: id, status: 'cancelled' }) : requestEnvelope(api.patch(`/customer/claims/${id}/cancel`)),

  // Resale
  getResaleRequests: () => (isDemoModeActive() ? demoOk(DEMO_RESALE) : requestEnvelope(api.get('/customer/resale-requests'))),
  createResaleRequest: (payload) =>
    isDemoModeActive()
      ? demoOk({ _id: `demo-res-${Date.now()}`, status: 'requested', ...payload })
      : requestEnvelope(api.post('/customer/resale-requests', payload)),
  respondResaleOffer: (id, payload) =>
    isDemoModeActive()
      ? demoOk({ _id: id, status: payload.decision === 'accept' ? 'accepted' : 'rejected' })
      : requestEnvelope(api.patch(`/customer/resale-requests/${id}/respond`, payload)),
  cancelResaleRequest: (id) =>
    isDemoModeActive() ? demoOk({ _id: id, status: 'cancelled' }) : requestEnvelope(api.patch(`/customer/resale-requests/${id}/cancel`)),
  // Always call real API for AI resale estimate — NEVER fake AI predictions
  requestAiResaleEstimate: (id) => requestEnvelope(api.post(`/customer/resale-requests/${id}/ai-estimate`)),

  // Feedback
  getFeedback: () => (isDemoModeActive() ? demoOk(DEMO_FEEDBACK) : requestEnvelope(api.get('/customer/feedback'))),
  createFeedback: (payload) =>
    isDemoModeActive()
      ? demoOk({ _id: `demo-fb-${Date.now()}`, status: 'open', createdAt: new Date().toISOString(), ...payload })
      : requestEnvelope(api.post('/customer/feedback', payload)),

  // Payments (never fakes gateway authorization)
  getPayments: (params = {}) =>
    isDemoModeActive()
      ? demoOk(DEMO_PAYMENTS, { total: DEMO_PAYMENTS.length, page: 1, limit: 20, totalPages: 1 })
      : requestEnvelope(api.get('/customer/payments', { params })),
  recordPayment: (payload) => requestEnvelope(api.post('/customer/payments', payload)),

  // Notifications
  getNotifications: (params = {}) => {
    if (isDemoModeActive()) {
      const list = DEMO_NOTIFICATIONS.customer;
      return demoOk(list, {
        total: list.length,
        page: 1,
        limit: 20,
        totalPages: 1,
        unreadCount: list.filter((n) => !n.isRead).length,
      });
    }
    return requestEnvelope(api.get('/customer/notifications', { params }));
  },
  markNotificationRead: (id) =>
    isDemoModeActive() ? demoOk({ _id: id, isRead: true }) : requestEnvelope(api.patch(`/customer/notifications/${id}/read`)),
  markAllNotificationsRead: () =>
    isDemoModeActive() ? demoOk({ ok: true }) : requestEnvelope(api.patch('/customer/notifications/read-all')),

  // AI Chatbot — NEVER fakes AI responses
  sendChatbotQuery: (payload) => requestEnvelope(api.post('/customer/chatbot/query', payload)),
};
