import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { deviceToday, listeningOffline, useListeningOffline } from '../../offline/offline';
import { getListeningLibrary, getListeningStudio, sendListeningRecords } from '../../services/englishListeningService';
import EnglishConnectGate from '../EnglishConnectGate';
import LoadError from '../LoadError';
import LoadingSpinner from '../LoadingSpinner';
import { StudioShell, useStudio } from '../vocab/VocabularyStudio';
import { plural } from '../vocab/words';
import { HOME, applyChanges, emptyItem, resourcesOf } from './listening';
import Resource from './Resource';
import { ListeningContext } from './useListening';
import '../grammar/grammar.css';
import './listening.css';

const TABS = [['', 'Today'], ['/explore', 'Explore'], ['/levels', 'By level'], ['/topics', 'By topic'], ['/practice', 'Practice'], ['/library', 'My library'], ['/progress', 'Progress']];

function Waiting() {
  const { waiting, sync } = useListeningOffline();
  return waiting > 0 && sync === 'failed' ? <span className="vs-save is-waiting" role="status" title="Kept on this device and sent as soon as the server answers."><span>{plural(waiting, 'change')} not saved yet</span></span> : null;
}

function Tabs() {
  const { pathname } = useLocation();
  const ref = useRef(null);
  // On a phone the tabs are wider than the screen.
  useEffect(() => { const tab = ref.current.parentElement.querySelector('.vs-tab.is-active'); if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - (tab.parentElement.clientWidth - tab.offsetWidth) / 2; }, [pathname]);
  return (
    <>
      <span ref={ref} hidden />
      {TABS.map(([path, name]) => <NavLink key={path} end={!path} to={`${HOME}${path}`} className={({ isActive }) => `vs-tab${isActive ? ' is-active' : ''}`}>{name}</NavLink>)}
      <NavLink to="/english/vocabulary/planner" className="vs-tab">Planner</NavLink>
      <Waiting />
    </>
  );
}

function Studio() {
  const { notify } = useStudio();
  const [resources, setResources] = useState(null);
  const [studio, setStudio] = useState(null);
  const [isFailed, setIsFailed] = useState(false);
  const [params] = useSearchParams();
  const { pathname, state } = useLocation();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setIsFailed(false);
    try {
      await listeningOffline.flush(); // what was done without a connection belongs in these numbers
      const [library, mine] = await Promise.all([getListeningLibrary(), getListeningStudio()]);
      setResources(resourcesOf(library));
      setStudio(mine);
    } catch { setIsFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);
  // Something changed meanwhile isn't in this answer yet; its own sending asks again.
  const renew = useCallback(() => getListeningStudio().then((mine) => { if (!listeningOffline.getState().waiting) setStudio(mine); }).catch(() => {}), []);
  useEffect(() => listeningOffline.onSent(renew), [renew]);

  const record = useCallback(async ({ key, activity, seconds = 0, answers, changes }) => {
    const entry = { key, activity, seconds, answers, changes };
    if (changes) setStudio((s) => ({ ...s, items: [...s.items.filter((i) => i.key !== key), applyChanges(s.items.find((i) => i.key === key) ?? emptyItem(key), changes)] }));
    try { await listeningOffline.add([entry], deviceToday()); } catch {
      // A browser that stores nothing, for example in private browsing.
      try {
        const now = new Date().toISOString();
        await sendListeningRecords({ sentAt: now, records: [{ id: crypto.randomUUID(), at: now, ...entry }] });
        renew();
      } catch { notify('That wasn’t saved. Check your connection and try again.'); }
    }
  }, [notify, renew]);

  const value = useMemo(() => {
    if (!studio || !resources) return null;
    const items = new Map(studio.items.map((i) => [i.key, i]));
    return {
      studio, resources, record, today: studio.today, level: studio.level, byKey: new Map(resources.map((r) => [r.key, r])),
      itemOf: (key) => items.get(key) ?? emptyItem(key), mark: (key, changes) => record({ key, changes }), reload: load, renew, setStudio,
    };
  }, [studio, resources, record, load, renew]);

  const key = params.get('open');
  const close = useCallback(() => {
    if (state?.from) { navigate(state.from); return; }
    const next = new URLSearchParams(params);
    next.delete('open');
    next.delete('step');
    navigate({ pathname, search: next.toString() });
  }, [navigate, params, pathname, state]);
  if (!value) return <div className="vs-page">{isFailed ? <LoadError message="Listening could not be loaded. The server may still be waking up." onRetry={load} /> : <LoadingSpinner />}</div>;
  return (
    <ListeningContext.Provider value={value}>
      <div className="gs-body">
        <div className="ls-under" inert={key ? '' : undefined}><Outlet /></div>
        {key && <div className="gs-over"><Resource key={key} resourceKey={key} firstStep={params.get('step')} onClose={close} /></div>}
      </div>
    </ListeningContext.Provider>
  );
}

export default function ListeningStudio() {
  return <EnglishConnectGate><StudioShell label="Listening" tabs={<Tabs />} className="gs ls"><Studio /></StudioShell></EnglishConnectGate>;
}

/** Lessons used to have pages of their own. */
export function OldListeningAddress() {
  const { slug } = useParams();
  return <Navigate to={`${HOME}/explore?open=l:${encodeURIComponent(slug)}`} replace />;
}
