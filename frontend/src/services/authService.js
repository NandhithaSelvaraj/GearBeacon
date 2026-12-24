import { api, isDemoModeActive, requestEnvelope } from './api';
import { DEMO_USERS } from '../data/mockData';

export const authService = {
  async login({ role, email, password }) {
    if (isDemoModeActive()) {
      const user = DEMO_USERS[role] || DEMO_USERS.customer;
      return {
        data: { user, tokens: { accessToken: 'demo-preview-token', refreshToken: 'demo-refresh-token' } },
        message: 'Entered Demo Preview Mode (sample data only)',
      };
    }
    return requestEnvelope(api.post('/auth/login', { role, email, password }));
  },

  async registerCustomer(payload) {
    return requestEnvelope(api.post('/auth/register/customer', payload));
  },

  async registerWorkshop(payload) {
    return requestEnvelope(api.post('/auth/register/workshop', payload));
  },

  async logout() {
    if (isDemoModeActive()) return { message: 'Exited demo session' };
    return requestEnvelope(api.post('/auth/logout'));
  },

  async getMe() {
    return requestEnvelope(api.get('/auth/me'));
  },

  async requestOtp({ role, email, purpose }) {
    return requestEnvelope(api.post('/auth/otp/request', { role, email, purpose }));
  },

  async verifyOtp({ role, email, otp }) {
    return requestEnvelope(api.post('/auth/otp/verify', { role, email, otp }));
  },

  async loginWithOtp({ role, email, otp }) {
    return requestEnvelope(api.post('/auth/otp/login', { role, email, otp }));
  },

  async resetPassword({ role, email, otp, newPassword }) {
    return requestEnvelope(api.post('/auth/password/reset', { role, email, otp, newPassword }));
  },

  async changePassword({ currentPassword, newPassword }) {
    return requestEnvelope(api.post('/auth/password/change', { currentPassword, newPassword }));
  },
};
