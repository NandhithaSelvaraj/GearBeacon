import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'gb_access_token',
  REFRESH_TOKEN: 'gb_refresh_token',
  USER: 'gb_user',
  ROLE: 'gb_role',
  DEMO_MODE: 'gb_demo_mode',
};

export const isDemoModeActive = () => {
  try {
    return sessionStorage.getItem(STORAGE_KEYS.DEMO_MODE) === 'true';
  } catch {
    return false;
  }
};

export const setDemoModeActive = (active) => {
  try {
    if (active) {
      sessionStorage.setItem(STORAGE_KEYS.DEMO_MODE, 'true');
    } else {
      sessionStorage.removeItem(STORAGE_KEYS.DEMO_MODE);
    }
  } catch {
    // ignore storage quota errors
  }
};

export function getStoredTokens() {
  try {
    return {
      accessToken: localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN),
      refreshToken: localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN),
    };
  } catch {
    return { accessToken: null, refreshToken: null };
  }
}

export function storeTokens(tokens) {
  if (!tokens) return;
  try {
    if (tokens.accessToken) localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, tokens.accessToken);
    if (tokens.refreshToken) localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, tokens.refreshToken);
  } catch {
    // ignore
  }
}

export function clearAuthStorage() {
  try {
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    localStorage.removeItem(STORAGE_KEYS.ROLE);
  } catch {
    // ignore
  }
}

/**
 * Normalized API error wrapper so UI components always receive
 * { status, code, userMessage, details, isNetworkError }.
 */
export function normalizeApiError(error) {
  if (!error?.response) {
    return {
      status: 0,
      code: 'NETWORK_ERROR',
      userMessage:
        'Unable to reach the GearBeacon backend API. Check that the server is running or switch to Demo Preview Mode to inspect the UI with sample data.',
      details: [],
      isNetworkError: true,
    };
  }

  const { status, data } = error.response;
  const errPayload = data?.error || {};
  return {
    status,
    code: errPayload.code || `HTTP_${status}`,
    userMessage: errPayload.message || data?.message || `Request failed with status ${status}`,
    details: Array.isArray(errPayload.details) ? errPayload.details : [],
    isNetworkError: false,
  };
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const { accessToken } = getStoredTokens();
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Single-flight refresh queue to handle concurrent 401 TOKEN_EXPIRED responses
let isRefreshing = false;
let pendingQueue = [];
let onForceLogout = null;

export function registerLogoutHandler(fn) {
  onForceLogout = fn;
}

function resolveQueue(error, newAccessToken = null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(newAccessToken);
  });
  pendingQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config || {};
    const status = error.response?.status;
    const code = error.response?.data?.error?.code;

    if (
      status === 401 &&
      code === 'TOKEN_EXPIRED' &&
      !originalRequest._retry &&
      !String(originalRequest.url || '').includes('/auth/refresh') &&
      !isDemoModeActive()
    ) {
      const { refreshToken } = getStoredTokens();
      if (!refreshToken) {
        clearAuthStorage();
        if (onForceLogout) onForceLogout();
        return Promise.reject(normalizeApiError(error));
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((newToken) => {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          { refreshToken },
          { withCredentials: true, headers: { 'Content-Type': 'application/json' } }
        );
        const tokens = res.data?.data?.tokens;
        if (!tokens?.accessToken || !tokens?.refreshToken) {
          throw new Error('Refresh response missing rotated tokens');
        }
        storeTokens(tokens);
        resolveQueue(null, tokens.accessToken);
        originalRequest.headers.Authorization = `Bearer ${tokens.accessToken}`;
        return api(originalRequest);
      } catch (refreshErr) {
        resolveQueue(refreshErr, null);
        clearAuthStorage();
        if (onForceLogout) onForceLogout();
        return Promise.reject(normalizeApiError(refreshErr));
      } finally {
        isRefreshing = false;
      }
    }

    if (
      status === 401 &&
      ['TOKEN_MISSING', 'TOKEN_INVALID', 'TOKEN_REVOKED'].includes(code) &&
      !isDemoModeActive()
    ) {
      clearAuthStorage();
      if (onForceLogout) onForceLogout();
    }

    return Promise.reject(normalizeApiError(error));
  }
);

/** Helper returning { data, meta, message } directly from the standard backend envelope */
export async function requestEnvelope(promise) {
  const res = await promise;
  return {
    data: res.data?.data,
    meta: res.data?.meta || null,
    message: res.data?.message || '',
  };
}

export async function checkBackendHealth() {
  try {
    const res = await api.get('/health', { timeout: 5000 });
    return { reachable: true, ...res.data };
  } catch (err) {
    return { reachable: false, error: err };
  }
}
