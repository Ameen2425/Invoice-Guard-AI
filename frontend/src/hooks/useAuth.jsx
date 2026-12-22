import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, getStoredTokens, setStoredTokens } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const tokens = getStoredTokens();
    if (!tokens?.access) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await authApi.me();
      setUser(res.data);
    } catch {
      setStoredTokens(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
    const handleExpired = () => {
      setUser(null);
      setStoredTokens(null);
    };
    window.addEventListener('ig:auth-expired', handleExpired);
    return () => window.removeEventListener('ig:auth-expired', handleExpired);
  }, [loadUser]);

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    setStoredTokens({ access: res.data.access, refresh: res.data.refresh });
    setUser(res.data.user);
    return res.data.user;
  };

  const applyAuthSession = (data) => {
    setStoredTokens({ access: data.access, refresh: data.refresh });
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    setStoredTokens({ access: res.data.access, refresh: res.data.refresh });
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    const tokens = getStoredTokens();
    try {
      if (tokens?.refresh) {
        await authApi.logout(tokens.refresh);
      }
    } catch {
      // Clear local session regardless of server token state
    } finally {
      setStoredTokens(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, applyAuthSession, register, logout, refreshUser: loadUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
