import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import ErrorBox from '../components/ErrorBox';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import { getLearnHome, messageFrom, startLearnSession } from '../services/englishLearnService';

const LENGTHS = [15, 30, 60, 90, 120];

const MODES = [
  { mode: 'Quick', minutes: 10, title: 'Quick practice', text: 'About 10 minutes, a bit of everything' },
  { mode: 'Review', minutes: 20, title: 'Review', text: 'Words and mistakes that are due' },
  { mode: 'Weakness', minutes: 20, title: 'Weak spots', text: 'Only what you get wrong most' },
  { mode: 'Interview', minutes: 30, title: 'Interview practice', text: 'Dialogue, vocabulary and speaking for a job interview' },
];

const MODE_NAMES = { Mission: 'mission', Quick: 'quick practice', Review: 'review', Weakness: 'weak spots session', Interview: 'interview practice' };

const STATUS = {
  NotStarted: ['Not started', ''],
  NeedsWork: ['Needs work', 'is-weak'],
  Practising: ['Practising', 'is-mid'],
  Strong: ['Strong', 'is-strong'],
};

function Home() {
  const navigate = useNavigate();
  const [home, setHome] = useState(null);
  const [minutes, setMinutes] = useState(null); // null = the learner's daily goal
  const [loadError, setLoadError] = useState('');
  const [startError, setStartError] = useState('');
  const [starting, setStarting] = useState(false);
  const [replacing, setReplacing] = useState(null); // the start waiting for "yes, end the unfinished one"

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setHome(await getLearnHome(minutes));
    } catch (err) {
      setLoadError(messageFrom(err, 'Your plan could not be loaded. The server may still be waking up.'));
    }
  }, [minutes]);

  useEffect(() => { load(); }, [load]);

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
  const request = (options) => (active ? setReplacing(options) : start(options));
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
          <button type="button" className="btn-gradient en-start" disabled={starting} onClick={() => start({ mode: 'Mission', minutes: chosen })}>
            {starting ? 'Preparing…' : 'Start Learning'}
          </button>
        )}

        <div className="en-row" role="group" aria-label="Session length">
          {lengths.map((m) => (
            <button type="button" key={m} className={`en-chip${m === chosen ? ' is-active' : ''}`} aria-pressed={m === chosen} onClick={() => setMinutes(m)}>{m} min</button>
          ))}
        </div>

        {startError && <ErrorBox message={startError} />}
        {replacing && (
          <div className="en-confirm" role="alertdialog" aria-label="End the unfinished session?">
            <p>This ends your unfinished session. Everything you’ve answered stays saved.</p>
            <div className="en-row">
              <button type="button" className="btn-gradient" disabled={starting} onClick={() => start({ ...replacing, replace: true })}>End it and start new</button>
              <button type="button" className="en-ghost" onClick={() => setReplacing(null)}>Keep it</button>
            </div>
          </div>
        )}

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

      <h2 className="en-h2">Other ways to practise</h2>
      <div className="en-modes">
        {MODES.map((m) => (
          <button type="button" key={m.mode} className="en-mode" disabled={starting} onClick={() => request({ mode: m.mode, minutes: m.minutes })}>
            <strong>{m.title}</strong><span className="en-muted">{m.text}</span>
          </button>
        ))}
      </div>

      <h2 className="en-h2">Grammar topics</h2>
      <section className="en-card">
        {home.topics.map((t) => {
          const [label, tone] = STATUS[t.status];
          return (
            <div key={t.slug} className="en-row en-between en-line">
              <span>{t.title} <span className="en-muted">{t.level}</span></span>
              <span className="en-row">
                {t.recentTotal > 0 && <span className="en-muted">{t.recentCorrect} of last {t.recentTotal} right</span>}
                <span className={`en-badge ${tone}`}>{label}</span>
              </span>
            </div>
          );
        })}
        <p className="en-muted">“Strong” needs typed answers on more than one day. It says how a topic is going, not what your level is.</p>
      </section>

      <p className="en-muted">Prefer the earlier step-by-step plan? <Link to="/english/session">Open the daily session</Link></p>
    </div>
  );
}

export default function EnglishTodayPage() {
  return <EnglishConnectGate><Home /></EnglishConnectGate>;
}
