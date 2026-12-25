import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import { ACTIVITIES, buildPractice, wordsToFetch } from '../components/vocab/exercises';
import Player, { Results } from '../components/vocab/Player';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { FIELDS, FLAGS, LEVELS, STAGE_NAMES, STATES, STATUSES, TYPES, messageOf, plural, topicName } from '../components/vocab/words';
import { filterBody, filterParams, pickPracticeWords, studyWords } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const MODES = {
  Mixed: ['Reviews and new', 'Mostly words that are due'], Review: ['Due for review', 'Only words that are due'], New: ['New words', 'Near your level'],
  Difficult: ['Difficult words', 'Marked or often forgotten'], Random: ['Any words', 'Chosen at random'],
  Known: ['Words I know', 'Check that you still do'],
};
const SIZES = [5, 10, 15, 20];
const GROUPS = ['Learn', 'Recall', 'Use', 'Games'];

function useSetup() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const wordIds = state?.wordIds;
  const mode = wordIds && params.get('mode') === 'Selected' ? 'Selected' : MODES[params.get('mode')] ? params.get('mode') : 'Mixed';
  const activity = ACTIVITIES[params.get('activity')] ? params.get('activity') : mode === 'New' ? 'learn' : mode === 'Known' ? 'type' : mode === 'Selected' ? 'learn' : 'mixed';
  const size = mode === 'Selected' ? wordIds.length : Math.min(50, Math.max(1, Number(params.get('size')) || 10));
  const set = (change, options) => {
    const next = new URLSearchParams(params);
    Object.entries(change).forEach(([k, v]) => (v === null ? next.delete(k) : next.set(k, v)));
    setParams(next, { replace: true, state, ...options });
  };
  return { params, mode, activity, size, wordIds, set, state };
}

function Setup({ setup }) {
  const { overview } = useStudio();
  const { params, mode, activity, size, wordIds, set, state } = setup;
  const filter = filterParams(params);
  const collections = overview?.collections.filter((c) => c.words > 0) ?? [];
  const level = filter.getAll('level');
  const others = ['search', 'type', 'topic', 'state', 'flag', 'field', 'status', 'stage'].flatMap((key) => filter.getAll(key).map((v) => (
    { search: `“${v}”`, type: TYPES[v], topic: topicName(v), state: STATES[v], flag: FLAGS[v], field: FIELDS[v], status: STATUSES[v], stage: STAGE_NAMES[v] }[key])));
  const noneDue = overview?.due === 0;
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <h1 className="vs-title">Practice</h1>
        {mode !== 'Selected' && (
          <div className="vs-choices">
            <Link to={`${HOME}/today`} className="vs-option">Today’s session<small>Reviews, new words and a final check, chosen for you</small></Link>
            <Link to={`${HOME}/marathon`} className="vs-option">Marathon<small>10 to 100 mixed questions</small></Link>
            <Link to={`${HOME}/listen`} className="vs-option">Walk and listen<small>Hands-free: hear words, meanings and examples</small></Link>
          </div>
        )}
        {mode === 'Selected' ? (
          <div className="vs-row"><p>{plural(wordIds.length, 'chosen word')}</p><button type="button" className="vs-btn is-plain" onClick={() => set({ mode: null }, { state: null })}>Choose other words</button></div>
        ) : (
          <>
            <section>
              <h2 className="vs-h2" style={{ marginBottom: 10 }}>Words</h2>
              <div className="vs-choices">
                {Object.entries(MODES).map(([m, [name, about]]) => (
                  <button key={m} type="button" className={`vs-option${mode === m ? ' is-on' : ''}`} aria-pressed={mode === m} onClick={() => set({ mode: m })}>{name}<small>{m === 'Review' && overview ? (noneDue ? 'None right now' : `${overview.due} waiting`) : about}</small></button>
                ))}
              </div>
            </section>
            <div className="vs-row">
              <select aria-label="From" value={filter.get('collection') ?? ''} onChange={(e) => set({ collection: e.target.value || null })}>
                <option value="">The whole library</option>
                {collections.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.words})</option>)}
              </select>
              <select aria-label="Level" value={level.length === 1 ? level[0] : ''} onChange={(e) => set({ level: e.target.value || null })}>
                <option value="">{level.length > 1 ? level.join(', ') : 'Any level'}</option>
                {LEVELS.map((l) => <option key={l}>{l}</option>)}
              </select>
              {SIZES.map((n) => <button key={n} type="button" className={`vs-chip${size === n ? ' is-on' : ''}`} aria-pressed={size === n} onClick={() => set({ size: n })}>{n} words</button>)}
              {mode === 'New' && overview && <span className="vs-muted">Suggested today: {overview.newWords.count}. {overview.newWords.reason}</span>}
              {(mode === 'New' || mode === 'Mixed') && <span className="vs-muted">Words you marked as known aren’t offered as new.</span>}
            </div>
            {others.length > 0 && (
              <p className="vs-muted">Only from: {others.join(', ')}. <Link to={`${HOME}/practice?mode=${mode}`} style={{ textDecoration: 'underline' }}>Use all words</Link></p>
            )}
          </>
        )}
        {GROUPS.map((group) => (
          <section key={group}>
            <h2 className="vs-h2" style={{ marginBottom: 10 }}>{group}</h2>
            <div className="vs-choices">
              {Object.entries(ACTIVITIES).filter(([, a]) => a.group === group).map(([key, a]) => (
                <button key={key} type="button" className={`vs-option${activity === key ? ' is-on' : ''}`} aria-pressed={activity === key} onClick={() => set({ activity: key })}>{a.name}<small>{a.about}</small></button>
              ))}
            </div>
          </section>
        ))}
        <div className="vs-start">
          <button type="button" className="vs-btn is-primary is-large" onClick={() => set({ activity, start: 1 }, { replace: false, state })}>Start: {ACTIVITIES[activity].name}</button>
          <span className="vs-muted">{ACTIVITIES[activity].recall ? 'Words that are due get a new review date.' : 'Just for practice: review dates stay as they are.'}</span>
        </div>
        <p className="vs-muted">Your earlier matching rounds and their scores are in <Link to={`${HOME}/matching`} style={{ textDecoration: 'underline' }}>Matching rounds</Link>.</p>
      </div>
    </div>
  );
}

