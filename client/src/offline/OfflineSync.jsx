import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useEnglishAuth } from '../context/EnglishAuthContext';
import offline, { getAccount, grammarOffline, listeningOffline, useGrammarOffline, useListeningOffline, useOffline } from './offline';

const AGAIN_MS = 30000;
const ALL = [offline, grammarOffline, listeningOffline];

/** Sends offline answers as soon as there is a connection and the same person is signed in, on whatever page that is. */
export default function OfflineSync() {
  const { user, isAuthenticated, isLoading, retry } = useAuth();
  const { status, retry: retryEnglish } = useEnglishAuth();
  const words = useOffline();
  const grammar = useGrammarOffline();
  const listening = useListeningOffline();
  const waiting = words.waiting + grammar.waiting + listening.waiting;
  const isStuck = [words, grammar, listening].some((o) => o.sync === 'failed');
  const canSend = isAuthenticated && status === 'ready' && user?.id === getAccount()?.id;

  useEffect(() => { ALL.forEach((o) => o.connect(canSend ? user.id : null).then(() => canSend && o.refresh())); }, [canSend, user?.id]);

  useEffect(() => {
    const attempt = () => {
      if (!navigator.onLine || isLoading || document.visibilityState === 'hidden') return;
      if (!isAuthenticated) retry(); else if (status === 'unavailable') retryEnglish(); else ALL.forEach((o) => o.flush());
    };
    const onShow = () => { if (document.visibilityState === 'visible') { ALL.forEach((o) => o.reload()); if (waiting) attempt(); } };
    window.addEventListener('online', attempt);
    document.addEventListener('visibilitychange', onShow);
    const timer = waiting && (!canSend || isStuck) ? setInterval(attempt, AGAIN_MS) : null;
    return () => { window.removeEventListener('online', attempt); document.removeEventListener('visibilitychange', onShow); clearInterval(timer); };
  }, [isAuthenticated, isLoading, status, retry, retryEnglish, waiting, isStuck, canSend]);
  return null;
}
