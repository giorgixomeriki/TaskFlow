import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'vocab-prefs';
const RECENT_KEY = 'vocab-recent';
const DEFAULTS = { view: 'compact', hideGeorgian: false, autoPlay: false, accent: 'US', rate: 0.95, theme: 'dark', sortGeorgian: false, minutes: 15, newPerDay: 10, hideNotes: false, cardFront: 'en', cardHides: [], pictures: true, listenRate: 1 };

const listeners = new Set();
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private browsing: kept until the page closes */ } };

let prefs = { ...DEFAULTS, ...read(KEY, {}) };
let recent = read(RECENT_KEY, []);
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
const changed = () => listeners.forEach((l) => l());

/** How the learner likes the studio, remembered on this device. */
export function usePrefs() {
  const value = useSyncExternalStore(subscribe, () => prefs);
  const set = useCallback((change) => { prefs = { ...prefs, ...change }; write(KEY, prefs); changed(); }, []);
  return [value, set];
}

const MAX_RECENT = 8;
export function useRecentSearches() {
  const value = useSyncExternalStore(subscribe, () => recent);
  const add = useCallback((text) => {
    const search = text.trim();
    if (search.length < 2) return;
    recent = [search, ...recent.filter((r) => r.toLowerCase() !== search.toLowerCase())].slice(0, MAX_RECENT);
    write(RECENT_KEY, recent);
    changed();
  }, []);
  const clear = useCallback(() => { recent = []; write(RECENT_KEY, recent); changed(); }, []);
  return [value, add, clear];
}
