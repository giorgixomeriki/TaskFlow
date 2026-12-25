import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import ErrorBox from '../components/ErrorBox';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import { ReplaceSession } from '../components/learn/StartPractice';
import { getLearnHome, messageFrom, setDailyMinutes, startLearnSession } from '../services/englishLearnService';

const LENGTHS = [15, 30, 60, 90, 120];

const MODES = [
  { mode: 'Quick', minutes: 10, title: 'Quick practice', text: 'About 10 minutes, a bit of everything' },
  { mode: 'Review', minutes: 20, title: 'Review', text: 'Words and mistakes that are due' },
  { mode: 'Weakness', minutes: 20, title: 'Weak spots', text: 'Only what you get wrong most' },
  { mode: 'Interview', minutes: 30, title: 'Interview practice', text: 'Dialogue, vocabulary and speaking for a job interview' },
];

const MODE_NAMES = { Mission: 'mission', Quick: 'quick practice', Review: 'review', Weakness: 'weak spots session', Interview: 'interview practice', Challenge: 'challenge', Topic: 'topic practice', Boss: 'boss battle' };

const STATUS = {
  NotStarted: ['Not started', ''],
  NeedsWork: ['Needs work', 'is-weak'],
  Practising: ['Practising', 'is-mid'],
  Strong: ['Strong', 'is-strong'],
};

const dayText = (day) => new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function TopicRow({ topic: t, disabled, onPractise }) {
  const [label, tone] = STATUS[t.status];
  const facts = [
    t.recentTotal > 0 && `${t.recentCorrect} of last ${t.recentTotal} right`,
    t.checksHeld > 0 && `lasted through ${t.checksHeld} ${t.checksHeld === 1 ? 'check' : 'checks'}`,
    t.hasSlipped ? 'slipped at the last check' : t.nextCheckOn && `next check from ${dayText(t.nextCheckOn)}`,
  ].filter(Boolean);
  return (
    <div className="en-topic en-line">
      <div>
        <span>{t.title} <span className="en-muted">{t.level}</span></span>
        {facts.length > 0 && <p className="en-muted">{facts.join(' · ')}</p>}
      </div>
      <span className={`en-badge ${tone}`}>{label}</span>
      {onPractise && <button type="button" className="en-outline" disabled={disabled} aria-label={`Practise ${t.title}`} onClick={onPractise}>Practise</button>}
    </div>
  );
}

