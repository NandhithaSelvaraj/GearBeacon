import { api, isDemoModeActive, requestEnvelope } from './api';
import {
  DEMO_USERS,
  DEMO_WORKSHOPS,
  DEMO_VEHICLES,
  DEMO_CATALOG_SERVICES,
  DEMO_BOOKINGS,
  DEMO_CLAIMS,
  DEMO_ROADSIDE,
  DEMO_RESALE,
  DEMO_FEEDBACK,
  DEMO_NOTIFICATIONS,
  DEMO_ADMIN_ANALYTICS,
  DEMO_ADMIN_CUSTOMERS,
} from '../data/mockData';

const demoOk = (data, meta = null) =>
  Promise.resolve({ data, meta, message: 'Sample preview data', isDemo: true });

export const overallAdminService = {
  getProfile: () => (isDemoModeActive() ? demoOk(DEMO_USERS.admin) : requestEnvelope(api.get('/admin/profile'))),
  updateProfile: (payload) =>
    isDemoModeActive() ? demoOk({ ...DEMO_USERS.admin, ...payload }) : requestEnvelope(api.patch('/admin/profile', payload)),

  getNotifications: (params = {}) => {
    if (isDemoModeActive()) {
      const list = DEMO_NOTIFICATIONS.admin;
      return demoOk(list, { total: list.length, page: 1, limit: 20, totalPages: 1, unreadCount: list.filter((n) => !n.isRead).length });
    }
    return requestEnvelope(api.get('/admin/notifications', { params }));
  },
  markNotificationRead: (id) =>
    isDemoModeActive() ? demoOk({ _id: id, isRead: true }) : requestEnvelope(api.patch(`/admin/notifications/${id}/read`)),
  markAllNotificationsRead: () =>
    isDemoModeActive() ? demoOk({ ok: true }) : requestEnvelope(api.patch('/admin/notifications/read-all')),
  broadcastNotification: (payload) =>
    isDemoModeActive() ? demoOk({ sent: true, ...payload }) : requestEnvelope(api.post('/admin/notifications/broadcast', payload)),

  getCustomers: (params = {}) =>
    isDemoModeActive()
      ? demoOk(DEMO_ADMIN_CUSTOMERS, { total: DEMO_ADMIN_CUSTOMERS.length, page: 1, limit: 20, totalPages: 1 })
      : requestEnvelope(api.get('/admin/customers', { params })),
  updateCustomerStatus: (id, isActive) =>
    isDemoModeActive() ? demoOk({ _id: id, isActive }) : requestEnvelope(api.patch(`/admin/customers/${id}/status`, { isActive })),

  getWorkshops: (params = {}) => {
    if (isDemoModeActive()) {
      const list = params.approvalStatus
        ? DEMO_WORKSHOPS.filter((w) => w.approvalStatus === params.approvalStatus)
        : DEMO_WORKSHOPS;
      return demoOk(list, { total: list.length, page: 1, limit: 20, totalPages: 1 });
    }
    return requestEnvelope(api.get('/admin/workshops', { params }));
  },
  updateWorkshopApproval: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/admin/workshops/${id}/approval`, payload)),

  getVehicles: (params = {}) =>
    isDemoModeActive()
      ? demoOk(DEMO_VEHICLES, { total: DEMO_VEHICLES.length, page: 1, limit: 20, totalPages: 1 })
      : requestEnvelope(api.get('/admin/vehicles', { params })),
  updateVehicleStatus: (id, isActive) =>
    isDemoModeActive() ? demoOk({ _id: id, isActive }) : requestEnvelope(api.patch(`/admin/vehicles/${id}/status`, { isActive })),

  getServices: () =>
    isDemoModeActive() ? demoOk(DEMO_CATALOG_SERVICES) : requestEnvelope(api.get('/admin/services')),
  createService: (payload) =>
    isDemoModeActive() ? demoOk({ _id: `demo-cat-${Date.now()}`, isActive: true, ...payload }) : requestEnvelope(api.post('/admin/services', payload)),
  updateService: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/admin/services/${id}`, payload)),
  deleteService: (id) =>
    isDemoModeActive() ? demoOk({ deleted: true }) : requestEnvelope(api.delete(`/admin/services/${id}`)),

  getBookings: (params = {}) =>
    isDemoModeActive()
      ? demoOk(DEMO_BOOKINGS, { total: DEMO_BOOKINGS.length, page: 1, limit: 20, totalPages: 1 })
      : requestEnvelope(api.get('/admin/bookings', { params })),
  updateBookingStatus: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/admin/bookings/${id}/status`, payload)),

  getClaims: (params = {}) =>
    isDemoModeActive()
      ? demoOk(DEMO_CLAIMS, { total: DEMO_CLAIMS.length, page: 1, limit: 20, totalPages: 1 })
      : requestEnvelope(api.get('/admin/claims', { params })),
  reviewClaim: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/admin/claims/${id}/review`, payload)),

  getRoadside: (params = {}) =>
    isDemoModeActive()
      ? demoOk(DEMO_ROADSIDE, { total: DEMO_ROADSIDE.length, page: 1, limit: 20, totalPages: 1 })
      : requestEnvelope(api.get('/admin/roadside', { params })),

  getResaleRequests: (params = {}) =>
    isDemoModeActive()
      ? demoOk(DEMO_RESALE, { total: DEMO_RESALE.length, page: 1, limit: 20, totalPages: 1 })
      : requestEnvelope(api.get('/admin/resale-requests', { params })),

  getFeedback: (params = {}) => {
    if (isDemoModeActive()) {
      const list = params.type ? DEMO_FEEDBACK.filter((f) => f.type === params.type) : DEMO_FEEDBACK;
      return demoOk(list, { total: list.length, page: 1, limit: 20, totalPages: 1 });
    }
    return requestEnvelope(api.get('/admin/feedback', { params }));
  },
  resolveFeedback: (id, payload) =>
    isDemoModeActive() ? demoOk({ _id: id, ...payload }) : requestEnvelope(api.patch(`/admin/feedback/${id}`, payload)),

  getAnalytics: () =>
    isDemoModeActive() ? demoOk(DEMO_ADMIN_ANALYTICS.analytics) : requestEnvelope(api.get('/admin/analytics')),
  getReportsSummary: (params = {}) =>
    isDemoModeActive() ? demoOk(DEMO_ADMIN_ANALYTICS.report) : requestEnvelope(api.get('/admin/reports/summary', { params })),
};
