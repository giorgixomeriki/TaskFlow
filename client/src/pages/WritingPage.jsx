import { useCallback, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import WritingPromptView from '../components/WritingPromptView';
import { getWritingPrompts } from '../services/englishWritingService';

const LEVEL_COLOR = { A2: 'var(--success)', B1: 'var(--primary-light)', B2: 'var(--warning)', C1: 'var(--danger)' };

function ListBody() {
  const navigate = useNavigate();
  const [prompts, setPrompts] = useState(null);

  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    getWritingPrompts().then(setPrompts).catch(() => setFailed(true));
  }, []);

  useEffect(() => { load(); }, [load]);

  if (failed) return <LoadError onRetry={load} />;
  if (!prompts) return <LoadingSpinner />;

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
      {prompts.map((p) => (
        <button
          key={p.id}
          onClick={() => navigate(`/english/writing/${p.slug}`)}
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
            <p style={{ fontSize: '0.92rem', fontWeight: 600 }}>{p.title}</p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
              {p.category.replace(/([A-Z])/g, ' $1').trim()} · {p.estimatedMinutes} min · {p.targetWordCountMin}-{p.targetWordCountMax} words
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: LEVEL_COLOR[p.level] || 'var(--text-muted)' }}>{p.level}</span>
            {p.submitted && <p style={{ fontSize: '0.72rem', color: 'var(--success)', marginTop: 2 }}>Submitted</p>}
          </div>
        </button>
      ))}
    </div>
  );
}

export default function WritingPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>Writing</h1>
        <button
          onClick={() => navigate(slug ? '/english/writing' : '/english')}
          style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
        >
          {slug ? 'All Prompts' : 'English Today'}
        </button>
      </header>
      <EnglishConnectGate>
        {slug ? <WritingPromptView key={slug} slug={slug} /> : <ListBody />}
      </EnglishConnectGate>
    </div>
  );
}
