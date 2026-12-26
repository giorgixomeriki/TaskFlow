import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import Highlight from '../components/vocab/Highlight';
import Icon, { IconButton } from '../components/vocab/Icon';
import { StatusIcon } from '../components/vocab/Status';
import PlanDialog from '../components/vocab/PlanDialog';
import { DECISIONS, currentId, decide, decided, leaveOut, move, newSession, summary, undo } from '../components/vocab/sorting';
import { useSaveState } from '../components/vocab/SaveState';
import { setSession, useSortSession } from '../components/vocab/sortStore';
import useKeys from '../components/vocab/useKeys';
import { usePrefs } from '../components/vocab/usePrefs';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { FIELDS, FLAGS, LEVELS, STAGE_NAMES, STATES, STATUSES, TYPES, messageOf, plural, shuffle, topicName } from '../components/vocab/words';
import wordChanges from '../components/vocab/wordChanges';
import { browseLibrary, filterParams, getLibraryIds, getLibraryItems } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const SIZES = [20, 50, 100];
const DEFAULT_SIZE = 50;
const ORDERS = { Alphabetical: 'A to Z', Easiest: 'Easiest first', Random: 'Random' };
const BATCH = 25;
const AHEAD = 8;

function Setup({ unfinished, onContinue, onStart }) {
  const [params, setParams] = useSearchParams();
  const { overview } = useStudio();
  const [found, setFound] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const chosen = filterParams(params);
  chosen.delete('sort');
  // A list filtered by status was chosen on purpose, so it isn't narrowed to new words again.
  const onlyNew = params.get('assessed') !== '1' && !chosen.has('status');
  if (onlyNew) chosen.append('status', 'NotAssessed');
  const filterKey = chosen.toString();
  const size = params.get('size') === 'all' ? null : Number(params.get('size')) || DEFAULT_SIZE;
  const order = ORDERS[params.get('order')] ? params.get('order') : 'Alphabetical';

  useEffect(() => {
    const abort = new AbortController();
    setError('');
    browseLibrary(filterKey, { page: 1, pageSize: 1, signal: abort.signal }).then(setFound)
      .catch((err) => { if (err.code !== 'ERR_CANCELED') setError(messageOf(err, 'The words could not be loaded. The server may still be waking up.')); });
    return () => abort.abort();
  }, [filterKey]);

  const set = (key, value) => { const next = new URLSearchParams(params); if (value === null) next.delete(key); else next.set(key, value); setParams(next, { replace: true }); };
  const toggleLevel = (level) => {
    const next = new URLSearchParams(params);
    const levels = next.getAll('level');
    next.delete('level');
    (levels.includes(level) ? levels.filter((l) => l !== level) : [...levels, level]).forEach((l) => next.append('level', l));
    setParams(next, { replace: true });
  };
  const start = async () => {
    setBusy(true);
    try {
      const query = new URLSearchParams(filterKey);
      query.set('sort', order === 'Random' ? 'Alphabetical' : order);
      const all = await getLibraryIds(query);
      const ids = (order === 'Random' ? shuffle(all) : all).slice(0, size ?? undefined);
      onStart({ ids, onlyNew });
    } catch (err) { setError(messageOf(err, 'The words could not be loaded. Please try again.')); setBusy(false); }
  };

  const total = found?.totalCount;
  const topics = Object.entries(found?.facets.topics ?? {}).sort((a, b) => b[1] - a[1]);
  const single = (key) => (params.getAll(key).length === 1 ? params.get(key) : '');
  const others = ['search', 'state', 'flag', 'field', 'status', 'stage'].flatMap((key) => params.getAll(key).map((v) => (
    { search: `“${v}”`, state: STATES[v], flag: FLAGS[v], field: FIELDS[v], status: STATUSES[v], stage: STAGE_NAMES[v] }[key])));

  return (
    <div className="vs-page">
      <div className="vs-stack">
        <div>
          <h1 className="vs-title">Quick sort</h1>
          <p className="vs-muted" style={{ marginTop: 4 }}>See one word at a time and say how well you know it. {overview && `${plural(overview.notAssessed, 'word')} not assessed yet.`}</p>
        </div>
        {unfinished && (
          <div className="vs-card vs-row">
            <p className="vs-grow">You stopped at word {(unfinished.at + 1).toLocaleString('en')} of {unfinished.ids.length.toLocaleString('en')}.</p>
            <button type="button" className="vs-btn is-primary" onClick={onContinue}>Continue</button>
          </div>
        )}
        <section>
          <h2 className="vs-h2" style={{ marginBottom: 8 }}>Level</h2>
          <div className="vs-row">
            {LEVELS.map((l) => <button key={l} type="button" className={`vs-chip${params.getAll('level').includes(l) ? ' is-on' : ''}`} aria-pressed={params.getAll('level').includes(l)} onClick={() => toggleLevel(l)}>{l}</button>)}
          </div>
        </section>
        <div className="vs-form"><div className="vs-pair">
          <label>Topic
            <select value={single('topic')} onChange={(e) => set('topic', e.target.value || null)}>
              <option value="">{params.getAll('topic').length > 1 ? 'Several topics' : 'Any topic'}</option>
              {single('topic') && !topics.some(([t]) => t === single('topic')) && <option value={single('topic')}>{topicName(single('topic'))}</option>}
              {topics.map(([t, n]) => <option key={t} value={t}>{topicName(t)} ({n.toLocaleString('en')})</option>)}
            </select>
          </label>
          <label>Kind of word
            <select value={single('type')} onChange={(e) => set('type', e.target.value || null)}>
              <option value="">{params.getAll('type').length > 1 ? 'Several kinds' : 'Any kind'}</option>
              {Object.entries(TYPES).map(([t, label]) => <option key={t} value={t}>{label}</option>)}
            </select>
          </label>
          <label>From
            <select value={params.get('collection') ?? ''} onChange={(e) => set('collection', e.target.value || null)}>
              <option value="">The whole library</option>
              {overview?.collections.filter((c) => c.words > 0).map((c) => <option key={c.id} value={c.id}>{c.name} ({c.words})</option>)}
            </select>
          </label>
          <label>Order
            <select value={order} onChange={(e) => set('order', e.target.value)}>{Object.entries(ORDERS).map(([o, label]) => <option key={o} value={o}>{label}</option>)}</select>
          </label>
        </div></div>
        <section>
          <h2 className="vs-h2" style={{ marginBottom: 8 }}>How many</h2>
          <div className="vs-row">
            {SIZES.map((n) => <button key={n} type="button" className={`vs-chip${size === n ? ' is-on' : ''}`} aria-pressed={size === n} onClick={() => set('size', n)}>{n}</button>)}
            <button type="button" className={`vs-chip${size === null ? ' is-on' : ''}`} aria-pressed={size === null} onClick={() => set('size', 'all')}>All</button>
          </div>
        </section>
        {!params.has('status') && <label className="vs-check"><input type="checkbox" checked={params.get('assessed') === '1'} onChange={(e) => set('assessed', e.target.checked ? '1' : null)} />Include words I have already assessed</label>}
        {others.length > 0 && <p className="vs-muted">Only from: {others.join(', ')}. <Link to={`${HOME}/sort`} style={{ textDecoration: 'underline' }}>Use all words</Link></p>}
        {error && <LoadError message={error} onRetry={() => window.location.reload()} />}
        <div className="vs-row">
          <button type="button" className="vs-btn is-primary is-large" disabled={!total || busy} onClick={start}>{total === undefined ? 'Start' : `Start with ${plural(Math.min(size ?? total, total), 'word')}`}</button>
          <span className="vs-muted" role="status">{total === undefined ? '' : total === 0 ? 'No words left with these settings.' : `${plural(total, 'word')} to choose from`}</span>
        </div>
      </div>
    </div>
  );
}

