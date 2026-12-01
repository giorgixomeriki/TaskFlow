import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEnglishAuth } from '../context/EnglishAuthContext';
import { getVocabularyProgress } from '../services/englishVocabularyService';
import { getProgress as getLearningProgress } from '../services/learningService';

/**
 * Compact cross-module summary — simple client-side aggregation, no shared
 * backend endpoint. English row shows once its (automatic, no user action
 * needed) session is ready; Learning row shows whenever the SkillArena API
 * responds (no auth to gate it on).
 */
function EnglishRow() {
  const navigate = useNavigate();
  const { status } = useEnglishAuth();
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    if (status === 'ready') {
      getVocabularyProgress().then(setProgress).catch(() => {});
    }
  }, [status]);

  if (status === 'unavailable') {
    return (
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '9px 14px',
          background: 'var(--surface)', border: '1px dashed var(--border)', borderRadius: 'var(--radius-md)',
          color: 'var(--text-muted)', fontSize: '0.78rem', width: '100%',
        }}
      >
        English Coach is unavailable right now.
      </div>
    );
  }

  if (!progress) return null;

  return (
    <div style={rowStyle}>
      <span style={labelStyle}>English</span>
      {progress.dueNow > 0 ? (
        <button onClick={() => navigate('/english/review')} className="btn-gradient" style={{ padding: '5px 12px', fontSize: '0.75rem' }}>
          {progress.dueNow} review{progress.dueNow === 1 ? '' : 's'} due
        </button>
      ) : (
        <span style={{ fontSize: '0.78rem', color: 'var(--success)' }}>All caught up</span>
      )}
      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        {progress.deckSize} words in deck · {progress.reviewedToday} reviewed today
      </span>
    </div>
  );
}

function LearningRow() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    getLearningProgress().then(setProgress).catch(() => setUnavailable(true));
  }, []);

  if (unavailable || !progress) return null;

  const weakest = progress.weakAreas[0];

  return (
    <div style={rowStyle}>
      <span style={labelStyle}>Learning</span>
      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        {progress.today.questionsAnsweredToday} question{progress.today.questionsAnsweredToday === 1 ? '' : 's'} answered today
        {progress.today.recentSessionPercent != null && ` · last score ${progress.today.recentSessionPercent}%`}
      </span>
      {weakest && (
        <span style={{ fontSize: '0.75rem', color: 'var(--warning)' }}>Weakest: {weakest.topicName}</span>
      )}
      <button onClick={() => navigate('/learning')} className="btn-gradient" style={{ padding: '5px 12px', fontSize: '0.75rem', marginLeft: 'auto' }}>
        Practice
      </button>
    </div>
  );
}

export default function TodayAcrossPlatform() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
      <EnglishRow />
      <LearningRow />
    </div>
  );
}

const rowStyle = {
  display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
  padding: '10px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
};

const labelStyle = { fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' };
