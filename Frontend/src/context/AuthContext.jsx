import { useCallback, useEffect, useMemo, useState } from 'react';
import { setUnauthorizedHandler } from '../services/api';
import { fetchCurrentUser, loginAdmin, logoutAdmin } from '../services/authService';
import { AuthContext } from './authContextValue';

/**
 * Provides authenticated admin session state across the React component tree.
 * Authentication uses HttpOnly cookies validated against GET /api/auth/me on startup.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Clear local user state whenever any protected API request receives HTTP 401
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Rehydrate the active session from the backend HttpOnly cookie on initial load
  useEffect(() => {
    let isCancelled = false;

    async function restoreSession() {
      try {
        const profile = await fetchCurrentUser();
        if (!isCancelled) {
          setUser(profile);
        }
      } catch {
        if (!isCancelled) {
          setUser(null);
        }
      } finally {
        if (!isCancelled) {
          setIsAuthLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      isCancelled = true;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await loginAdmin(credentials);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutAdmin();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAuthLoading,
      login,
      logout,
    }),
    [user, isAuthLoading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
