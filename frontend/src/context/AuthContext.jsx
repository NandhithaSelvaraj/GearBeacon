import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  STORAGE_KEYS,
  clearAuthStorage,
  storeTokens,
  getStoredTokens,
  registerLogoutHandler,
  isDemoModeActive,
  setDemoModeActive,
} from '../services/api';
import { authService } from '../services/authService';
import { DEMO_USERS } from '../data/mockData';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredUser());
  const [role, setRole] = useState(() => localStorage.getItem(STORAGE_KEYS.ROLE) || null);
  const [demoMode, setDemoMode] = useState(() => isDemoModeActive());
  const [loading, setLoading] = useState(true);

  const persistSession = useCallback((nextUser, nextRole, tokens) => {
    setUser(nextUser);
    setRole(nextRole);
    try {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(nextUser));
      localStorage.setItem(STORAGE_KEYS.ROLE, nextRole);
    } catch {
      // ignore
    }
    if (tokens) storeTokens(tokens);
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setRole(null);
    clearAuthStorage();
    setDemoModeActive(false);
    setDemoMode(false);
  }, []);

  useEffect(() => {
    registerLogoutHandler(() => {
      clearSession();
    });
  }, [clearSession]);

  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      const { accessToken } = getStoredTokens();
      if (isDemoModeActive()) {
        const storedRole = localStorage.getItem(STORAGE_KEYS.ROLE) || 'customer';
        if (mounted) {
          setDemoMode(true);
          setUser(readStoredUser() || DEMO_USERS[storedRole]);
          setRole(storedRole);
          setLoading(false);
        }
        return;
      }

      if (!accessToken) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        const res = await authService.getMe();
        if (mounted && res.data) {
          const detectedRole = res.data.role || localStorage.getItem(STORAGE_KEYS.ROLE);
          persistSession(res.data, detectedRole);
        }
      } catch {
        // Keep session cleared only if explicitly invalid; interceptor handles 401
      } finally {
        if (mounted) setLoading(false);
      }
    }
    hydrate();
    return () => {
      mounted = false;
    };
  }, [persistSession]);

  const login = useCallback(
    async ({ role: loginRole, email, password }) => {
      setDemoModeActive(false);
      setDemoMode(false);
      const res = await authService.login({ role: loginRole, email, password });
      const { user: apiUser, tokens } = res.data || {};
      persistSession({ ...apiUser, role: loginRole }, loginRole, tokens);
      return apiUser;
    },
    [persistSession]
  );

  const loginWithTokens = useCallback(
    (apiUser, userRole, tokens) => {
      setDemoModeActive(false);
      setDemoMode(false);
      persistSession({ ...apiUser, role: userRole }, userRole, tokens);
    },
    [persistSession]
  );

  const enterDemoMode = useCallback(
    (demoRole = 'customer') => {
      setDemoModeActive(true);
      setDemoMode(true);
      const demoUser = DEMO_USERS[demoRole] || DEMO_USERS.customer;
      persistSession(demoUser, demoRole, {
        accessToken: 'demo-preview-token',
        refreshToken: 'demo-refresh-token',
      });
      return demoUser;
    },
    [persistSession]
  );

  const exitDemoMode = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // always clear local session on logout
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateUser = useCallback(
    (patch) => {
      setUser((prev) => {
        const next = { ...(prev || {}), ...patch };
        try {
          localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isAuthenticated: Boolean(user && role),
        demoMode,
        loading,
        login,
        loginWithTokens,
        logout,
        enterDemoMode,
        exitDemoMode,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