const FIRST = 10; // new words in one go; more are hard to keep

function Finished({ session, onMore, onSkipped }) {
  const navigate = useNavigate();
  const { counts, assessed, skipped, toLearn, toPlan } = summary(session);
  const [isPlanning, setIsPlanning] = useState(false);
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <h1 className="vs-title">{plural(assessed, 'word')} sorted</h1>
        <div className="vs-stages">
          {Object.entries(DECISIONS).filter(([d]) => counts[d]).map(([d, { status }]) => (
            <Link key={d} to={`${HOME}?status=${status}`} className="vs-card vs-stage"><span className="vs-row"><StatusIcon status={status} />{STATUSES[status]}</span><strong>{counts[d]}</strong></Link>
          ))}
        </div>
        {skipped.length > 0 && <p className="vs-muted">{plural(skipped.length, 'word')} skipped.</p>}
        <div className="vs-row">
          {toLearn.length > 0 && <button type="button" className="vs-btn is-primary is-large" onClick={() => navigate(`${HOME}/today?start=1`, { state: { wordIds: toLearn.slice(0, FIRST) } })}>Start learning {toLearn.length > FIRST ? `the first ${FIRST}` : plural(toLearn.length, 'word')}</button>}
          {toPlan.length > 0 && <button type="button" className="vs-btn is-large" onClick={() => setIsPlanning(true)}>Plan {plural(toPlan.length, 'word')}</button>}
          <button type="button" className={`vs-btn is-large${toLearn.length ? '' : ' is-primary'}`} onClick={onMore}>Sort more words</button>
          {skipped.length > 0 && <button type="button" className="vs-btn is-large" onClick={() => onSkipped(skipped)}>Go through the skipped ones</button>}
        </div>
        {toLearn.length > FIRST && <p className="vs-muted">The other {toLearn.length - FIRST} are in My Words and come first among the new words of your next sessions.</p>}
        {isPlanning && <PlanDialog words={toPlan.map((id) => ({ id }))} title={`Plan ${plural(toPlan.length, 'word')} to learn`} onClose={() => setIsPlanning(false)} />}
      </div>
    </div>
  );
}

