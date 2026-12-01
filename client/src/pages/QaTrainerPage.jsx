import { useState, useEffect } from 'react';
import { getQaQuestion, submitQaAnswer } from '../services/cognitiveService';

export default function QaTrainerPage() {
  const [data,     setData]     = useState(null);
  const [answer,   setAnswer]   = useState('');
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [history,  setHistory]  = useState([]);

  const fetchQuestion = async () => {
    setLoading(true);
    try {
      const res = await getQaQuestion();
      setData(res);
      setAnswer('');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchQuestion(); }, []);

  const handleSubmit = async () => {
    if (!answer.trim() || !data) return;
    setSaving(true);
    try {
      await submitQaAnswer(data.question, answer.trim());
      setHistory((h) => [{ question: data.question, answer: answer.trim() }, ...h].slice(0, 5));
      await fetchQuestion();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: '32px 40px', maxWidth: 720, margin: '0 auto' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>QA Thinking Trainer</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 32 }}>
        Practice edge-case thinking and defensive analysis.
      </p>

      {loading ? (
        <div style={{ color: 'var(--text-muted)', padding: 40 }}>Loading question…</div>
      ) : (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '28px 28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
            <span style={{
              background: '#6366f120', color: '#a78bfa',
              borderRadius: 4, padding: '2px 8px', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase',
            }}>Mode: {data?.mode}</span>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              Question {(data?.questionIndex ?? 0) + 1} of {data?.total}
            </span>
          </div>

          <div style={{
            background: '#0f0f1a', border: '1px solid #6366f144',
            borderRadius: 10, padding: '20px 22px', marginBottom: 20,
          }}>
            <p style={{ fontSize: '1rem', fontWeight: 600, color: '#c4b5fd', lineHeight: 1.6, margin: 0 }}>
              {data?.question}
            </p>
          </div>

          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Type your analysis here…"
            rows={5}
            style={{
              width: '100%', background: '#0a0a12', border: '1px solid var(--border)',
              borderRadius: 8, padding: '12px 14px', color: 'var(--text)',
              fontSize: '0.875rem', lineHeight: 1.7, resize: 'vertical', boxSizing: 'border-box',
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
            <button
              onClick={fetchQuestion}
              style={{
                background: 'transparent', color: 'var(--text-muted)',
                border: '1px solid var(--border)', borderRadius: 8,
                padding: '8px 16px', fontSize: '0.8rem', cursor: 'pointer',
              }}
            >Skip</button>
            <button
              onClick={handleSubmit}
              disabled={!answer.trim() || saving}
              style={{
                background: answer.trim() ? 'var(--primary)' : 'var(--surface)',
                color: answer.trim() ? '#fff' : 'var(--text-muted)',
                border: 'none', borderRadius: 8, padding: '8px 20px',
                fontSize: '0.85rem', fontWeight: 600,
                cursor: !answer.trim() || saving ? 'not-allowed' : 'pointer',
              }}
            >{saving ? 'Saving…' : 'Submit & Next →'}</button>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>Session History</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {history.map((h, i) => (
              <div key={i} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 16px' }}>
                <p style={{ fontSize: '0.78rem', color: '#a78bfa', fontWeight: 600, marginBottom: 4 }}>{h.question}</p>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>{h.answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
