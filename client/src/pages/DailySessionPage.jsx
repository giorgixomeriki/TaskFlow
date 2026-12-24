import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import GrammarLessonView from '../components/GrammarLessonView';
import ReadingTextView from '../components/ReadingTextView';
import ListeningTextView from '../components/ListeningTextView';
import WritingPromptView from '../components/WritingPromptView';
import SpeakingPromptView from '../components/SpeakingPromptView';
import NewVocabularyList from '../components/NewVocabularyList';
import { ReviewSession } from './EnglishReviewPage';
import { getTodayPlan, setDailyStepStatus } from '../services/englishDailyService';
import { startReviewSession } from '../services/englishReviewService';

const STEPS = [
  { key: 'VocabReview', label: 'Review' },
  { key: 'NewVocab', label: 'New Words' },
  { key: 'Grammar', label: 'Grammar' },
  { key: 'Reading', label: 'Reading' },
  { key: 'Listening', label: 'Listening' },
  { key: 'Writing', label: 'Writing' },
  { key: 'Speaking', label: 'Speaking' },
];

function statusMapFor(plan) {
  return {
    VocabReview: plan.vocabReviewStatus,
    NewVocab: plan.newVocabStatus,
    Grammar: plan.grammarStatus,
    Reading: plan.readingStatus,
    Listening: plan.listeningStatus,
    Writing: plan.writingStatus,
    Speaking: plan.speakingStatus,
  };
}

function firstPendingStep(plan) {
  const statusFor = statusMapFor(plan);
  const pending = STEPS.find((s) => statusFor[s.key] === 'Pending');
  return pending ? pending.key : 'Complete';
}

function StepTabs({ plan, current }) {
  const statusFor = statusMapFor(plan);
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 24, flexWrap: 'wrap' }}>
      {STEPS.map((s) => {
        const status = statusFor[s.key];
        const isCurrent = s.key === current;
        const color = status === 'Completed' ? 'var(--success)' : status === 'Skipped' ? 'var(--text-muted)' : isCurrent ? 'var(--primary-light)' : 'var(--text-muted)';
        return (
          <span
            key={s.key}
            style={{
              fontSize: '0.75rem',
              fontWeight: isCurrent ? 700 : 500,
              color,
              padding: '4px 10px',
              borderRadius: 999,
              border: `1px solid ${color}`,
            }}
          >
            {s.label}
          </span>
        );
      })}
    </div>
  );
}

function VocabReviewStep({ dueCount, onDone, onNothingDue }) {
  const [sessionId, setSessionId] = useState(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (dueCount === 0) onNothingDue();
    // Once per step: the parent passes a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueCount]);

  if (dueCount === 0) return <LoadingSpinner />;

  const handleStart = async () => {
    setStarting(true);
    try {
      const session = await startReviewSession();
      setSessionId(session.id);
    } finally {
      setStarting(false);
    }
  };

  if (sessionId) {
    return <ReviewSession sessionId={sessionId} onFinished={onDone} />;
  }

  return (
    <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'center' }}>
      <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>{dueCount} word{dueCount === 1 ? '' : 's'} due</h2>
      <button className="btn-gradient" onClick={handleStart} disabled={starting}>{starting ? 'Starting…' : 'Start Review'}</button>
    </div>
  );
}

function CompleteStep({ plan, navigate }) {
  return (
    <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'center' }}>
      <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>Daily session complete</h2>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 24 }}>
        Nice work — see you tomorrow for the next one.
      </p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
        <button className="btn-gradient" onClick={() => navigate('/english')}>Back to English Today</button>
        <button onClick={() => navigate('/english/progress')} style={{ padding: '10px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer' }}>
          View Progress
        </button>
      </div>
    </div>
  );
}

function SessionBody() {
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
      setError('Today’s plan could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const advanceStep = async (step, status) => {
    try {
      await setDailyStepStatus(step, status);
    } catch {
      setError('This step could not be saved. Your answers are kept.');
      return;
    }
    await load();
  };

  if (error) return <LoadError message={error} onRetry={load} />;
  if (loading || !plan) return <LoadingSpinner />;

  const current = firstPendingStep(plan);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <button onClick={() => navigate('/english')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.8rem', cursor: 'pointer' }}>
          ← Leave
        </button>
        {current !== 'Complete' && (
          <button
            onClick={() => advanceStep(current, 'Skipped')}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.8rem', cursor: 'pointer' }}
          >
            Skip this step →
          </button>
        )}
      </div>

      <StepTabs plan={plan} current={current} />

      {current === 'VocabReview' && (
        <VocabReviewStep dueCount={plan.dueReviewCount} onDone={() => advanceStep('VocabReview', 'Completed')} onNothingDue={() => advanceStep('VocabReview', 'Skipped')} />
      )}
      {current === 'NewVocab' && (
        <NewVocabularyList words={plan.newWords} onDone={() => advanceStep('NewVocab', 'Completed')} />
      )}
      {current === 'Grammar' && (
        plan.grammarLessonSlug
          ? <GrammarLessonView slug={plan.grammarLessonSlug} onComplete={() => advanceStep('Grammar', 'Completed')} />
          : <NoContentStep label="No grammar lesson available" onSkip={() => advanceStep('Grammar', 'Skipped')} />
      )}
      {current === 'Reading' && (
        plan.readingTextSlug
          ? <ReadingTextView slug={plan.readingTextSlug} onComplete={() => advanceStep('Reading', 'Completed')} />
          : <NoContentStep label="No reading text available" onSkip={() => advanceStep('Reading', 'Skipped')} />
      )}
      {current === 'Listening' && (
        plan.listeningTextSlug
          ? <ListeningTextView slug={plan.listeningTextSlug} onComplete={() => advanceStep('Listening', 'Completed')} />
          : <NoContentStep label="No listening exercise available" onSkip={() => advanceStep('Listening', 'Skipped')} />
      )}
      {current === 'Writing' && (
        plan.writingPromptSlug
          ? <WritingPromptView slug={plan.writingPromptSlug} onComplete={() => advanceStep('Writing', 'Completed')} />
          : <NoContentStep label="No writing prompt available" onSkip={() => advanceStep('Writing', 'Skipped')} />
      )}
      {current === 'Speaking' && (
        plan.speakingPromptSlug
          ? <SpeakingPromptView slug={plan.speakingPromptSlug} onComplete={() => advanceStep('Speaking', 'Completed')} />
          : <NoContentStep label="No speaking prompt available" onSkip={() => advanceStep('Speaking', 'Skipped')} />
      )}
      {current === 'Complete' && <CompleteStep plan={plan} navigate={navigate} />}
    </div>
  );
}

function NoContentStep({ label, onSkip }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { onSkip(); }, []);
  return <LoadingSpinner />;
}

export default function DailySessionPage() {
  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <EnglishConnectGate>
        <SessionBody />
      </EnglishConnectGate>
    </div>
  );
}
