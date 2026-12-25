import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import EnglishConnectGate from '../EnglishConnectGate';
import useSpeech from '../../hooks/useSpeech';
import { getStudio, setWordStates } from '../../services/vocabularyStudioService';
import { usePrefs } from './usePrefs';
import { messageOf } from './words';
import './studio.css';

const StudioContext = createContext(null);
export const useStudio = () => useContext(StudioContext);

const TOAST_MS = 5000;
const UNDO_MS = 9000;
const REFRESH_MS = 700;

function Studio() {
  const [prefs] = usePrefs();
  const { pathname } = useLocation();
  const ref = useRef(null);
  const [overview, setOverview] = useState(null);
  const [toast, setToast] = useState(null);
  const speech = useSpeech();

  // Each part scrolls by itself, so the list keeps its place while a word is open.
  useLayoutEffect(() => {
    const fit = () => ref.current?.style.setProperty('--vs-height', `${window.innerHeight - ref.current.getBoundingClientRect().top - window.scrollY}px`);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const refresh = useCallback(() => getStudio().then(setOverview).catch(() => {}), []); // extra information: the lists work without it
  useEffect(() => { refresh(); }, [refresh, /\/(practice|sort)/.test(pathname)]);

  /** @param {{label: string, run: () => void}} [action] */
  const notify = useCallback((message, action) => setToast({ message, action }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), toast.action ? UNDO_MS : TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  // ---- Changing words: status, My Words, pause ----
  const watchers = useRef(new Set());
  const watchWords = useCallback((watcher) => { watchers.current.add(watcher); return () => watchers.current.delete(watcher); }, []);
  const saving = useRef(Promise.resolve()); // one at a time, so quick changes to a word arrive in order
  const waiting = useRef(new Map());
  const lastUndo = useRef(null);
  const timer = useRef(null);
  const send = useCallback((words) => {
    const count = (by) => words.forEach(({ id }) => waiting.current.set(id, (waiting.current.get(id) ?? 0) + by));
    count(1);
    const work = saving.current.then(() => setWordStates(words)).then((result) => {
      count(-1);
      const items = Object.fromEntries(Object.entries(result.items).filter(([id]) => !waiting.current.get(id))); // a newer change is still on its way
      watchers.current.forEach((w) => w({ items, isLarge: words.length > 0 && Object.keys(result.items).length === 0 }));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { refresh(); watchers.current.forEach((w) => w({ settled: true })); }, REFRESH_MS);
      return result;
    }, (error) => { count(-1); throw error; });
    saving.current = work.catch(() => {});
    return work;
  }, [refresh]);

  /**
   * Shows a change at once, saves it, and offers to undo it.
   * @param {object[]} words list entries, or only ids for words that aren't loaded
   * @param {{status?: string, inMyWords?: boolean, isPaused?: boolean}} edit
   */
  const change = useCallback(async (words, edit, message) => {
    const ids = words.map((w) => w.id ?? w);
    watchers.current.forEach((w) => w({ ids, edit }));
    const saved = send(ids.map((id) => ({ id, ...edit })));
    const undo = () => {
      lastUndo.current = null;
      saved.then((r) => send(r.before)).then(() => notify('Undone')).catch(() => notify('That couldn’t be undone. Please try again.', { label: 'Undo', run: undo }));
    };
    lastUndo.current = undo;
    notify(message, { label: 'Undo', run: undo });
    try { return await saved; } catch (err) {
      if (lastUndo.current === undo) lastUndo.current = null;
      notify(messageOf(err, 'That wasn’t saved. Please try again.'));
      watchers.current.forEach((w) => w({ items: Object.fromEntries(words.filter((x) => x.id).map((x) => [x.id, x])), isLarge: words.some((x) => !x.id) }));
      return null;
    }
  }, [send, notify]);
  const undoLast = useCallback(() => { if (lastUndo.current) { setToast(null); lastUndo.current(); } }, []);

  const say = useCallback((text, rate) => speech.speak(text, { rate: rate ?? prefs.rate, accent: prefs.accent }), [speech.speak, prefs.rate, prefs.accent]);
  const value = useMemo(() => ({ overview, refresh, notify, say, speech, change, undoLast, watchWords }), [overview, refresh, notify, say, speech.speaking, change, undoLast, watchWords]);

  const inWords = !/\/vocabulary\/(sort|practice|collections|progress)/.test(pathname);
  return (
    <StudioContext.Provider value={value}>
      <div ref={ref} className={`vs${prefs.hideGeorgian ? ' hides-ka' : ''}`} data-theme={prefs.theme}>
        <header className="vs-head">
          <nav className="vs-tabs" aria-label="Vocabulary">
            <NavLink to="/english/vocabulary" className={`vs-tab${inWords ? ' is-active' : ''}`}>Words</NavLink>
            <NavLink to="/english/vocabulary/sort" className={({ isActive }) => `vs-tab${isActive ? ' is-active' : ''}`}>Quick sort</NavLink>
            <NavLink to="/english/vocabulary/practice" className={({ isActive }) => `vs-tab${isActive ? ' is-active' : ''}`}>Practice</NavLink>
            <NavLink to="/english/vocabulary/collections" className={({ isActive }) => `vs-tab${isActive ? ' is-active' : ''}`}>Collections</NavLink>
            <NavLink to="/english/vocabulary/progress" className={({ isActive }) => `vs-tab${isActive ? ' is-active' : ''}`}>Progress</NavLink>
          </nav>
        </header>
        <Outlet />
        {toast && (
          <div className="vs-toast" role="status">
            <span>{toast.message}</span>
            {toast.action && <button type="button" className="vs-btn" onClick={() => { setToast(null); toast.action.run(); }}>{toast.action.label}</button>}
          </div>
        )}
      </div>
    </StudioContext.Provider>
  );
}

export default function VocabularyStudio() {
  return <EnglishConnectGate><Studio /></EnglishConnectGate>;
}
