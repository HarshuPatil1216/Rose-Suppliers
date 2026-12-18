import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiGet, apiPost } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState({
    loading: true,
    authenticated: false,
    sessionError: '',
    ownerName: 'Prashant Udagire',
    maskedMobile: '+91 *****8245',
    passwordConfigured: true,
  });

  const refreshAuth = useCallback(async () => {
    setStatus((prev) => ({ ...prev, loading: true, sessionError: '' }));
    try {
      const data = await apiGet('/auth/status', { timeoutMs: 12000 });
      setStatus({
        loading: false,
        sessionError: '',
        authenticated: Boolean(data?.authenticated),
        ownerName: data?.ownerName || 'Prashant Udagire',
        maskedMobile: data?.maskedMobile || '+91 *****8245',
        passwordConfigured: data?.passwordConfigured ?? true,
      });
      return data;
    } catch (err) {
      setStatus((prev) => ({
        ...prev,
        loading: false,
        authenticated: false,
        sessionError:
          err?.message || 'Unable to verify session with the server. Please try again.',
      }));
      return null;
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(async (mobileNumber, password) => {
    const data = await apiPost('/auth/login', { mobileNumber, password }, { timeoutMs: 20000 });
    const verified = await apiGet('/auth/status', { timeoutMs: 12000 });
    if (!verified?.authenticated) {
      setStatus((prev) => ({
        ...prev,
        loading: false,
        authenticated: false,
        sessionError: '',
      }));
      throw new Error(
        'Sign-in succeeded, but your browser blocked the session cookie. Please enable cookies for this site and try again.'
      );
    }
    setStatus({
      loading: false,
      sessionError: '',
      authenticated: true,
      ownerName: verified.ownerName || 'Prashant Udagire',
      maskedMobile: verified.maskedMobile || '+91 *****8245',
      passwordConfigured: verified.passwordConfigured ?? true,
    });
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiPost('/auth/logout', {}, { timeoutMs: 10000 });
    } catch {
      // Clear local session state even if network request fails
    } finally {
      setStatus((prev) => ({
        ...prev,
        loading: false,
        authenticated: false,
        sessionError: '',
      }));
    }
  }, []);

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
