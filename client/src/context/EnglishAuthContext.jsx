import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { EN_TOKEN_KEY } from '../constants';
import { useAuth } from './AuthContext';

const EnglishAuthContext = createContext(null);

/**
 * English Coach has its own internal session (ASP.NET Identity + rotating
 * refresh-token cookie) but must never surface a second login to the user —
 * a TaskFlow login is the only login. On load it asks TaskFlow's own backend
 * to open a PEC session (see server/src/routes/english.routes.js), which
 * checks that this TaskFlow account is allowed to use English Coach. The PEC
 * refresh cookie is never used to start a session here: it can outlive the
 * TaskFlow login that created it, so trusting it would skip that check. It
 * only renews an approved session (see englishApi.js). `status` is
 * 'unavailable' when the backend can't be reached or refuses this account.
 */
export function EnglishAuthProvider({ children }) {
  const { isAuthenticated } = useAuth();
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

  // Tied to the TaskFlow login: nothing to bootstrap before it exists, and a
  // logout must drop the previous person's English profile from memory.
  useEffect(() => {
    if (isAuthenticated) {
      bootstrap();
    } else {
      setProfile(null);
      setStatus('checking');
    }
  }, [isAuthenticated, bootstrap]);

  const value = { status, profile, unavailableReason, retry: bootstrap };

  return <EnglishAuthContext.Provider value={value}>{children}</EnglishAuthContext.Provider>;
}

export function useEnglishAuth() {
  const ctx = useContext(EnglishAuthContext);
  if (!ctx) throw new Error('useEnglishAuth must be used within EnglishAuthProvider');
  return ctx;
}