function Sorter({ session, onClose }) {
  const saving = useSaveState();
  const { say } = useStudio();
  const [prefs, setPrefs] = usePrefs();
  const [items, setItems] = useState(() => new Map());
  const [error, setError] = useState('');
  const [planned, setPlanned] = useState(null); // the word whose day is being chosen
  const [shown, setShown] = useState({ id: null, georgian: false, meaning: false });
  const loading = useRef(new Set());
  const id = currentId(session);
  const word = items.get(id);
  const answers = useMemo(() => decided(session), [session]);
  const latest = useRef(session);
  latest.current = session;

  const load = useCallback(async () => {
    const { ids, at, onlyNew } = latest.current;
    const wanted = ids.slice(Math.max(0, at - 1), at + BATCH).filter((i) => !loading.current.has(i));
    if (!wanted.length) return;
    wanted.forEach((i) => loading.current.add(i));
    setError('');
    const since = Date.now();
    try {
      const got = new Map((await getLibraryItems(wanted)).map((w) => [w.id, wordChanges.withPending(w, since)]));
      const now = latest.current;
      const done = decided(now);
      const leaving = wanted.filter((i) => !done.has(i) && (!got.has(i) || (onlyNew && got.get(i).status !== 'NotAssessed')));
      setItems((old) => new Map([...old, ...got]));
      if (leaving.length) setSession(leaveOut(now, leaving));
    } catch (err) {
      wanted.forEach((i) => loading.current.delete(i));
      setError(messageOf(err, 'The next words could not be loaded.'));
    }
  }, []);
  const ready = session.ids.slice(session.at, session.at + AHEAD).every((i) => loading.current.has(i)) && loading.current.has(id);
  useEffect(() => { if (id && !ready) load(); }, [id, ready, load]);

  const name = word?.displayWord;
  useEffect(() => { if (prefs.autoPlay && name) say(name); }, [id, name]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = shown.id === id ? shown : { id, georgian: prefs.sortGeorgian, meaning: false };
  const show = (part) => setShown({ ...visible, id, ...part });
  const choose = (decision) => {
    if (!word) return;
    const next = decide(session, word, decision);
    latest.current = next; // two quick key presses must not both see the old word
    setSession(next);
  };
  const go = (by) => setSession(move(session, by));
  const takeBack = () => setSession(undo(session));

  useKeys((key) => {
    const decision = Object.keys(DECISIONS).find((d) => DECISIONS[d].key === key);
    const run = decision ? () => choose(decision)
      : { ArrowRight: () => go(1), ArrowLeft: () => go(-1), ' ': () => show(visible.georgian && visible.meaning ? { georgian: false, meaning: false } : { georgian: true, meaning: true }), p: () => word && say(word.displayWord), u: takeBack, Escape: onClose }[key.length === 1 ? key.toLowerCase() : key];
    if (!run) return undefined;
    run();
    return true;
  });

  const answer = answers.get(id);
  return (
    <div className="vs-sort">
      <div className="vs-row">
        <IconButton icon="close" label="Stop for now (Esc)" onClick={onClose} />
        <div className="vs-grow vs-bar" role="progressbar" aria-label="Words sorted" aria-valuemin={0} aria-valuemax={session.ids.length} aria-valuenow={session.at}><i style={{ width: `${(100 * session.at) / session.ids.length}%` }} /></div>
        <span className="vs-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>{(session.at + 1).toLocaleString('en')} of {session.ids.length.toLocaleString('en')}</span>
        <IconButton icon="undo" label="Undo (U)" disabled={session.log.length === 0} onClick={takeBack} />
      </div>
      {saving.status === 'waiting' && <p className="vs-verdict is-bad" role="alert">{plural(saving.count, 'answer')} not saved yet. You can go on: they are kept on this device and sent when the connection is back.</p>}
      {error && !word ? <LoadError message={error} onRetry={load} /> : (
        <div className="vs-card vs-sort-card" aria-live="polite">
          {word ? (
            <>
              <div className="vs-sort-word">
              <div>
                <h1 lang="en">{word.displayWord}</h1>
                <p className="vs-muted">{[word.ipa, TYPES[word.partOfSpeech].toLowerCase(), word.level].filter(Boolean).join(' · ')}</p>
                {word.state !== 'Unseen' && <p className="vs-muted">In My Words</p>}
              </div>
              {visible.georgian && <p lang="ka" className="vs-sort-ka">{word.georgian}</p>}
              {visible.meaning && (
                <div>
                  <p lang="en">{word.definition}</p>
                  {word.exampleText && <p lang="en" className="vs-muted" style={{ marginTop: 8 }}>“<Highlight text={word.exampleText} search={word.displayWord} />”</p>}
                </div>
              )}
              </div>
              <div className="vs-row">
                <button type="button" className={`vs-btn${visible.georgian ? ' is-on' : ''}`} aria-pressed={visible.georgian} onClick={() => show({ georgian: !visible.georgian })}>Translation</button>
                <button type="button" className={`vs-btn${visible.meaning ? ' is-on' : ''}`} aria-pressed={visible.meaning} onClick={() => show({ meaning: !visible.meaning })}>Definition</button>
                <button type="button" className="vs-btn" onClick={() => say(word.displayWord)}><Icon name="sound" />Listen</button>
                <button type="button" className="vs-btn" onClick={() => setPlanned(word)}><Icon name="calendar" />Plan</button>
              </div>
            </>
          ) : <LoadingSpinner />}
        </div>
      )}
      <div className="vs-decisions">
        {Object.entries(DECISIONS).map(([d, { label, status, key, about }]) => (
          <button key={d} type="button" className={`is-${d}${answer === d ? ' is-on' : ''}`} aria-pressed={answer === d} disabled={!word} title={about} onClick={() => choose(d)}>
            <StatusIcon status={status} /><span>{label}</span><kbd className="vs-wide">{key}</kbd>
          </button>
        ))}
      </div>
      <div className="vs-row vs-sort-nav">
        <button type="button" className="vs-btn is-plain" disabled={session.at === 0} onClick={() => go(-1)}><Icon name="previous" />Previous</button>
        <label className="vs-check"><input type="checkbox" checked={prefs.sortGeorgian} onChange={(e) => setPrefs({ sortGeorgian: e.target.checked })} />Show Georgian</label>
        <button type="button" className="vs-btn is-plain" onClick={() => go(1)}>{answer ? 'Next' : 'Skip for now'}<Icon name="next" /></button>
      </div>
      {planned && <PlanDialog words={[{ id: planned.id }]} title={`Plan “${planned.displayWord}”`} onClose={() => setPlanned(null)} />}
      <p className="vs-muted vs-wide" style={{ textAlign: 'center' }}>Space shows the meaning, P says the word, ← → move, U undoes.</p>
    </div>
  );
}

export default function VocabularySortPage() {
  const session = useSortSession();
  const { refresh } = useStudio();
  const [params, setParams] = useSearchParams();
  const running = params.get('start') === '1' && session;

  const open = (on) => { const next = new URLSearchParams(params); if (on) next.set('start', '1'); else next.delete('start'); setParams(next, { replace: !on }); if (!on) refresh(); };
  const begin = (options) => { setSession(newSession(options)); open(true); };

  if (!running) return <Setup unfinished={session && session.at < session.ids.length ? session : null} onContinue={() => open(true)} onStart={begin} />;
  if (session.at >= session.ids.length) return <Finished session={session} onMore={() => open(false)} onSkipped={(ids) => begin({ ids, onlyNew: session.onlyNew })} />;
  return <Sorter session={session} onClose={() => open(false)} />;
}
