import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import englishApi from '../services/englishApi';
import api from '../services/api';
import { EN_TOKEN_KEY } from '../constants';

const EnglishAuthContext = createContext(null);

/**
 * English Coach has its own internal session (ASP.NET Identity + rotating
 * refresh-token cookie) but must never surface a second login to the user —
 * a TaskFlow login is the only login. On load this silently tries the PEC
 * refresh cookie first (fast path once one exists in this browser); if
 * there isn't one yet, it asks TaskFlow's own backend to bootstrap a PEC
 * session on the caller's behalf (see server/src/routes/english.routes.js —
 * that call is authorized by the already-logged-in TaskFlow JWT, not by
 * anything English-specific). `status` is 'unavailable' only when the
 * English backend itself can't be reached — never "please connect".
 */
export function EnglishAuthProvider({ children }) {
  const [status, setStatus] = useState('checking'); // checking | ready | unavailable
  const [profile, setProfile] = useState(null);
  const [unavailableReason, setUnavailableReason] = useState('');

  const applySession = useCallback((data) => {
    localStorage.setItem(EN_TOKEN_KEY, data.accessToken);
    setProfile({ userId: data.userId, email: data.email, displayName: data.displayName });
    setStatus('ready');
  }, []);

  const bootstrap = useCallback(async () => {
    setStatus('checking');
    try {
      const { data } = await englishApi.post('/auth/refresh');
      applySession(data);
      return true;
    } catch {
      // No PEC refresh cookie yet in this browser — bootstrap one via
      // TaskFlow's own backend instead of asking the user for anything.
    }

    try {
      const { data } = await api.post('/api/english/bootstrap');
      applySession(data);
      return true;
    } catch (err) {
      localStorage.removeItem(EN_TOKEN_KEY);
      setProfile(null);
      setStatus('unavailable');
      setUnavailableReason(err.response?.data?.message || 'English Coach service is unavailable right now.');
      return false;
    }
  }, [applySession]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const value = { status, profile, unavailableReason, retry: bootstrap };

  return <EnglishAuthContext.Provider value={value}>{children}</EnglishAuthContext.Provider>;
}

export function useEnglishAuth() {
  const ctx = useContext(EnglishAuthContext);
  if (!ctx) throw new Error('useEnglishAuth must be used within EnglishAuthProvider');
  return ctx;
}
