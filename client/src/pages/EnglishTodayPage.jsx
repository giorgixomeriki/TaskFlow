import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import { getTodayPlan } from '../services/englishDailyService';

function StepRow({ label, status, detail }) {
  const statusColor = status === 'Completed' ? 'var(--success)' : status === 'Skipped' ? 'var(--text-muted)' : 'var(--warning)';
  const statusLabel = status === 'Completed' ? 'Done' : status === 'Skipped' ? 'Skipped' : 'Pending';
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '14px 16px',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div>
        <p style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text)' }}>{label}</p>
        {detail && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>{detail}</p>}
      </div>
      <span
        style={{
          fontSize: '0.72rem',
          fontWeight: 700,
          color: statusColor,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}
      >
        {statusLabel}
      </span>
    </div>
  );
}

function TodayBody() {
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getTodayPlan();
      setPlan(data);
    } catch {
      setError('Could not load today’s plan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingSpinner />;
  if (error) return <p style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</p>;
  if (!plan) return null;

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text)', marginBottom: 6 }}>
          {plan.allResolved ? 'Today’s session is complete' : 'Ready for today’s session'}
        </h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          Estimated {plan.estimatedMinutes} minute{plan.estimatedMinutes === 1 ? '' : 's'}
        </p>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', overflow: 'hidden', marginBottom: 24 }}>
        <StepRow
          label="Vocabulary Review"
          status={plan.vocabReviewStatus}
          detail={`${plan.dueReviewCount} word${plan.dueReviewCount === 1 ? '' : 's'} due`}
        />
        <StepRow
          label="New Vocabulary"
          status={plan.newVocabStatus}
          detail={`${plan.newWords.length} new word${plan.newWords.length === 1 ? '' : 's'}`}
        />
        <StepRow
          label="Grammar"
          status={plan.grammarStatus}
          detail={plan.grammarLessonTitle ? `${plan.grammarTopicName} — ${plan.grammarLessonTitle}` : 'No lesson available'}
        />
        <StepRow
          label="Reading"
          status={plan.readingStatus}
          detail={plan.readingTextTitle ? `${plan.readingTextTitle} (${plan.readingEstimatedMinutes} min)` : 'No text available'}
        />
        <StepRow
          label="Listening"
          status={plan.listeningStatus}
          detail={plan.listeningTextTitle ? `${plan.listeningTextTitle} (${plan.listeningEstimatedMinutes} min)` : 'No exercise available'}
        />
        <StepRow
          label="Writing"
          status={plan.writingStatus}
          detail={plan.writingPromptTitle ? `${plan.writingPromptTitle} (${plan.writingEstimatedMinutes} min)` : 'No prompt available'}
        />
        <StepRow
          label="Speaking"
          status={plan.speakingStatus}
          detail={plan.speakingPromptTitle ? `${plan.speakingPromptTitle} (${plan.speakingEstimatedMinutes} min)` : 'No prompt available'}
        />
      </div>

      <button
        className="btn-gradient"
        style={{ width: '100%', padding: '14px', fontSize: '0.95rem' }}
        onClick={() => navigate('/english/session')}
      >
        {plan.allResolved ? 'Review Today’s Session' : 'Start / Continue Daily Session'}
      </button>

      <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
        <LinkButton label="Vocabulary" onClick={() => navigate('/english/vocabulary')} />
        <LinkButton label="Grammar" onClick={() => navigate('/english/grammar')} />
        <LinkButton label="Reading" onClick={() => navigate('/english/reading')} />
        <LinkButton label="Listening" onClick={() => navigate('/english/listening')} />
        <LinkButton label="Writing" onClick={() => navigate('/english/writing')} />
        <LinkButton label="Speaking" onClick={() => navigate('/english/speaking')} />
        <LinkButton label="Weak Areas" onClick={() => navigate('/english/weak-areas')} />
        <LinkButton label="Progress" onClick={() => navigate('/english/progress')} />
      </div>
    </div>
  );
}

function LinkButton({ label, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '8px 14px',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border)',
        background: 'transparent',
        color: 'var(--text-muted)',
        cursor: 'pointer',
        fontSize: '0.8rem',
      }}
    >
      {label}
    </button>
  );
}

export default function EnglishTodayPage() {
  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <header style={{ marginBottom: 24, textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>English Today</h1>
      </header>
      <EnglishConnectGate>
        <TodayBody />
      </EnglishConnectGate>
    </div>
  );
}
