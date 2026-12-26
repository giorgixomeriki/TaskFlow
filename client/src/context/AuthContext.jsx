import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import englishApi from '../services/englishApi';
import { setSortOwner } from '../components/vocab/sortStore';
import { EN_TOKEN_KEY, TOKEN_KEY } from '../constants';
import { setAccount } from '../offline/offline';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]               = useState(null);
  const [isLoading, setIsLoading]     = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isUnreachable, setIsUnreachable] = useState(false); // there may well be a valid login, but no server to ask

  const check = useCallback(async () => {
    try {
      const { data } = await api.get('/api/auth/me');
      setAccount(data.user);
      setUser(data.user);
      setIsAuthenticated(true);
      setIsUnreachable(false);
      return true;
    } catch (err) {
      const isRefused = err.response?.status === 401;
      setIsUnreachable(!isRefused);
      return isRefused;
    }
  }, []);
  /** For when the connection is back. */
  const retry = useCallback(() => { if (localStorage.getItem(TOKEN_KEY)) check(); }, [check]);

  // Verify stored token on app mount
  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) {
        setIsLoading(false);
        return;
      }

      // The free-tier API sleeps when idle and can fail or time out while it
      // wakes. Only a 401 means the token is bad (the axios interceptor clears
      // it); anything else is retried, and the token is kept either way.
      for (let attempt = 1; attempt <= 4; attempt += 1) {
        if (await check() || attempt === 4 || !navigator.onLine) break;
        await wait(attempt * 3000);
      }
      setIsLoading(false);
    };

    initAuth();
  }, [check]);

  const userId = user?.id ?? null;
  useEffect(() => setSortOwner(userId), [userId]);

  const login = useCallback((userData, token) => {
    localStorage.setItem(TOKEN_KEY, token);
    setAccount(userData);
    setUser(userData);
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(() => {
    // English Coach keeps its own refresh cookie. Left behind, it would hand
    // this person's learning data to whoever logs in next on this browser.
    englishApi.post('/auth/logout').catch(() => {});
    localStorage.removeItem(EN_TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    setAccount(null);
    setIsUnreachable(false);
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const value = {
    user,
    isLoading,
    isAuthenticated,
    isUnreachable,
    retry,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
