import { useCallback, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import { getEnglishProgress } from '../services/englishVocabularyService';

function Stat({ label, value, color }) {
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18 }}>
      <p style={{ fontSize: '1.6rem', fontWeight: 800, color: color || 'var(--text)' }}>{value}</p>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: 4 }}>{label}</p>
    </div>
  );
}

function Group({ title, children }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>{title}</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>{children}</div>
    </div>
  );
}

function ProgressBody() {
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    getEnglishProgress().then(setProgress).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingSpinner />;
  if (!progress) return <LoadError onRetry={load} />;

  const { today, vocabulary, grammar, reading, listening, writing, speaking, streakDays } = progress;

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <Group title="Streak">
        <Stat label="Consecutive days" value={streakDays} color="var(--warning)" />
      </Group>

      <Group title="Today">
        <Stat label="Reviewed words" value={today.reviewedWords} color="var(--success)" />
        <Stat label="New words learned" value={today.newWordsLearned} />
        <Stat label="Grammar" value={today.grammarCompleted ? 'Done' : '—'} color={today.grammarCompleted ? 'var(--success)' : undefined} />
        <Stat label="Reading" value={today.readingCompleted ? 'Done' : '—'} color={today.readingCompleted ? 'var(--success)' : undefined} />
        <Stat label="Listening" value={today.listeningCompleted ? 'Done' : '—'} color={today.listeningCompleted ? 'var(--success)' : undefined} />
        <Stat label="Writing" value={today.writingCompleted ? 'Done' : '—'} color={today.writingCompleted ? 'var(--success)' : undefined} />
        <Stat label="Speaking" value={today.speakingCompleted ? 'Done' : '—'} color={today.speakingCompleted ? 'var(--success)' : undefined} />
      </Group>

      <Group title="Vocabulary">
        <Stat label="Deck size" value={vocabulary.deckSize} />
        <Stat label="Due now" value={vocabulary.dueNow} color="var(--warning)" />
        <Stat label="Recent accuracy" value={vocabulary.recentAccuracyPercent != null ? `${vocabulary.recentAccuracyPercent}%` : '—'} />
        <Stat label="New" value={vocabulary.newCount} />
        <Stat label="Learning" value={vocabulary.learningCount} />
        <Stat label="Review" value={vocabulary.reviewCount} />
        <Stat label="Mastered" value={vocabulary.masteredCount} color="var(--primary-light)" />
        <Stat label="Library size" value={vocabulary.totalLibraryWords} />
      </Group>

      <Group title="Grammar">
        <Stat label="Completed lessons" value={`${grammar.completedLessons}/${grammar.totalLessons}`} />
        <Stat label="Accuracy" value={grammar.accuracyPercent != null ? `${grammar.accuracyPercent}%` : '—'} />
        <Stat label="Weak topics" value={grammar.weakTopics.length > 0 ? grammar.weakTopics.join(', ') : '—'} />
      </Group>

      <Group title="Reading">
        <Stat label="Completed texts" value={`${reading.completedTexts}/${reading.totalTexts}`} />
        <Stat label="Comprehension accuracy" value={reading.comprehensionAccuracyPercent != null ? `${reading.comprehensionAccuracyPercent}%` : '—'} />
        <Stat label="Current level" value={reading.currentLevel} />
        <Stat label="Avg. reading speed" value={reading.averageWordsPerMinute != null ? `${reading.averageWordsPerMinute} WPM` : '—'} />
      </Group>

      <Group title="Listening">
        <Stat label="Completed exercises" value={`${listening.completedTexts}/${listening.totalTexts}`} />
        <Stat label="Comprehension accuracy" value={listening.comprehensionAccuracyPercent != null ? `${listening.comprehensionAccuracyPercent}%` : '—'} />
      </Group>

      <Group title="Writing">
        <Stat label="Submitted prompts" value={`${writing.submittedPrompts}/${writing.totalPrompts}`} />
        <Stat label="Total words written" value={writing.totalWordsWritten} />
      </Group>

      <Group title="Speaking">
        <Stat label="Practiced prompts" value={`${speaking.practicedPrompts}/${speaking.totalPrompts}`} />
      </Group>
    </div>
  );
}

export default function EnglishProgressPage() {
  const navigate = useNavigate();
  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>English Progress</h1>
        <button
          onClick={() => navigate('/english')}
          style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
        >
          English Today
        </button>
      </header>
      <EnglishConnectGate>
        <ProgressBody />
      </EnglishConnectGate>
    </div>
  );
}