function Home() {
  const navigate = useNavigate();
  const [home, setHome] = useState(null);
  const [minutes, setMinutes] = useState(null); // null = the learner's daily goal
  const [goal, setGoal] = useState(null); // the saved daily length
  const [savingGoal, setSavingGoal] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [startError, setStartError] = useState('');
  const [starting, setStarting] = useState(false);
  const [replacing, setReplacing] = useState(null); // the start waiting for "yes, end the unfinished one"

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const data = await getLearnHome(minutes);
      setHome(data);
      if (minutes === null) setGoal(data.suggestedMinutes);
    } catch (err) {
      setLoadError(messageFrom(err, 'Your plan could not be loaded. The server may still be waking up.'));
    }
  }, [minutes]);

  useEffect(() => { load(); }, [load]);

  const saveGoal = async () => {
    setSavingGoal(true);
    setStartError('');
    try {
      await setDailyMinutes(minutes);
      setGoal(minutes);
    } catch (err) {
      setStartError(messageFrom(err, 'Your daily length wasn’t saved. Please try again.'));
    }
    setSavingGoal(false);
  };

  const start = async (options) => {
    setStarting(true);
    setStartError('');
    try {
      const session = await startLearnSession(options);
      navigate(`/english/learn/${session.id}`);
    } catch (err) {
      setStartError(messageFrom(err, 'The session could not be started. Please try again.'));
      setReplacing(null);
      setStarting(false);
    }
  };

  if (loadError) return <LoadError message={loadError} onRetry={load} />;
  if (!home) return <LoadingSpinner />;

  const { activeSession: active } = home;
  const chosen = minutes ?? home.suggestedMinutes;
  const alternative = chosen === 90 ? 60 : 90;
  const request = (options) => (active ? setReplacing(options) : start(options));
  // The previous server version doesn't know these, so everything that needs them stays hidden until it is updated.
  const { recommendations } = home;
  const isAdaptive = Boolean(recommendations);
  const known = (home.levels ?? []).filter((l) => l.low);
  const started = home.topics.filter((t) => t.status !== 'NotStarted');
  const untouched = home.topics.filter((t) => t.status === 'NotStarted');
  const topicRow = (t) => (
    <TopicRow key={t.slug} topic={t} disabled={starting} onPractise={isAdaptive ? () => request({ mode: 'Topic', minutes: 20, topicSlug: t.slug }) : null} />
  );
  const lengths = [...new Set([...LENGTHS, home.suggestedMinutes])].sort((a, b) => a - b);

  return (
    <div className="en-page is-wide">
      <section className="en-card en-hero">
        <h1 className="en-title">{active ? 'Pick up where you left off' : 'Today’s mission'}</h1>
        {active ? (
          <>
            <p className="en-muted">Your {MODE_NAMES[active.mode]}: {active.stepsDone} of {active.stepsTotal} steps done.</p>
            <button type="button" className="btn-gradient en-start" onClick={() => navigate(`/english/learn/${active.id}`)}>Continue learning</button>
          </>
        ) : (
          <div className="en-starts">
            <button type="button" className="btn-gradient en-start" disabled={starting} onClick={() => start({ mode: 'Mission', minutes: chosen })}>
              {starting ? 'Preparing…' : `Start Learning · ${chosen} min`}
            </button>
            <button type="button" className="en-outline en-start" disabled={starting} onClick={() => start({ mode: 'Mission', minutes: alternative })}>
              {alternative} min
            </button>
          </div>
        )}

        <div className="en-row" role="group" aria-label="Session length">
          {lengths.map((m) => (
            <button type="button" key={m} className={`en-chip${m === chosen ? ' is-active' : ''}`} aria-pressed={m === chosen} onClick={() => setMinutes(m)}>{m} min</button>
          ))}
        </div>
        {goal !== null && chosen !== goal && (
          <button type="button" className="en-ghost en-goal" disabled={savingGoal} onClick={saveGoal}>Make {chosen} min my daily length (now {goal})</button>
        )}

        {startError && <ErrorBox message={startError} />}
        {replacing && <ReplaceSession busy={starting} onReplace={() => start({ ...replacing, replace: true })} onKeep={() => setReplacing(null)} />}

        <h2 className="en-h2">{active ? 'Next mission' : 'What you’ll do'}</h2>
        <ol className="en-plan">
          {home.preview.map((s, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <li key={i}>
              <div><strong>{s.title}</strong><p className="en-muted">{s.reason}</p></div>
              <span className="en-muted">{s.minutes} min</span>
            </li>
          ))}
        </ol>
        {active && <button type="button" className="en-ghost" onClick={() => request({ mode: 'Mission', minutes: chosen })}>Start this mission instead</button>}
      </section>

      <div className="en-stats">
        <Link to="/english/review"><strong>{home.dueWords}</strong> {home.dueWords === 1 ? 'word' : 'words'} due for review</Link>
        <Link to="/english/mistakes"><strong>{home.openMistakes}</strong> open {home.openMistakes === 1 ? 'mistake' : 'mistakes'}, {home.dueMistakes} due today</Link>
        <Link to="/english/progress"><strong>{home.streakDays}</strong> {home.streakDays === 1 ? 'day' : 'days'} in a row</Link>
      </div>

      {known.length > 0 && (
        <p className="en-muted en-levels">
          Your level so far: {known.map((l) => `${l.area.toLowerCase()} ${l.low === l.high ? l.low : `${l.low}–${l.high}`}`).join(', ')}. <Link to="/english/progress">Details</Link>
        </p>
      )}

      {recommendations?.length > 0 && (
        <>
          <h2 className="en-h2">Recommended for you</h2>
          <div className="en-recommendations">
            {recommendations.map((r) => (
              <section key={r.title} className="en-card">
                <div><strong>{r.title}</strong><p className="en-muted">{r.reason}</p></div>
                <button
                  type="button" className="en-outline" disabled={starting} aria-label={`${r.path ? 'Open' : 'Start'}: ${r.title}`}
                  onClick={() => (r.path ? navigate(r.path) : request({ mode: r.mode, minutes: r.minutes, topicSlug: r.topicSlug ?? undefined }))}
                >
                  {r.path ? 'Open' : `Start · ${r.minutes} min`}
                </button>
              </section>
            ))}
          </div>
        </>
      )}

      <h2 className="en-h2">Other ways to practise</h2>
      <div className="en-modes">
        {isAdaptive && (
          <button type="button" className="en-mode" disabled={starting} onClick={() => request({ mode: 'Challenge', minutes: 5 })}>
            <strong>Daily challenge{home.challengeDoneToday ? ' ✓' : ''}</strong>
            <span className="en-muted">{home.challengeDoneToday ? 'Done today. You can do another.' : 'Eight mixed questions, about 5 minutes'}</span>
          </button>
        )}
        {MODES.map((m) => (
          <button type="button" key={m.mode} className="en-mode" disabled={starting} onClick={() => request({ mode: m.mode, minutes: m.minutes })}>
            <strong>{m.title}</strong><span className="en-muted">{m.text}</span>
          </button>
        ))}
      </div>

      <h2 className="en-h2">Grammar topics</h2>
      <section className="en-card">
        {started.map(topicRow)}
        {untouched.length > 0 && (
          <details open={started.length === 0}>
            <summary>{started.length === 0 ? 'All topics' : 'Not started yet'} ({untouched.length})</summary>
            {untouched.map(topicRow)}
          </details>
        )}
        <p className="en-muted">“Strong” needs typed answers, without hints or guesses, on more than one day. It says how a topic is going, not what your level is.</p>
      </section>

      <p className="en-muted">Prefer the earlier step-by-step plan? <Link to="/english/session">Open the daily session</Link></p>
    </div>
  );
}

export default function EnglishTodayPage() {
  return <EnglishConnectGate><Home /></EnglishConnectGate>;
}
