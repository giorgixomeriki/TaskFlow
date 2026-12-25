import { useSyncExternalStore } from 'react';
import { setWordStates } from '../../services/vocabularyStudioService';
import { toSend } from './sorting';

const KEY = 'vocab-sort';
const RETRY_MS = 5000;

const listeners = new Set();
let owner = null;
let session = null;
let failed = false;
let sending = false;
let retry = null;
let snapshot = { session, failed };

const keyOf = (userId) => `${KEY}:${userId}`;

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(keyOf(owner)));
    return saved?.version === 1 ? saved : null;
  } catch { return null; }
}

function publish() {
  snapshot = { session, failed };
  listeners.forEach((l) => l());
}

/**
 * Sessions belong to one account. Without this, answers still waiting to be
 * saved could end up with whoever logs in next on this browser.
 */
export function setSortOwner(userId) {
  if (userId === owner) return;
  owner = userId;
  clearTimeout(retry);
  session = owner === null ? null : read();
  failed = false;
  publish();
}

/** Lives outside the page, so decisions are still saved when the learner leaves right after the last one. */
export function setSession(next) {
  session = next;
  try { if (next) localStorage.setItem(keyOf(owner), JSON.stringify(next)); else localStorage.removeItem(keyOf(owner)); } catch { /* kept until the page closes */ }
  publish();
  flush();
}

export async function flush() {
  if (sending || !session?.pending.length) return;
  sending = true;
  clearTimeout(retry);
  const batch = session.pending;
  const sender = owner;
  try {
    await setWordStates(toSend(batch));
    sending = false;
    if (owner !== sender) return;
    failed = false;
    if (session) setSession({ ...session, pending: session.pending.slice(batch.length) }); // decisions made meanwhile are sent next
  } catch (error) {
    sending = false;
    if (owner !== sender) return;
    if (error.response?.status === 404 && batch.length > 1) { await flushOneByOne(batch); return; }
    if (error.response?.status === 404) { setSession({ ...session, pending: session.pending.slice(batch.length) }); return; } // the word no longer exists
    failed = true;
    publish();
    retry = setTimeout(flush, RETRY_MS);
  }
}

/** One word that no longer exists must not hold back the others. */
async function flushOneByOne(batch) {
  sending = true;
  const sender = owner;
  let done = 0;
  try {
    for (const change of batch) {
      if (owner !== sender) break;
      try { await setWordStates([change]); } catch (error) { if (error.response?.status !== 404) throw error; }
      done += 1;
    }
  } catch { if (owner === sender) { failed = true; retry = setTimeout(flush, RETRY_MS); } }
  sending = false;
  if (owner !== sender) return;
  setSession({ ...session, pending: session.pending.slice(done) });
}

if (typeof window !== 'undefined') window.addEventListener('online', flush);

const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
export const useSortSession = () => useSyncExternalStore(subscribe, () => snapshot);
