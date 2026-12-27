import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import EnglishConnectGate from '../EnglishConnectGate';
import useSpeech from '../../hooks/useSpeech';
import { changePlan as saveChanges, getStudio, preparePlan } from '../../services/vocabularyStudioService';
import offline from '../../offline/offline';
import { reverse } from './outbox';
import SaveState from './SaveState';
import { usePrefs } from './usePrefs';
import wordChanges from './wordChanges';
import { messageOf, plural } from './words';
import './studio.css';

/** The downloads page provides its own, so that exercises work the same without a connection. */
export const StudioContext = createContext(null);
export const useStudio = () => useContext(StudioContext);

const TOAST_MS = 5000;
const UNDO_MS = 9000;
const REFRESH_MS = 700;

const isWords = (pathname) => !/\/vocabulary\/(planner|sort|practice|today|marathon|listen|explore|collections|progress)/.test(pathname);

/**
 * Everything the pages about words share: their changes, the plan, the voice and the notices.
 * The Listening Studio uses it too, so a word saved there behaves the same.
 *
 * @param {{label: string, tabs: import('react').ReactNode, className?: string, isPreparing?: boolean}} props isPreparing: moves unfinished words on and fills the day, if the learner wants that
 */
export function StudioShell({ label, tabs, className = '', isPreparing, children }) {
  const [prefs] = usePrefs();
  const { pathname } = useLocation();
  const ref = useRef(null);
  const [overview, setOverview] = useState(null);
  const [isOffline, setIsOffline] = useState(false);
  const [toast, setToast] = useState(null);
  const speech = useSpeech();

  // Each part scrolls by itself, so the list keeps its place while a word is open.
  useLayoutEffect(() => {
    const fit = () => ref.current?.style.setProperty('--vs-height', `${window.innerHeight - ref.current.getBoundingClientRect().top - window.scrollY}px`);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const refresh = useCallback(() => getStudio().then((o) => { setOverview(o); setIsOffline(false); }).catch(() => setIsOffline(true)), []); // extra information: the lists work without it
  useEffect(() => { refresh(); }, [refresh, /\/(practice|sort|today|marathon|planner)/.test(pathname)]);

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
  const tell = useCallback((news) => watchers.current.forEach((w) => w(news)), []);
  const lastUndo = useRef(null);
  useEffect(() => {
    let timer = null;
    const stop = wordChanges.onSaved((news) => {
      tell(news);
      clearTimeout(timer);
      timer = setTimeout(() => { refresh(); tell({ settled: true }); }, REFRESH_MS);
    });
    return () => { stop(); clearTimeout(timer); };
  }, [refresh, tell]);

  /**
   * Shows a change at once, saves it, and offers to undo it.
   * @param {object[]} words list entries, or only ids for words that aren't loaded
   * @param {{status?: string, inMyWords?: boolean, isPaused?: boolean, isSaved?: boolean}} edit
   * @param {string} [message] none: no notice, and no undo
   */
  const change = useCallback(async (words, edit, message) => {
    const apply = (changes, options) => { tell({ changes }); return wordChanges.add(changes, options); };
    const failed = (err) => { notify(messageOf(err, 'That wasn’t saved. Please try again.')); tell({ isLarge: true }); return null; };
    const isLoaded = words.every((w) => w.id);
    const saved = apply(words.map((w) => ({ id: w.id ?? w, ...edit })), { isWhole: !isLoaded });
    if (message) {
      const undo = async () => {
        lastUndo.current = null;
        try {
          const before = isLoaded ? words.map((w) => reverse(w, edit)) : (await saved).before;
          const undone = apply(before);
          notify('Undone');
          await undone;
        } catch (err) { failed(err); }
      };
      lastUndo.current = undo;
      notify(message, { label: 'Undo', run: undo });
    }
    try { return await saved; } catch (err) { lastUndo.current = null; return failed(err); }
  }, [notify, tell]);
  const undoLast = useCallback(() => { if (lastUndo.current) { setToast(null); lastUndo.current(); } }, []);

  // ---- The planner ----
  const [planFor, setPlanFor] = useState(null); // the day that words are being picked for in the list
  /**
   * @param {{id: string, from?: string, to?: string}[] | (() => Promise<{changed: number, undo: object[]}>)} changes or a call that makes them on the server
   * @param {(changed: number) => string} message
   * @returns {Promise<number|null>} how many words changed; null if it failed
   */
  const planQueue = useRef(Promise.resolve()); // one after another: choosing words while an undo is being saved would see a full day
  const changePlan = useCallback(async (changes, message, nothing = 'Those words are already planned for that day') => {
    const run = (work) => {
      const result = planQueue.current.then(work);
      planQueue.current = result.catch(() => {});
      return result.then((r) => { tell({ isPlan: true }); refresh(); return r; });
    };
    try {
      const { changed, undo } = await run(typeof changes === 'function' ? changes : () => saveChanges(changes));
      const takeBack = async () => {
        lastUndo.current = null;
        try { await run(() => saveChanges(undo)); notify('Undone'); } catch (err) { notify(messageOf(err, 'That couldn’t be undone. Please try again.')); }
      };
      if (changed) { lastUndo.current = takeBack; notify(message(changed), { label: 'Undo', run: takeBack }); } else notify(nothing);
      return changed;
    } catch (err) { tell({ isPlan: true }); notify(messageOf(err, 'The plan wasn’t saved. Please try again.')); return null; }
  }, [notify, refresh, tell]);

  /** What the learner wants done once a day by itself. The server does it at most once. */
  const prepare = useCallback(async () => {
    try {
      await offline.flush(); // words studied without a connection aren't unfinished
      const { moved, chosen } = await preparePlan();
      if (!moved && !chosen) return;
      notify([moved && `${plural(moved, 'unfinished word')} moved on`, chosen && `${plural(chosen, 'word')} chosen for today`].filter(Boolean).join(', '));
      tell({ isPlan: true });
      refresh();
    } catch { /* the planner works without it, and the next visit tries again */ }
  }, [notify, refresh, tell]);
  useEffect(() => offline.onSent(() => { tell({ isPlan: true }); refresh(); }), [tell, refresh]);
  const today = overview?.plan.date;
  useEffect(() => { if (today && isPreparing) prepare(); }, [today, isPreparing, prepare]);

  const say = useCallback((text, rate) => speech.speak(text, { rate: rate ?? prefs.rate, accent: prefs.accent }), [speech.speak, prefs.rate, prefs.accent]);
  const value = useMemo(() => ({ overview, isOffline, refresh, notify, say, speech, change, undoLast, watchWords, changePlan, planFor, setPlanFor, prepare }), [overview, isOffline, refresh, notify, say, speech.speaking, change, undoLast, watchWords, changePlan, planFor, prepare]);

  const inWords = isWords(pathname);
  useEffect(() => { if (!inWords) setPlanFor(null); }, [inWords]);
  return (
    <StudioContext.Provider value={value}>
      <div ref={ref} className={`vs ${className}${prefs.hideGeorgian ? ' hides-ka' : ''}`} data-theme={prefs.theme}>
        <header className="vs-head">
          <nav className="vs-tabs" aria-label={label}>
            {tabs}
            <SaveState />
          </nav>
        </header>
        {children}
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

function Tabs() {
  const { pathname } = useLocation();
  return (
    <>
      <NavLink to="/english/vocabulary" className={`vs-tab${isWords(pathname) ? ' is-active' : ''}`}>Words</NavLink>
      <NavLink to="/english/vocabulary/planner" className={({ isActive }) => `vs-tab${isActive ? ' is-active' : ''}`}>Planner</NavLink>
      <NavLink to="/english/vocabulary/sort" className={({ isActive }) => `vs-tab${isActive ? ' is-active' : ''}`}>Quick sort</NavLink>
      <NavLink to="/english/vocabulary/practice" className={`vs-tab${/\/vocabulary\/(practice|today|marathon)/.test(pathname) ? ' is-active' : ''}`}>Practice</NavLink>
      <NavLink to="/english/vocabulary/explore" className={`vs-tab${/\/vocabulary\/(explore|listen)/.test(pathname) ? ' is-active' : ''}`}>Explore</NavLink>
      <NavLink to="/english/vocabulary/collections" className={({ isActive }) => `vs-tab${isActive ? ' is-active' : ''}`}>Collections</NavLink>
      <NavLink to="/english/vocabulary/progress" className={({ isActive }) => `vs-tab${isActive ? ' is-active' : ''}`}>Progress</NavLink>
    </>
  );
}

export default function VocabularyStudio() {
  return <EnglishConnectGate><StudioShell label="Vocabulary" tabs={<Tabs />} isPreparing><Outlet /></StudioShell></EnglishConnectGate>;
}
