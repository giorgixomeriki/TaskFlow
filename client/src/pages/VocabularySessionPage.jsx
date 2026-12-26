import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import { bests, isFresh, keepRunning, missedWords, running } from '../components/vocab/learnStores';
import Player, { Results } from '../components/vocab/Player';
import { buildDay, buildMarathon, pack, rolesOf, unpack, updateBest } from '../components/vocab/sessions';
import { onDay } from '../components/vocab/plan';
import { usePrefs } from '../components/vocab/usePrefs';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { FIELDS, FLAGS, LEVELS, STAGE_NAMES, STATES, STATUSES, TYPES, messageOf, plural, topicName } from '../components/vocab/words';
import { filterBody, filterParams, getFamilies, pickPracticeWords, planDay, studyWords } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const MINUTES = [10, 15, 30, 45, 60];
const NEW_PER_DAY = [5, 10, 15, 20, 30];
const LENGTHS = [10, 25, 50, 100];
const SECONDS_EACH = 15;
const MOST_CHOSEN = 50;
const SOURCES = { mine: ['My Words', { flags: ['InMyWords'] }], difficult: ['Difficult words', { flags: ['Difficult'] }], all: ['The whole library', {}] };
const LOAD_ERROR = 'The session could not be prepared. The server may still be waking up.';

const Chips = ({ label, options, value, onChange, text = String }) => (
  <section>
    <h2 className="vs-h2" style={{ marginBottom: 8 }}>{label}</h2>
    <div className="vs-row" role="group" aria-label={label}>{options.map((o) => <button key={o} type="button" className={`vs-chip${value === o ? ' is-on' : ''}`} aria-pressed={value === o} onClick={() => onChange(o)}>{text(o)}</button>)}</div>
  </section>
);

const ROLES = [['Review', 'review', 'reviews'], ['New', 'new word', 'new words'], ['Missed', 'word you missed', 'words you missed'], ['Difficult', 'difficult word', 'difficult words'], ['Refresh', 'word to refresh', 'words to refresh']];
const describe = (roles) => ROLES.map(([role, one, many]) => [roles.filter((r) => r === role).length, one, many]).filter(([n]) => n).map(([n, one, many]) => plural(n, one, many)).join(', ');

async function createDay({ prefs, filterKey, wordIds, plan }) {
  let set;
  let roles;
  if (wordIds) {
    set = await pickPracticeWords({ mode: 'Selected', wordIds: wordIds.slice(0, MOST_CHOSEN), size: MOST_CHOSEN });
    roles = rolesOf(set.words);
  } else {
    ({ set, roles } = plan ?? await planDay({ ...planBody(prefs, filterKey) }));
  }
  if (!set.words.length) return null;
  // Starting is the decision to learn these words, so their first answers count.
  const added = set.words.filter((w, i) => roles[i] === 'New' && w.item.state === 'Unseen').map((w) => w.item.id);
  if (added.length) await studyWords(added);
  return { questions: buildDay(set, roles, prefs.minutes), about: describe(roles) };
}
const planBody = (prefs, filterKey) => ({ minutes: prefs.minutes, newPerDay: prefs.newPerDay, filter: filterBody(new URLSearchParams(filterKey)), missedIds: missedWords.get() });

async function createMarathon({ source, length, isTimed }) {
  const [, filter] = SOURCES[source];
  const [set, families] = await Promise.all([pickPracticeWords({ mode: 'Random', size: 50, filter }), getFamilies().then((d) => d.content).catch(() => [])]);
  const waiting = new Set(missedWords.get());
  const weight = ({ item }) => (waiting.has(item.id) ? 0 : item.isDue ? 1 : 2);
  const questions = buildMarathon({ ...set, words: [...set.words].sort((a, b) => weight(a) - weight(b)) }, families, length);
  return questions.length ? { questions, length, seconds: isTimed ? questions.length * SECONDS_EACH : undefined } : null;
}

