import { useState } from 'react';
import { getTaskAdvice } from '../services/aiService';
import LoadingSpinner from '../components/LoadingSpinner';

export default function AICoachPage() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [advice, setAdvice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setAdvice(null);
    try {
      const result = await getTaskAdvice({ title, description });
      setAdvice(result);
    } catch (err) {
      setError(err.response?.data?.message || 'AI advisor is unavailable right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 720, margin: '0 auto' }}>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)', marginBottom: 6 }}>AI Coach</h1>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 24 }}>
        Reuses TaskFlow's existing task-advice endpoint — describe anything you're working
        on (a task, a study goal, a decision) and get a quick breakdown.
      </p>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What are you working on?"
          style={inputStyle}
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Any extra context (optional)"
          rows={3}
          style={{ ...inputStyle, resize: 'vertical' }}
        />
        <button type="submit" className="btn-gradient" disabled={loading}>
          {loading ? 'Thinking…' : 'Get advice'}
        </button>
      </form>

      {loading && <LoadingSpinner />}
      {error && <p style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</p>}

      {advice && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--text)', lineHeight: 1.55 }}>{advice.breakdown}</p>
          {advice.steps?.length > 0 && (
            <ol style={{ paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {advice.steps.map((s, i) => (
                <li key={i} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{s}</li>
              ))}
            </ol>
          )}
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            {advice.timeEstimate && (
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>⏱ {advice.timeEstimate}</span>
            )}
            {advice.skills?.length > 0 && (
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>🎯 {advice.skills.join(', ')}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const inputStyle = {
  padding: '10px 14px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border)',
  background: 'var(--surface)',
  color: 'var(--text)',
  fontSize: '0.9rem',
  outline: 'none',
  fontFamily: 'inherit',
};
