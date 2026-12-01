import { useState, useEffect, useCallback } from 'react';
import LoadingSpinner from './LoadingSpinner';
import { getSpeakingPromptDetail, submitSpeakingAttempt } from '../services/englishSpeakingService';

export default function SpeakingPromptView({ slug, onComplete }) {
  const [prompt, setPrompt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState('');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setResult(null);
    setNotes('');
    try {
      const data = await getSpeakingPromptDetail(slug);
      setPrompt(data);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await submitSpeakingAttempt(prompt.id, notes.trim() || null);
      setResult(res);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!prompt) return null;

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {prompt.level} · {prompt.category.replace(/([A-Z])/g, ' $1').trim()} · {prompt.estimatedMinutes} min
      </p>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text)', margin: '4px 0 16px' }}>{prompt.title}</h2>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18, marginBottom: 16 }}>
        <p style={{ fontSize: '0.9rem', color: 'var(--text)', lineHeight: 1.6, marginBottom: 12 }}>{prompt.promptText}</p>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 12 }}>
          No recording yet — speak the answer out loud to yourself, then mark it practiced below.
        </p>

        {prompt.guidelines.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginBottom: prompt.georgianNote ? 12 : 0 }}>
            <p style={{ fontSize: '0.75rem', color: 'var(--primary-light)', fontWeight: 700, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Talking points</p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {prompt.guidelines.map((g, i) => (
                <li key={i} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 4 }}>{g}</li>
              ))}
            </ul>
          </div>
        )}

        {prompt.georgianNote && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{prompt.georgianNote}</p>
          </div>
        )}
      </div>

      {!result ? (
        <div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional: jot down notes on how it went (words you struggled with, what felt slow)…"
            rows={4}
            style={{
              width: '100%',
              padding: 14,
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              background: 'var(--bg)',
              color: 'var(--text)',
              fontSize: '0.9rem',
              lineHeight: 1.6,
              resize: 'vertical',
              marginBottom: 12,
              boxSizing: 'border-box',
            }}
          />
          <button className="btn-gradient" style={{ width: '100%' }} onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Saving…' : 'Mark Practiced'}
          </button>
        </div>
      ) : (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--success)', marginBottom: 16 }}>Marked as practiced</p>
          {onComplete && (
            <button className="btn-gradient" style={{ width: '100%' }} onClick={onComplete}>Continue</button>
          )}
        </div>
      )}
    </div>
  );
}
