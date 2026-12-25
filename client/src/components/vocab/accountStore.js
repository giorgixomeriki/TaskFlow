import { useSyncExternalStore } from 'react';

const stores = new Set();
let owner = null;

/**
 * One value kept on this device for the account that is signed in.
 * @template T
 * @param {T} fallback
 */
export default function accountStore(name, fallback) {
  const listeners = new Set();
  let value = fallback;
  const key = () => `${name}:${owner}`;
  const tell = () => listeners.forEach((l) => l());
  const store = {
    open() { try { value = JSON.parse(localStorage.getItem(key())) ?? fallback; } catch { value = fallback; } tell(); },
    get: () => value,
    set(next) {
      value = next ?? fallback;
      try { if (next === null) localStorage.removeItem(key()); else localStorage.setItem(key(), JSON.stringify(next)); } catch { /* kept until the page closes */ }
      tell();
    },
  };
  const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
  store.use = () => useSyncExternalStore(subscribe, store.get);
  stores.add(store);
  if (owner !== null) store.open();
  return store;
}

export function openAccountStores(userId) {
  owner = userId;
  stores.forEach((s) => s.open());
}
