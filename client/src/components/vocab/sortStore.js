import { useSyncExternalStore } from 'react';
import { openAccountStores } from './accountStore';
import { merge } from './outbox';
import wordChanges from './wordChanges';

const KEY = 'vocab-sort';

const listeners = new Set();
let owner = null;
let session = null;
const keyOf = (userId) => `${KEY}:${userId}`;

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(keyOf(owner)));
    return saved?.version === 1 ? saved : null;
  } catch { return null; }
}

/** Sessions and unsaved changes belong to one account, not to whoever logs in next on this browser. */
export function setSortOwner(userId) {
  if (userId === owner) return;
  owner = userId;
  wordChanges.open(userId);
  openAccountStores(userId);
  session = null;
  const saved = owner === null ? null : read();
  if (saved) setSession(saved); else listeners.forEach((l) => l());
}

/** Keeps the session on the device and hands its new answers over to be saved. */
export function setSession(next) {
  if (next?.pending.length) wordChanges.add(merge(next.pending)).catch(() => {}); // refused only when the word no longer exists
  session = next && { ...next, pending: [] };
  try { if (session) localStorage.setItem(keyOf(owner), JSON.stringify(session)); else localStorage.removeItem(keyOf(owner)); } catch { /* kept until the page closes */ }
  listeners.forEach((l) => l());
}

const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
export const useSortSession = () => useSyncExternalStore(subscribe, () => session);