function DaySetup({ filterKey, onStart, busy }) {
  const [prefs, setPrefs] = usePrefs();
  const { overview } = useStudio();
  const [plan, setPlan] = useState(null);
  const [failed, setFailed] = useState(false);
  const params = new URLSearchParams(filterKey);
  const names = [...params].filter(([k]) => k !== 'sort').map(([k, v]) => ({
    search: `“${v}”`, level: LEVELS.includes(v) ? v : null, type: TYPES[v], topic: topicName(v), state: STATES[v], flag: FLAGS[v], field: FIELDS[v], status: STATUSES[v], stage: STAGE_NAMES[v],
    collection: overview?.collections.find((c) => c.id === v)?.name ?? 'your collection',
  }[k])).filter(Boolean);

  useEffect(() => {
    let on = true;
    setPlan(null);
    setFailed(false);
    planDay(planBody(prefs, filterKey)).then((p) => on && setPlan(p)).catch(() => on && setFailed(true));
    return () => { on = false; };
  }, [prefs.minutes, prefs.newPerDay, filterKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const isEmpty = plan?.set.words.length === 0;
  return (
    <>
      <h1 className="vs-title">{names.length ? 'Study session' : 'Today’s session'}</h1>
      {names.length > 0 && <p>Only from: {names.join(', ')}. <Link to={`${HOME}/today`} className="vs-under">Use all words</Link></p>}
      <Chips label="Time" options={MINUTES} value={prefs.minutes} text={(m) => `${m} min`} onChange={(minutes) => setPrefs({ minutes })} />
      <Chips label="New words a day, at most" options={NEW_PER_DAY} value={prefs.newPerDay} onChange={(newPerDay) => setPrefs({ newPerDay })} />
      <div className="vs-card" role="status" style={{ minHeight: 104 }}>
        {failed ? <LoadError message={LOAD_ERROR} onRetry={() => setPrefs({})} /> : !plan ? <p className="vs-muted">Choosing your words…</p> : isEmpty ? <p>No words are left with these settings.</p> : (
          <>
            <p><strong>{describe(plan.roles)}</strong></p>
            <p className="vs-muted">{plan.reason}{plan.dueLater > 0 && ` ${plural(plan.dueLater, 'more review')} will wait for the next session.`}{plan.newToday > 0 && ` New words started today: ${plan.newToday}.`}</p>
          </>
        )}
      </div>
      <div className="vs-row"><button type="button" className="vs-btn is-primary is-large" disabled={busy || !plan || isEmpty} onClick={() => onStart({ plan })}>Start</button></div>
      <p className="vs-muted">First reviews, then new words, listening and sentences, and a final check. You can stop at any time and continue later.</p>
    </>
  );
}

function MarathonSetup({ onStart, busy }) {
  const { overview } = useStudio();
  const best = bests.use();
  const [length, setLength] = useState(25);
  const [chosen, setSource] = useState(null);
  const [isTimed, setIsTimed] = useState(false);
  const source = chosen ?? (overview?.myWords >= 10 ? 'mine' : 'all');
  return (
    <>
      <h1 className="vs-title">Marathon</h1>
      <p>Recall, listening, spelling, sentences, matching and word forms, all mixed. What you miss comes first in your next session.</p>
      <Chips label="Questions" options={LENGTHS} value={length} onChange={setLength} />
      <Chips label="Words" options={Object.keys(SOURCES)} value={source} text={(s) => SOURCES[s][0]} onChange={setSource} />
      <label className="vs-check"><input type="checkbox" checked={isTimed} onChange={(e) => setIsTimed(e.target.checked)} />Time limit: {Math.round((length * SECONDS_EACH) / 60)} minutes</label>
      {best[length] !== undefined && <p className="vs-muted">Your best for {length} questions: {best[length]}% right.</p>}
      <div className="vs-row"><button type="button" className="vs-btn is-primary is-large" disabled={busy} onClick={() => onStart({ source, length, isTimed })}>Start</button></div>
    </>
  );
}

/** Compares with the best so far, and keeps the new one if it is better. */
function scoreMarathon(result, session) {
  const words = new Set([...result.right, ...result.missed]).size;
  const { bests: next, ...score } = updateBest(bests.get(), { length: session.length, right: Math.max(0, session.questions.length - result.firstMissed), words });
  bests.set(next);
  return score;
}

const MarathonScore = ({ score, length }) => <p>{score.share}% of {length} questions right the first time.{score.isBest ? ' Your best so far.' : score.before !== null ? ` Your best is ${score.before}%.` : ''}{!score.counts && ' With so few different words it doesn’t count as a best.'}</p>;

/** Longer sessions that can be left and continued: today's session and the marathon. */
export default function VocabularySessionPage({ kind }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const { overview, refresh } = useStudio();
  const [prefs] = usePrefs();
  const filterKey = filterParams(params).toString();
  const { wordIds, planDate } = state ?? {}; // planDate: the words are one day's list in the planner
  const wantsStart = params.get('start') === '1';
  const [session, setSession] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const kept = running.use()[kind];
  const waiting = isFresh(kept) ? kept : null;
  const PAGE = `${HOME}/${kind === 'day' ? 'today' : 'marathon'}`;

  const resume = useCallback(() => { const s = running.get()[kind]; setResult(null); setSession({ ...unpack(s), id: s.startedAt }); }, [kind]);
  // Someone who left while the words were loading must not be pulled back.
  const isHere = useRef(false);
  const isStarting = useRef(false);
  useEffect(() => { isHere.current = true; return () => { isHere.current = false; }; }, []);
  const start = useCallback(async (choice = {}) => {
    if (isStarting.current) return;
    isStarting.current = true;
    setBusy(true);
    setError('');
    try {
      const made = await (kind === 'day' ? createDay({ prefs, filterKey, wordIds, ...choice }) : createMarathon(choice));
      if (!isHere.current) return;
      if (!made) { setError(kind === 'day' ? 'There is nothing to study with these settings.' : 'There are no words for this yet. Choose others.'); return; }
      const next = { ...made, startedAt: Date.now(), ...(planDate && { planDate }) };
      keepRunning(kind, pack(next));
      setResult(null);
      setSession({ ...next, id: next.startedAt });
      navigate(`${PAGE}?start=1`, { replace: true, state: null }); // a reload continues instead of starting over
    } catch (err) { setError(messageOf(err, LOAD_ERROR)); } finally { isStarting.current = false; setBusy(false); }
  }, [kind, prefs, filterKey, wordIds, planDate, navigate, PAGE]);

  const isOwnChoice = !!wordIds || !!filterKey;
  useEffect(() => {
    if (!wantsStart || session || busy || error || result) return;
    if (!isOwnChoice && isFresh(running.get()[kind])) resume(); else if (kind === 'day') start();
  }, [wantsStart, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const onProgress = useCallback((progress) => { const s = running.get()[kind]; if (s) keepRunning(kind, { ...s, progress }); }, [kind]);
  const onFinish = useCallback((r) => { keepRunning(kind, null); setResult(kind === 'marathon' ? { ...r, score: scoreMarathon(r, session) } : r); refresh(); }, [kind, session, refresh]);
  const words = useMemo(() => [...new Map(session?.questions.flatMap((q) => q.words ?? [q.word]).filter((w) => !w.item.id.startsWith('text:')).map((w) => [w.item.id, w]) ?? []).values()], [session]);
  const day = session?.planDate;
  const leave = () => { setSession(null); setResult(null); navigate(day ? `${HOME}/planner/${day}` : PAGE, { replace: true }); };
  const name = kind === 'marathon' ? 'Marathon' : day ? `Words for ${onDay(day, overview?.plan.date ?? day)}` : 'Today’s session';

  if (session && result) {
    return (
      <Results activity={kind} result={result} words={words} againLabel={day ? 'Back to the day' : kind === 'day' ? 'Another session' : 'Another marathon'} setupLabel="Back to the words" onAgain={leave} onSetup={() => navigate(HOME)}
        onOpenWord={(id) => navigate(`${HOME}/${id}`)} onMissed={(ids) => navigate(`${HOME}/practice?mode=Selected&activity=battle&start=1`, { state: { wordIds: ids.slice(0, 50) } })}>
        {kind === 'marathon' ? <MarathonScore score={result.score} length={session.length} /> : session.about && <p>{session.about}.</p>}
      </Results>
    );
  }
  if (session) return <Player key={session.id} name={name} questions={session.questions} saved={session.progress} seconds={session.seconds} onProgress={onProgress} onFinish={onFinish} onQuit={leave} />;
  if (wantsStart && !error && (busy || kind === 'day')) return <div className="vs-page"><LoadingSpinner /></div>;
  return (
    <div className="vs-page">
      <div className="vs-stack">
        {error && <LoadError message={error} onRetry={() => { setError(''); if (wantsStart) start(); }} />}
        {waiting && !isOwnChoice && (
          <div className="vs-card vs-row"><p className="vs-grow">You stopped at question {(waiting.progress?.at ?? 0) + 1} of {waiting.progress?.queue.length ?? waiting.questions.length}.</p><button type="button" className="vs-btn is-primary is-large" onClick={resume}>Continue</button></div>
        )}
        {kind === 'day' ? <DaySetup filterKey={filterKey} onStart={start} busy={busy} /> : <MarathonSetup onStart={start} busy={busy} />}
      </div>
    </div>
  );
}
