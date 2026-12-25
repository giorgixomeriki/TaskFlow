import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import StartPractice from '../components/learn/StartPractice';
import { getMistakes, messageFrom } from '../services/englishLearnService';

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
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('open');
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setData(await getMistakes());
    } catch (err) {
      setLoadError(messageFrom(err, 'Your mistakes could not be loaded.'));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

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
      <StartPractice options={{ mode: 'Weakness', minutes: 20 }} label="Practise my weak spots" />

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
          <p className="en-label">{m.topicTitle}{m.occurrences > 1 ? ` · missed ${m.occurrences} times` : ''}{m.wasConfident && !m.isMastered ? ' · you were sure' : ''}</p>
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
