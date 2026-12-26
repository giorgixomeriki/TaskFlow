import { useSyncExternalStore } from 'react';
import { getOfflineDay, sendOfflineRecords } from '../services/vocabularyStudioService';
import { applyAnswers } from '../components/grammar/offlineRun';
import { getOfflineTopic, sendGrammarAnswers } from '../services/englishGrammarService';
import { createOffline } from './createOffline';
import db, { createDb } from './db';

const ACCOUNT_KEY = 'offline-account';
const APP_TIMEOUT_MS = 60000;

/**
 * Who used the app last on this device: only a number and a name, no key to
 * anything. Signing out removes it, and hides the downloads until the same
 * person signs in again.
 */
let account = null;
try { account = JSON.parse(localStorage.getItem(ACCOUNT_KEY)); } catch { /* none */ }
export const getAccount = () => account;
export function setAccount(user) {
  account = user ? { id: user.id, name: user.name } : null;
  try { if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account)); else localStorage.removeItem(ACCOUNT_KEY); } catch { /* kept until the page closes */ }
  offline.open(account?.id ?? null);
  grammarOffline.open(account?.id ?? null);
}

/** The service worker keeps the app's own files. It is ready when all of them are stored. */
async function keepApp() {
  if (!import.meta.env.PROD) return;
  if (!('serviceWorker' in navigator)) throw new Error('Not supported');
  await navigator.serviceWorker.register('/sw.js');
  await Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => { setTimeout(() => reject(new Error('Too slow')), APP_TIMEOUT_MS); })]);
  navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear it when space runs low
}

const alone = (name) => (work) => (navigator.locks ? navigator.locks.request(name, work) : work());

const offline = createOffline({ db, fetchDay: getOfflineDay, send: sendOfflineRecords, keepApp, alone: alone('offline-sync') });
export default offline;
offline.open(account?.id ?? null);

/** Grammar topics: here `days` are topics, and `date` is a topic's slug. */
export const grammarOffline = createOffline({ db: createDb('taskflow-grammar'), fetchDay: getOfflineTopic, send: sendGrammarAnswers, keepApp, alone: alone('offline-grammar-sync'), apply: applyAnswers });
grammarOffline.open(account?.id ?? null);

export const useOffline = () => useSyncExternalStore(offline.subscribe, offline.getState);
export const useGrammarOffline = () => useSyncExternalStore(grammarOffline.subscribe, grammarOffline.getState);

const watchConnection = (listener) => { window.addEventListener('online', listener); window.addEventListener('offline', listener); return () => { window.removeEventListener('online', listener); window.removeEventListener('offline', listener); }; };
export const useIsOnline = () => useSyncExternalStore(watchConnection, () => navigator.onLine);

// Chrome offers to install the app once; keep the offer for the button on the downloads page.
let offer = null;
const offerListeners = new Set();
const setOffer = (next) => { offer = next; offerListeners.forEach((l) => l()); };
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); setOffer(e); });
window.addEventListener('appinstalled', () => setOffer(null));
export const useInstallOffer = () => useSyncExternalStore((l) => { offerListeners.add(l); return () => offerListeners.delete(l); }, () => offer);
export async function install() { const current = offer; setOffer(null); await current?.prompt(); }

export const sizeText = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
/** The device's own day: without a connection there is nobody else to ask. */
export const deviceToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
