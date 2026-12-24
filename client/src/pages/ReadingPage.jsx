import { useCallback, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import ReadingTextView from '../components/ReadingTextView';
import { getReadingTexts } from '../services/englishReadingService';

const LEVEL_COLOR = { A2: 'var(--success)', B1: 'var(--primary-light)', B2: 'var(--warning)', C1: 'var(--danger)' };

function ListBody() {
  const navigate = useNavigate();
  const [texts, setTexts] = useState(null);

  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    getReadingTexts().then(setTexts).catch(() => setFailed(true));
  }, []);

  useEffect(() => { load(); }, [load]);

  if (failed) return <LoadError onRetry={load} />;
  if (!texts) return <LoadingSpinner />;

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
      {texts.map((t) => (
        <button
          key={t.id}
          onClick={() => navigate(`/english/reading/${t.slug}`)}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '14px 18px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <div>
            <p style={{ fontSize: '0.92rem', fontWeight: 600 }}>{t.title}</p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
              {t.topic.replace(/-/g, ' ')} · {t.estimatedMinutes} min · {t.questionCount} questions
              {t.attemptCount > 0 && ` · ${t.attemptCount} attempt${t.attemptCount === 1 ? '' : 's'}`}
              {t.averageWordsPerMinute ? ` · avg ${t.averageWordsPerMinute} WPM` : ''}
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: LEVEL_COLOR[t.level] || 'var(--text-muted)' }}>{t.level}</span>
            {t.completed && (
              <p style={{ fontSize: '0.72rem', color: 'var(--success)', marginTop: 2 }}>
                {t.bestScorePercent}% best{t.lastScorePercent != null && t.lastScorePercent !== t.bestScorePercent ? ` · ${t.lastScorePercent}% last` : ''}
              </p>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}

export default function ReadingPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>Reading</h1>
        <button
          onClick={() => navigate(slug ? '/english/reading' : '/english')}
          style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
        >
          {slug ? 'All Texts' : 'English Today'}
        </button>
      </header>
      <EnglishConnectGate>
        {slug ? <ReadingTextView key={slug} slug={slug} /> : <ListBody />}
      </EnglishConnectGate>
    </div>
  );
}
