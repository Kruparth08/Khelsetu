import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';

const ROLE_ORDER = ['Admin', 'Organizer', 'Participant', 'Volunteer'];
const ROLE_PATHS = {
  Admin: '/admin',
  Organizer: '/organizer',
  Participant: '/participant',
  Volunteer: '/volunteer',
};

export function getDashboardPath(roles = []) {
  for (const role of ROLE_ORDER) {
    if (roles.includes(role)) {
      return ROLE_PATHS[role];
    }
  }
  return '/';
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const hydrateSession = useCallback(async () => {
    try {
      const res = await authService.me();
      setUser(res.data?.user || null);
    } catch (err) {
      if (err?.code === 'TOKEN_EXPIRED' || err?.status === 401) {
        try {
          const refreshed = await authService.refresh();
          setUser(refreshed.data?.user || null);
          setLoading(false);
          return;
        } catch {
          // No valid refresh session
        }
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const login = useCallback(async (credentials) => {
    const res = await authService.login(credentials);
    const loggedUser = res.data?.user || null;
    setUser(loggedUser);
    return {
      user: loggedUser,
      redirectTo: res.data?.redirectTo || getDashboardPath(loggedUser?.roles),
    };
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const res = await authService.me();
    setUser(res.data?.user || null);
    return res.data?.user || null;
  }, []);

  const roles = user?.roles || [];
  const primaryRole =
    ROLE_ORDER.find((r) => roles.includes(r)) || roles[0] || null;

  const hasRole = useCallback(
    (...allowedRoles) => roles.some((r) => allowedRoles.includes(r)),
    [roles]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        isAuthenticated: Boolean(user),
        roles,
        primaryRole,
        hasRole,
        getDashboardPath: () => getDashboardPath(roles),
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
