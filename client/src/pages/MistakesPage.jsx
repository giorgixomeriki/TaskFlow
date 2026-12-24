import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import ErrorBox from '../components/ErrorBox';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import { getMistakes, messageFrom, startLearnSession } from '../services/englishLearnService';

const FILTERS = [
  ['open', 'To fix', (m) => !m.isMastered],
  ['due', 'Due now', (m) => m.isDue],
  ['fixed', 'Fixed', (m) => m.isMastered],
];

function whenText(mistake) {
  if (mistake.isMastered) return 'Fixed: you got it right after a break, twice.';
  if (mistake.isDue) return 'Due now';
  return `Comes back ${new Date(mistake.nextReviewAt).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}`;
}

function Notebook() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('open');
  const [loadError, setLoadError] = useState('');
  const [startError, setStartError] = useState('');
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setData(await getMistakes());
    } catch (err) {
      setLoadError(messageFrom(err, 'Your mistakes could not be loaded.'));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const practise = async () => {
    setStarting(true);
    setStartError('');
    try {
      const session = await startLearnSession({ mode: 'Weakness', minutes: 20 });
      navigate(`/english/learn/${session.id}`);
    } catch (err) {
      setStartError(messageFrom(err, 'The session could not be started. Please try again.'));
      setStarting(false);
    }
  };

  if (loadError) return <LoadError message={loadError} onRetry={load} />;
  if (!data) return <LoadingSpinner />;

  if (data.mistakes.length === 0) {
    return (
      <div className="en-page en-stack">
        <h1 className="en-title">My mistakes</h1>
        <p className="en-muted">Nothing here yet. When you get something wrong in a session, it’s saved here with an explanation and comes back later until you get it right.</p>
        <Link to="/english" className="btn-gradient">Go to today’s mission</Link>
      </div>
    );
  }

  const shown = data.mistakes.filter(FILTERS.find(([key]) => key === filter)[2]);

  return (
    <div className="en-page en-stack">
      <h1 className="en-title">My mistakes</h1>
      {data.patterns.length > 0 && (
        <section className="en-card">
          <h2 className="en-h2">Where they cluster</h2>
          {data.patterns.map((p) => (
            <div key={p.title} className="en-row en-between en-line">
              <span>{p.title}</span><span className="en-muted">{p.openCount} open, missed {p.totalOccurrences} {p.totalOccurrences === 1 ? 'time' : 'times'}</span>
            </div>
          ))}
        </section>
      )}
      <button type="button" className="btn-gradient" disabled={starting} onClick={practise}>{starting ? 'Preparing…' : 'Practise my weak spots'}</button>
      {startError && <ErrorBox message={startError} />}

      <div className="en-row" role="group" aria-label="Filter mistakes">
        {FILTERS.map(([key, label, test]) => (
          <button type="button" key={key} className={`en-chip${filter === key ? ' is-active' : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label} ({data.mistakes.filter(test).length})
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="en-muted">Nothing in this list.</p>}
      {shown.map((m) => (
        <article key={m.id} className="en-card en-mistake">
          <p className="en-label">{m.topicTitle}{m.occurrences > 1 ? ` · missed ${m.occurrences} times` : ''}</p>
          <p>{m.prompt}</p>
          {m.yourAnswer && <p className="en-bad">✗ {m.yourAnswer}</p>}
          <p className="en-good">✓ {m.correctAnswer}</p>
          {m.explanation && <p className="en-muted">{m.explanation}</p>}
          <p className="en-muted">{whenText(m)}{!m.isMastered && ` · ${m.delayedRecalls} of ${m.recallsToMaster} recalls`}</p>
        </article>
      ))}
    </div>
  );
}

export default function MistakesPage() {
  return <EnglishConnectGate><Notebook /></EnglishConnectGate>;
}
