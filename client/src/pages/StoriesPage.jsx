import { useCallback, useEffect, useState } from 'react';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import StartPractice from '../components/learn/StartPractice';
import { getLearnHome, messageFrom } from '../services/englishLearnService';

const GROUPS = [
  ['Everyday life', (s) => !s.isProfessional],
  ['At work', (s) => s.isProfessional && !s.isInterview],
  ['Job interviews', (s) => s.isInterview],
];

function Stories() {
  const [home, setHome] = useState(null);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setHome(await getLearnHome());
    } catch (err) {
      setLoadError(messageFrom(err, 'The stories could not be loaded. The server may still be waking up.'));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loadError) return <LoadError message={loadError} onRetry={load} />;
  if (!home) return <LoadingSpinner />;

  return (
    <div className="en-page is-wide">
      <h1 className="en-title">Stories</h1>
      <p className="en-muted">Choose what you say, and the story goes that way. Each one ends with its best phrases, from memory. About 6 minutes.</p>
      {!home.stories && <p>Stories aren’t available yet. Please try again a little later.</p>}
      {home.stories && GROUPS.map(([title, belongs]) => (
        <section key={title}>
          <h2 className="en-h2">{title}</h2>
          <div className="en-stories">
            {home.stories.filter(belongs).map((s) => (
              <div key={s.slug} className="en-card">
                <strong>{s.title} <span className="en-muted">{s.level}</span></strong>
                <p className="en-muted">{s.setting}</p>
                <p className="en-muted">{s.endingsFound === 0 ? `${s.endingsTotal} possible endings` : `${s.endingsFound} of ${s.endingsTotal} endings found`}</p>
                <StartPractice options={{ mode: 'Story', minutes: 10, topicSlug: s.slug }} label={s.endingsFound ? 'Play again' : 'Play'} hasActive={Boolean(home.activeSession)} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export default function StoriesPage() {
  return <EnglishConnectGate><Stories /></EnglishConnectGate>;
}
