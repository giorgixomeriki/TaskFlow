import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useEnglishAuth } from '../context/EnglishAuthContext';
import offline, { getAccount, useOffline } from './offline';

const AGAIN_MS = 30000;

/** Sends offline answers as soon as there is a connection and the same person is signed in, on whatever page that is. */
export default function OfflineSync() {
  const { user, isAuthenticated, isLoading, retry } = useAuth();
  const { status, retry: retryEnglish } = useEnglishAuth();
  const { waiting, sync } = useOffline();
  const canSend = isAuthenticated && status === 'ready' && user?.id === getAccount()?.id;

  useEffect(() => { offline.connect(canSend ? user.id : null).then(() => canSend && offline.refresh()); }, [canSend, user?.id]);

  useEffect(() => {
    const attempt = () => {
      if (!navigator.onLine || isLoading || document.visibilityState === 'hidden') return;
      if (!isAuthenticated) retry(); else if (status === 'unavailable') retryEnglish(); else offline.flush();
    };
    const onShow = () => { if (document.visibilityState === 'visible') { offline.reload(); if (waiting) attempt(); } };
    window.addEventListener('online', attempt);
    document.addEventListener('visibilitychange', onShow);
    const timer = waiting && (!canSend || sync === 'failed') ? setInterval(attempt, AGAIN_MS) : null;
    return () => { window.removeEventListener('online', attempt); document.removeEventListener('visibilitychange', onShow); clearInterval(timer); };
  }, [isAuthenticated, isLoading, status, retry, retryEnglish, waiting, sync, canSend]);
  return null;
}
