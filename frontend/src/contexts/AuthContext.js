import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';
import { applyTheme, getStoredTheme, normalizeTheme, watchSystemTheme } from '../utils/theme';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    applyTheme(getStoredTheme());
  }, []);

  // ── Bootstrap: restore session ──────────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem('aria_token');
    if (!token) { setLoading(false); return; }

    authAPI.getMe()
      .then(({ data }) => {
        setUser(data.user);
        localStorage.setItem('aria_user', JSON.stringify(data.user));
      })
      .catch(() => {
        localStorage.removeItem('aria_token');
        localStorage.removeItem('aria_user');
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const preferredTheme = normalizeTheme(user?.preferences?.theme || getStoredTheme());
    applyTheme(preferredTheme);

    return watchSystemTheme(() => {
      if (normalizeTheme(localStorage.getItem('aria_theme')) === 'auto') {
        applyTheme('auto');
      }
    });
  }, [user?.preferences?.theme]);

  const register = useCallback(async (name, email, password) => {
    setError(null);
    const { data } = await authAPI.register({ name, email, password });
    localStorage.setItem('aria_token', data.token);
    localStorage.setItem('aria_user', JSON.stringify(data.user));
    applyTheme(normalizeTheme(data.user?.preferences?.theme));
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(async (email, password) => {
    setError(null);
    const { data } = await authAPI.login({ email, password });
    localStorage.setItem('aria_token', data.token);
    localStorage.setItem('aria_user', JSON.stringify(data.user));
    applyTheme(normalizeTheme(data.user?.preferences?.theme));
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('aria_token');
    localStorage.removeItem('aria_user');
    applyTheme(getStoredTheme());
    setUser(null);
  }, []);

  const updatePreferences = useCallback(async (prefs) => {
    const { data } = await authAPI.updatePreferences(prefs);
    localStorage.setItem('aria_user', JSON.stringify(data.user));
    applyTheme(normalizeTheme(data.user?.preferences?.theme));
    setUser(data.user);
    return data.user;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, error, setError, register, login, logout, updatePreferences }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