const nothingFor = (activity, mode) => (mode === 'Review' ? 'No words are due with these settings.'
  : mode === 'Known' ? 'You haven’t marked any words as known with these settings.'
  : mode === 'Difficult' ? 'No difficult words yet. Mark a word as difficult, or it will appear here after you forget it a few times.'
  : ACTIVITIES[activity].relation ? 'None of these words has a checked synonym or antonym in the library.' : 'None of these words fits this activity.');

function Session({ setup }) {
  const navigate = useNavigate();
  const { refresh } = useStudio();
  const { params, mode, activity, size, wordIds, set } = setup;
  const [round, setRound] = useState({ number: 0, ids: null });
  const [practice, setPractice] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const filterKey = filterParams(params).toString();
  const idsKey = (round.ids ?? (mode === 'Selected' ? wordIds : null))?.join(',') ?? '';

  useEffect(() => {
    let on = true;
    setPractice(null);
    setResult(null);
    setError('');
    (async () => {
      const { types, relation } = ACTIVITIES[activity];
      const body = filterBody(new URLSearchParams(filterKey));
      const ids = idsKey ? idsKey.split(',') : null;
      try {
        const picked = await pickPracticeWords({
          mode: ids ? 'Selected' : mode, wordIds: ids, size: wordsToFetch(activity, size), relation: ids ? null : relation ?? null,
          filter: { ...body, types: types && !body.types ? types : body.types },
        });
        const made = buildPractice(activity, picked, size);
        // Step-by-step learning is a decision to study these words, so their first answers count.
        if (activity === 'learn' && made.words.length) await studyWords(made.words.map((w) => w.item.id));
        if (on) setPractice(made);
      } catch (err) { if (on) setError(messageOf(err, 'The practice could not be loaded. The server may still be waking up.')); }
    })();
    return () => { on = false; };
  }, [round, activity, mode, size, filterKey, idsKey]);

  const onFinish = useCallback((r) => { setResult(r); refresh(); }, [refresh]);
  const leave = () => set({ start: null });

  if (error) return <div className="vs-page"><LoadError message={error} onRetry={() => setRound({ ...round, number: round.number + 1 })} /></div>;
  if (!practice) return <div className="vs-page"><LoadingSpinner /></div>;
  if (practice.questions.length === 0) {
    return <div className="vs-page"><div className="vs-empty"><h2 className="vs-h2">Nothing to practise here</h2><p className="vs-muted">{nothingFor(activity, mode)}</p><button type="button" className="vs-btn is-primary" onClick={leave}>Change settings</button></div></div>;
  }
  if (result) {
    return (
      <Results activity={activity} isCheck={mode === 'Known'} result={result} words={practice.words} onSetup={leave} onOpenWord={(id) => navigate(`${HOME}/${id}`)}
        onAgain={() => (mode === 'Selected' ? leave() : setRound({ number: round.number + 1, ids: null }))} onMissed={(ids) => setRound({ number: round.number + 1, ids })} />
    );
  }
  return <Player key={round.number} activity={activity} questions={practice.questions} onFinish={onFinish} onQuit={leave} />;
}

export default function VocabularyPracticePage() {
  const setup = useSetup();
  const running = useMemo(() => setup.params.get('start') === '1', [setup.params]);
  return running ? <Session setup={setup} /> : <Setup setup={setup} />;
}
