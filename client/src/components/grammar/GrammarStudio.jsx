import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import useSpeech from '../../hooks/useSpeech';
import { grammarOffline } from '../../offline/offline';
import { getGrammarStudio, setGrammarStatus } from '../../services/englishGrammarService';
import EnglishConnectGate from '../EnglishConnectGate';
import LoadError from '../LoadError';
import LoadingSpinner from '../LoadingSpinner';
import { usePrefs } from '../vocab/usePrefs';
import { messageOf } from '../vocab/words';
import { HOME, STATUSES } from './grammar';
import '../vocab/studio.css';
import '../learn/learn.css';
import './grammar.css';

const GrammarContext = createContext(null);
export const useGrammar = () => useContext(GrammarContext);
const TOAST_MS = 5000;

const TABS = [['', 'Overview'], ['/topics', 'Topics'], ['/compare', 'Compare'], ['/practice', 'Practice'], ['/sheets', 'Cheat sheets'], ['/progress', 'Progress']];

function Studio() {
  const [prefs] = usePrefs();
  const { pathname } = useLocation();
  const ref = useRef(null);
  const [studio, setStudio] = useState(null);
  const [isFailed, setIsFailed] = useState(false);
  const [toast, setToast] = useState('');
  const speech = useSpeech();

  // Each page scrolls by itself, so a list keeps its place while a topic is open.
  useLayoutEffect(() => {
    const fit = () => ref.current?.style.setProperty('--vs-height', `${window.innerHeight - ref.current.getBoundingClientRect().top - window.scrollY}px`);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  // On a phone the tabs are wider than the screen.
  useEffect(() => { const tab = ref.current.querySelector('.vs-tab.is-active'); if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - (tab.parentElement.clientWidth - tab.offsetWidth) / 2; }, [pathname]);
  useEffect(() => { if (!toast) return undefined; const timer = setTimeout(() => setToast(''), TOAST_MS); return () => clearTimeout(timer); }, [toast]);

  const reload = useCallback(async () => {
    setIsFailed(false);
    try {
      await grammarOffline.flush(); // what was practised without a connection belongs in these numbers
      setStudio(await getGrammarStudio());
    } catch { setIsFailed(true); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => grammarOffline.onSent(() => { getGrammarStudio().then(setStudio).catch(() => {}); }), []);

  const setStatus = useCallback(async (slug, status) => {
    let before;
    const show = (self) => setStudio((s) => ({ ...s, topics: s.topics.map((t) => { if (t.slug !== slug) return t; before ??= t.self; return { ...t, self }; }) }));
    show(status);
    try {
      await setGrammarStatus(slug, status);
      setToast(status === 'NotAssessed' ? 'Your opinion was taken back' : `Marked as ${STATUSES[status].toLowerCase()}. Your answers decide about mastery.`);
      setStudio(await getGrammarStudio()); // what comes next may be different now
    } catch (err) { if (before) show(before); setToast(messageOf(err, 'That wasn’t saved. Please try again.')); }
  }, []);

  const say = useCallback((text) => speech.speak(text, { rate: prefs.rate, accent: prefs.accent }), [speech.speak, prefs.rate, prefs.accent]);
  const value = useMemo(() => ({ studio, reload, notify: setToast, say, setStatus }), [studio, reload, say, setStatus]);
  return (
    <GrammarContext.Provider value={value}>
      <div ref={ref} className={`vs gs${prefs.hideGeorgian ? ' hides-ka' : ''}`} data-theme={prefs.theme}>
        <header className="vs-head">
          <nav className="vs-tabs" aria-label="Grammar">
            {TABS.map(([path, name]) => <NavLink key={path} end={!path} to={`${HOME}${path}`} className={({ isActive }) => `vs-tab${isActive ? ' is-active' : ''}`}>{name}</NavLink>)}
            <NavLink to="/english/vocabulary/planner" className="vs-tab">Planner</NavLink>
          </nav>
        </header>
        <div className="gs-body">
          {studio ? <Outlet /> : <div className="vs-page">{isFailed ? <LoadError message="Grammar could not be loaded. The server may still be waking up." onRetry={reload} /> : <LoadingSpinner />}</div>}
        </div>
        {toast && <div className="vs-toast" role="status"><span>{toast}</span></div>}
      </div>
    </GrammarContext.Provider>
  );
}

export default function GrammarStudio() {
  return <EnglishConnectGate><Studio /></EnglishConnectGate>;
}
