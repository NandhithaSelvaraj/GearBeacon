import { api, isDemoModeActive, requestEnvelope } from './api';
import {
  DEMO_USERS,
  DEMO_BOOKINGS,
  DEMO_WORKSHOP_SERVICES,
  DEMO_PACKAGES,
  DEMO_MECHANICS,
  DEMO_ASSIGNMENTS,
  DEMO_CAPACITY,
  DEMO_CAPACITY_HISTORY,
  DEMO_SLOTS,
  DEMO_ROADSIDE,
  DEMO_RESALE,
  DEMO_FEEDBACK,
  DEMO_NOTIFICATIONS,
  DEMO_WORKSHOP_ANALYTICS,
} from '../data/mockData';

const demoOk = (data, meta = null) =>
  Promise.resolve({ data, meta, message: 'Sample preview data', isDemo: true });

export const workshopAdminService = {
  // Always accessible even while pending approval
  getProfile: () => (isDemoModeActive() ? demoOk(DEMO_USERS.workshop) : requestEnvelope(api.get('/workshop-admin/profile'))),
  updateProfile: (payload) =>
    isDemoModeActive() ? demoOk({ ...DEMO_USERS.workshop, ...payload }) : requestEnvelope(api.patch('/workshop-admin/profile', payload)),

  getNotifications: (params = {}) => {
    if (isDemoModeActive()) {
      const list = DEMO_NOTIFICATIONS.workshop;
      return demoOk(list, { total: list.length, page: 1, limit: 20, totalPages: 1, unreadCount: list.filter((n) => !n.isRead).length });
    }
    return requestEnvelope(api.get('/workshop-admin/notifications', { params }));
  },
  markNotificationRead: (id) =>
    isDemoModeActive() ? demoOk({ _id: id, isRead: true }) : requestEnvelope(api.patch(`/workshop-admin/notifications/${id}/read`)),
  markAllNotificationsRead: () =>
    isDemoModeActive() ? demoOk({ ok: true }) : requestEnvelope(api.patch('/workshop-admin/notifications/read-all')),

  // Dashboard & Analytics
  getDashboard: () =>
    isDemoModeActive() ? demoOk(DEMO_WORKSHOP_ANALYTICS.dashboard) : requestEnvelope(api.get('/workshop-admin/dashboard')),
  getAnalytics: (params = {}) =>
    isDemoModeActive() ? demoOk(DEMO_WORKSHOP_ANALYTICS.analytics) : requestEnvelope(api.get('/workshop-admin/analytics', { params })),

  // Capacity & Slots
  getCapacity: (params = {}) =>
    isDemoModeActive() ? demoOk(DEMO_CAPACITY) : requestEnvelope(api.get('/workshop-admin/capacity', { params })),
  upsertCapacity: (payload) =>
    isDemoModeActive() ? demoOk({ _id: `demo-cap-${Date.now()}`, bookedCount: 0, ...payload }) : requestEnvelope(api.put('/workshop-admin/capacity', payload)),
  getCapacityHistory: (params = {}) =>
    isDemoModeActive() ? demoOk(DEMO_CAPACITY_HISTORY) : requestEnvelope(api.get('/workshop-admin/capacity/history', { params })),
  // Always hit real backend for AI capacity predictions — NEVER fake predictions
  getAiCapacityPredictions: (params = {}) =>
    requestEnvelope(api.get('/workshop-admin/capacity/ai-predictions', { params })),

  getSlots: (params = {}) =>
    isDemoModeActive() ? demoOk(DEMO_SLOTS) : requestEnvelope(api.get('/workshop-admin/slots', { params })),
  createSlots: (payload) =>
    isDemoModeActive() ? demoOk(payload.slots || []) : requestEnvelope(api.post('/workshop-admin/slots', payload)),
  deleteSlot: (id) =>
    isDemoModeActive() ? demoOk({ deleted: true }) : requestEnvelope(api.delete(`/workshop-admin/slots/${id}`)),

  // Services & Packages
  getServices: () =>
    isDemoModeActive() ? demoOk(DEMO_WORKSHOP_SERVICES) : requestEnvelope(api.get('/workshop-admin/services')),
  createService: (payload) =>
    isDemoModeActive() ? demoOk({ _id: `demo-srv-${Date.now()}`, isActive: true, ...payload }) : requestEnvelope(api.post('/workshop-admin/services', payload)),
  updateService: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/workshop-admin/services/${id}`, payload)),
  deleteService: (id) =>
    isDemoModeActive() ? demoOk({ deleted: true }) : requestEnvelope(api.delete(`/workshop-admin/services/${id}`)),

  getPackages: () =>
    isDemoModeActive() ? demoOk(DEMO_PACKAGES) : requestEnvelope(api.get('/workshop-admin/packages')),
  createPackage: (payload) =>
    isDemoModeActive() ? demoOk({ _id: `demo-pkg-${Date.now()}`, isActive: true, ...payload }) : requestEnvelope(api.post('/workshop-admin/packages', payload)),
  updatePackage: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/workshop-admin/packages/${id}`, payload)),
  deletePackage: (id) =>
    isDemoModeActive() ? demoOk({ deleted: true }) : requestEnvelope(api.delete(`/workshop-admin/packages/${id}`)),

  // Bookings
  getBookings: (params = {}) => {
    if (isDemoModeActive()) {
      const list = params.status ? DEMO_BOOKINGS.filter((b) => b.status === params.status) : DEMO_BOOKINGS;
      return demoOk(list, { total: list.length, page: 1, limit: 20, totalPages: 1 });
    }
    return requestEnvelope(api.get('/workshop-admin/bookings', { params }));
  },
  getBooking: (id) =>
    isDemoModeActive()
      ? demoOk(DEMO_BOOKINGS.find((b) => b._id === id) || DEMO_BOOKINGS[0])
      : requestEnvelope(api.get(`/workshop-admin/bookings/${id}`)),
  updateBookingStatus: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/workshop-admin/bookings/${id}/status`, payload)),
  assignMechanic: (bookingId, payload) =>
    isDemoModeActive() ? demoOk({ bookingId, ...payload }) : requestEnvelope(api.post(`/workshop-admin/bookings/${bookingId}/assign-mechanic`, payload)),

  // Mechanics & Assignments
  getMechanics: () =>
    isDemoModeActive() ? demoOk(DEMO_MECHANICS) : requestEnvelope(api.get('/workshop-admin/mechanics')),
  createMechanic: (payload) =>
    isDemoModeActive() ? demoOk({ _id: `demo-mech-${Date.now()}`, availabilityStatus: 'available', activeJobsCount: 0, ...payload }) : requestEnvelope(api.post('/workshop-admin/mechanics', payload)),
  updateMechanic: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/workshop-admin/mechanics/${id}`, payload)),
  deleteMechanic: (id) =>
    isDemoModeActive() ? demoOk({ deleted: true }) : requestEnvelope(api.delete(`/workshop-admin/mechanics/${id}`)),

  getAssignments: (params = {}) =>
    isDemoModeActive() ? demoOk(DEMO_ASSIGNMENTS, { total: DEMO_ASSIGNMENTS.length, page: 1, limit: 20, totalPages: 1 }) : requestEnvelope(api.get('/workshop-admin/assignments', { params })),
  updateAssignmentStatus: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/workshop-admin/assignments/${id}/status`, payload)),

  // Roadside
  getRoadside: () => (isDemoModeActive() ? demoOk(DEMO_ROADSIDE) : requestEnvelope(api.get('/workshop-admin/roadside'))),
  updateRoadsideStatus: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/workshop-admin/roadside/${id}/status`, payload)),

  // Customers (scoped to this workshop)
  getCustomers: (params = {}) =>
    isDemoModeActive()
      ? demoOk(
          [
            {
              _id: 'demo-cust-1',
              fullName: 'Aarav Mehta',
              email: 'aarav.mehta@example.com',
              phone: '+91 98450 11223',
              vehiclesCount: 2,
              bookingsCount: 4,
              lastVisit: '2026-12-18',
            },
            {
              _id: 'demo-cust-2',
              fullName: 'Priya Nair',
              email: 'priya.nair@example.com',
              phone: '+91 99001 44556',
              vehiclesCount: 1,
              bookingsCount: 2,
              lastVisit: '2026-12-10',
            },
          ],
          { total: 2, page: 1, limit: 20, totalPages: 1 }
        )
      : requestEnvelope(api.get('/workshop-admin/customers', { params })),

  // Feedback
  getFeedback: () => (isDemoModeActive() ? demoOk(DEMO_FEEDBACK) : requestEnvelope(api.get('/workshop-admin/feedback'))),
  respondFeedback: (id, workshopResponse) =>
    isDemoModeActive() ? demoOk({ _id: id, workshopResponse }) : requestEnvelope(api.patch(`/workshop-admin/feedback/${id}/respond`, { workshopResponse })),

  // Resale Inspections
  getResaleRequests: () => (isDemoModeActive() ? demoOk(DEMO_RESALE) : requestEnvelope(api.get('/workshop-admin/resale-requests'))),
  updateResaleRequest: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/workshop-admin/resale-requests/${id}`, payload)),
};
