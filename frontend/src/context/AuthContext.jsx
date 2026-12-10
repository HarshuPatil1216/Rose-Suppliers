import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiGet, apiPost } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState({
    loading: true,
    authenticated: false,
    ownerName: 'Prashant Udagire',
    maskedMobile: '+91 *****8245',
    passwordConfigured: true,
  });

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiGet('/auth/status');
      setStatus({ loading: false, ...data });
    } catch {
      setStatus((prev) => ({ ...prev, loading: false, authenticated: false }));
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(
    async (mobileNumber, password) => {
      const data = await apiPost('/auth/login', { mobileNumber, password });
      await refreshAuth();
      return data;
    },
    [refreshAuth]
  );

  const logout = useCallback(async () => {
    try {
      await apiPost('/auth/logout', {});
    } finally {
      await refreshAuth();
    }
  }, [refreshAuth]);

  return (
    <AuthContext.Provider value={{ ...status, refreshAuth, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
