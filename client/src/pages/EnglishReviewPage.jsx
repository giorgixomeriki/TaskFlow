import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import {
  getReviewQueue,
  startReviewSession,
  getNextReviewItem,
  submitReviewAnswer,
  completeReviewSession,
} from '../services/englishReviewService';

const RATINGS = [
  { value: 1, label: 'Again', color: 'var(--danger)' },
  { value: 2, label: 'Hard', color: 'var(--warning)' },
  { value: 3, label: 'Good', color: 'var(--primary-light)' },
  { value: 4, label: 'Easy', color: 'var(--success)' },
];

const TYPED_EXERCISE_TYPES = new Set(['ReverseRecall', 'ContextFill']);

function blankOut(sentence, word) {
  if (!sentence || !word) return sentence;
  const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  return sentence.replace(re, '_____');
}

export function ReviewSession({ sessionId, onFinished }) {
  const [item, setItem] = useState(null);
  const [loadingItem, setLoadingItem] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [responseText, setResponseText] = useState('');
  const [startedAt, setStartedAt] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadNext = useCallback(async () => {
    setLoadingItem(true);
    setRevealed(false);
    setResponseText('');
    setError('');
    try {
      const next = await getNextReviewItem(sessionId);
      if (!next) {
        const summary = await completeReviewSession(sessionId);
        onFinished(summary);
        return;
      }
      setItem(next);
      setStartedAt(Date.now());
    } catch {
      setError('Could not load the next review item.');
    } finally {
      setLoadingItem(false);
    }
  }, [sessionId, onFinished]);

  useEffect(() => { loadNext(); }, [loadNext]);

  if (error && !item) return <LoadError message={error} onRetry={loadNext} />;
  if (loadingItem || !item) {
    return <LoadingSpinner />;
  }

  const isTyped = TYPED_EXERCISE_TYPES.has(item.exerciseType);
  const promptText = item.exerciseType === 'ReverseRecall'
    ? item.georgianTranslation
    : item.exerciseType === 'ContextFill'
      ? blankOut(item.primaryExampleText, item.displayWord)
      : item.displayWord;

  const handleReveal = () => setRevealed(true);

  const handleRate = async (rating) => {
    setSubmitting(true);
    try {
      await submitReviewAnswer(sessionId, {
        userVocabularyId: item.userVocabularyId,
        responseText: isTyped ? responseText : null,
        rating,
        responseTimeMilliseconds: startedAt ? Date.now() - startedAt : null,
      });
      await loadNext();
    } catch {
      setError('Could not submit that answer. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 520, margin: '0 auto' }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
        {item.position} / {item.totalItems} · {item.exerciseType.replace(/([A-Z])/g, ' $1').trim()}
      </p>

      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          padding: 32,
          minHeight: 220,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 14,
        }}
      >
        <p style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)' }}>{promptText}</p>
        {item.phonetic && !revealed && item.exerciseType !== 'ReverseRecall' && (
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{item.phonetic}</p>
        )}

        {isTyped && !revealed && (
          <input
            autoFocus
            value={responseText}
            onChange={(e) => setResponseText(e.target.value)}
            placeholder="Type the English word…"
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              background: 'var(--bg)',
              color: 'var(--text)',
              fontSize: '0.95rem',
              outline: 'none',
            }}
          />
        )}

        {revealed && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <p style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--primary-light)' }}>{item.displayWord}</p>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{item.englishDefinition}</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{item.georgianTranslation}</p>
            {item.primaryExampleText && (
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>“{item.primaryExampleText}”</p>
            )}
          </div>
        )}
      </div>

      {error && <p style={{ color: 'var(--danger)', fontSize: '0.82rem', marginTop: 10 }}>{error}</p>}

      <div style={{ marginTop: 16 }}>
        {!revealed ? (
          <button className="btn-gradient" style={{ width: '100%' }} onClick={handleReveal} disabled={submitting}>
            Reveal
          </button>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {RATINGS.map((r) => (
              <button
                key={r.value}
                onClick={() => handleRate(r.value)}
                disabled={submitting}
                style={{
                  padding: '10px 6px',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${r.color}`,
                  background: 'transparent',
                  color: r.color,
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: submitting ? 'default' : 'pointer',
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SessionSummary({ summary, onDone }) {
  return (
    <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'center' }}>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text)', marginBottom: 20 }}>Session complete</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 24 }}>
        <StatBox label="Reviewed" value={summary.reviewedItems} />
        <StatBox label="Accuracy" value={summary.accuracyPercent != null ? `${summary.accuracyPercent}%` : '—'} />
        <StatBox label="Correct" value={summary.correctItems} color="var(--success)" />
        <StatBox label="Incorrect" value={summary.incorrectItems} color="var(--danger)" />
      </div>
      <button className="btn-gradient" onClick={onDone}>Back to Review</button>
    </div>
  );
}

function StatBox({ label, value, color }) {
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 16 }}>
      <p style={{ fontSize: '1.4rem', fontWeight: 800, color: color || 'var(--text)' }}>{value}</p>
      <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
    </div>
  );
}

function ReviewLanding() {
  const [queue, setQueue] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  const refreshQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getReviewQueue();
      setQueue(data);
      if (data.activeSessionId) setSessionId(data.activeSessionId);
    } catch {
      setError('Your review queue could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refreshQueue(); }, [refreshQueue]);

  const handleStart = async () => {
    setStarting(true);
    try {
      const session = await startReviewSession();
      setSessionId(session.id);
    } catch {
      setError('The review could not be started.');
    } finally {
      setStarting(false);
    }
  };

  const handleFinished = (finalSummary) => {
    setSummary(finalSummary);
    setSessionId(null);
  };

  const handleBackToLanding = () => {
    setSummary(null);
    refreshQueue();
  };

  if (loading) return <LoadingSpinner />;
  if (error) return <LoadError message={error} onRetry={refreshQueue} />;
  if (summary) return <SessionSummary summary={summary} onDone={handleBackToLanding} />;
  if (sessionId) return <ReviewSession sessionId={sessionId} onFinished={handleFinished} />;

  return (
    <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'center' }}>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>
        {queue.dueCount} word{queue.dueCount === 1 ? '' : 's'} due
      </h2>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 24 }}>
        Suggested session size: {queue.suggestedSessionSize}
      </p>
      <button className="btn-gradient" onClick={handleStart} disabled={starting || queue.dueCount === 0}>
        {starting ? 'Starting…' : queue.dueCount === 0 ? 'Nothing due right now' : 'Start Review'}
      </button>
    </div>
  );
}

export default function EnglishReviewPage() {
  const navigate = useNavigate();
  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <button
        onClick={() => navigate('/english/vocabulary')}
        style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.8rem', cursor: 'pointer', marginBottom: 18 }}
      >
        ← Vocabulary
      </button>
      <EnglishConnectGate>
        <ReviewLanding />
      </EnglishConnectGate>
    </div>
  );
}
