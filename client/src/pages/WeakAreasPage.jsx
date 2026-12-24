import { useCallback, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import { getWeakAreas } from '../services/englishWeakAreasService';

function Section({ title, children, empty }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>{title}</h3>
      {empty ? (
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Not enough data yet — keep practicing.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
      )}
    </div>
  );
}

function Row({ left, right, rightColor }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
      <span style={{ fontSize: '0.88rem', color: 'var(--text)' }}>{left}</span>
      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: rightColor || 'var(--text-muted)' }}>{right}</span>
    </div>
  );
}

function WeakAreasBody() {
  const [data, setData] = useState(null);

  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    getWeakAreas().then(setData).catch(() => setFailed(true));
  }, []);

  useEffect(() => { load(); }, [load]);

  if (failed) return <LoadError onRetry={load} />;
  if (!data) return <LoadingSpinner />;

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <Section title="Struggling Vocabulary" empty={data.strugglingWords.length === 0}>
        {data.strugglingWords.map((w) => (
          <Row key={w.wordId} left={w.displayWord} right={`mastery ${w.masteryScore}`} rightColor="var(--warning)" />
        ))}
      </Section>

      <Section title="Weak Grammar Topics" empty={data.weakGrammarTopics.length === 0}>
        {data.weakGrammarTopics.map((t) => (
          <Row key={t.topicId} left={t.topicName} right={`${t.accuracyPercent}% (${t.attemptCount} attempts)`} rightColor="var(--danger)" />
        ))}
      </Section>

      <Section title="Weak Reading Topics" empty={data.weakReadingTopics.length === 0}>
        {data.weakReadingTopics.map((t) => (
          <Row key={t.topic} left={t.topic.replace(/-/g, ' ')} right={`${t.accuracyPercent}% (${t.attemptCount} attempts)`} rightColor="var(--danger)" />
        ))}
      </Section>

      <Section title="Weak Listening Topics" empty={data.weakListeningTopics.length === 0}>
        {data.weakListeningTopics.map((t) => (
          <Row key={t.topic} left={t.topic.replace(/-/g, ' ')} right={`${t.accuracyPercent}% (${t.attemptCount} attempts)`} rightColor="var(--danger)" />
        ))}
      </Section>

      <Section title="Frequently Mismatched Words" empty={data.weakMatchingWords.length === 0}>
        {data.weakMatchingWords.map((w) => (
          <Row key={w.wordId} left={w.displayWord} right={`${w.incorrectAttemptCount} misses`} rightColor="var(--danger)" />
        ))}
      </Section>
    </div>
  );
}

export default function WeakAreasPage() {
  const navigate = useNavigate();
  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>Weak Areas</h1>
        <button
          onClick={() => navigate('/english')}
          style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
        >
          English Today
        </button>
      </header>
      <EnglishConnectGate>
        <WeakAreasBody />
      </EnglishConnectGate>
    </div>
  );
}
