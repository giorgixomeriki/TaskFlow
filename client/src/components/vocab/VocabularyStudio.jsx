import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import EnglishConnectGate from '../EnglishConnectGate';
import useSpeech from '../../hooks/useSpeech';
import { getStudio } from '../../services/vocabularyStudioService';
import { usePrefs } from './usePrefs';
import './studio.css';

const StudioContext = createContext(null);
export const useStudio = () => useContext(StudioContext);

const TOAST_MS = 5000;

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
  useEffect(() => { refresh(); }, [refresh, pathname.includes('/practice')]);

  /** @param {{label: string, run: () => void}} [action] */
  const notify = useCallback((message, action) => setToast({ message, action }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const say = useCallback((text, rate) => speech.speak(text, { rate: rate ?? prefs.rate, accent: prefs.accent }), [speech.speak, prefs.rate, prefs.accent]);
  const value = useMemo(() => ({ overview, refresh, notify, say, speech }), [overview, refresh, notify, say, speech.speaking]);

  const inWords = !/\/vocabulary\/(practice|collections|progress)/.test(pathname);
  return (
    <StudioContext.Provider value={value}>
      <div ref={ref} className={`vs${prefs.hideGeorgian ? ' hides-ka' : ''}`} data-theme={prefs.theme}>
        <header className="vs-head">
          <nav className="vs-tabs" aria-label="Vocabulary">
            <NavLink to="/english/vocabulary" className={`vs-tab${inWords ? ' is-active' : ''}`}>Words</NavLink>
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
