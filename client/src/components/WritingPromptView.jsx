import { useState, useEffect, useCallback } from 'react';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';
import ErrorBox from './ErrorBox';
import { getWritingPromptDetail, submitWritingSubmission } from '../services/englishWritingService';

export default function WritingPromptView({ slug, onComplete }) {
  const [prompt, setPrompt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setResult(null);
    setText('');
    try {
      const data = await getWritingPromptDetail(slug);
      setPrompt(data);
    } catch {
      setError('This could not be loaded. The server may still be waking up.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  const handleSubmit = async () => {
    if (!text.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await submitWritingSubmission(prompt.id, text);
      setResult(res);
    } catch {
      setError('That wasn’t saved. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!prompt) return <LoadError message={error || undefined} onRetry={load} />;

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {prompt.level} · {prompt.category.replace(/([A-Z])/g, ' $1').trim()} · {prompt.estimatedMinutes} min
      </p>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text)', margin: '4px 0 16px' }}>{prompt.title}</h2>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18, marginBottom: 16 }}>
        <p style={{ fontSize: '0.9rem', color: 'var(--text)', lineHeight: 1.6, marginBottom: 12 }}>{prompt.instructions}</p>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 12 }}>
          Target length: {prompt.targetWordCountMin}–{prompt.targetWordCountMax} words
        </p>

        {prompt.guidelines.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginBottom: prompt.georgianNote ? 12 : 0 }}>
            <p style={{ fontSize: '0.75rem', color: 'var(--primary-light)', fontWeight: 700, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Guidelines</p>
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
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write your response here…"
            rows={10}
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
              marginBottom: 8,
              boxSizing: 'border-box',
            }}
          />
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 12 }}>{wordCount} word{wordCount === 1 ? '' : 's'}</p>
          <button className="btn-gradient" style={{ width: '100%' }} onClick={handleSubmit} disabled={!text.trim() || submitting}>
            {submitting ? 'Submitting…' : 'Submit'}
          </button>
        </div>
      ) : (
        <div>
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <p style={{ fontSize: '1.2rem', fontWeight: 800, color: result.withinTargetRange ? 'var(--success)' : 'var(--warning)' }}>
              {result.wordCount} word{result.wordCount === 1 ? '' : 's'}
            </p>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 4 }}>
              {result.withinTargetRange ? 'Within the target range' : 'Outside the target range — that\'s okay, focus on the content'}
            </p>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center', marginBottom: 16 }}>
            There's no automated grading — compare your text against the guidelines above to self-assess.
          </p>
          {onComplete && (
            <button className="btn-gradient" style={{ width: '100%', marginTop: 8 }} onClick={onComplete}>Continue</button>
          )}
        </div>
      )}
      {error && <div role="alert" style={{ marginTop: 12 }}><ErrorBox message={error} /></div>}
    </div>
  );
}
