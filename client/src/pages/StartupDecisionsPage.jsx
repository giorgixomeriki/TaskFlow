import { useState, useEffect } from 'react';
import { getStartupScenario, submitStartupDecision } from '../services/cognitiveService';

export default function StartupDecisionsPage() {
  const [data,    setData]    = useState(null);
  const [decision, setDecision] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);
  const [history, setHistory] = useState([]);

  const fetchScenario = async () => {
    setLoading(true);
    try {
      const res = await getStartupScenario();
      setData(res);
      setDecision('');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchScenario(); }, []);

  const handleSubmit = async () => {
    if (!decision.trim() || !data) return;
    setSaving(true);
    try {
      await submitStartupDecision(data.scenario, decision.trim());
      setHistory((h) => [{ scenario: data.scenario, decision: decision.trim() }, ...h].slice(0, 5));
      await fetchScenario();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: '32px 40px', maxWidth: 720, margin: '0 auto' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>Startup Decision Engine</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 32 }}>
        Train fast, decisive thinking under uncertainty.
      </p>

      {loading ? (
        <div style={{ color: 'var(--text-muted)', padding: 40 }}>Loading scenario…</div>
      ) : (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '28px 28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
            <span style={{
              background: '#f59e0b20', color: '#f59e0b',
              borderRadius: 4, padding: '2px 8px', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase',
            }}>Scenario {(data?.scenarioIndex ?? 0) + 1} of {data?.total}</span>
            <span style={{
              background: '#6366f120', color: '#a78bfa',
              borderRadius: 4, padding: '2px 8px', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase',
            }}>Mode: {data?.mode}</span>
          </div>

          <div style={{
            background: '#0f0f1a', border: '1px solid #f59e0b44',
            borderRadius: 10, padding: '20px 22px', marginBottom: 20,
          }}>
            <p style={{ fontSize: '1rem', fontWeight: 600, color: '#fde68a', lineHeight: 1.6, margin: 0 }}>
              {data?.scenario}
            </p>
          </div>

          <textarea
            value={decision}
            onChange={(e) => setDecision(e.target.value)}
            placeholder="What is your decision and reasoning?"
            rows={5}
            style={{
              width: '100%', background: '#0a0a12', border: '1px solid var(--border)',
              borderRadius: 8, padding: '12px 14px', color: 'var(--text)',
              fontSize: '0.875rem', lineHeight: 1.7, resize: 'vertical', boxSizing: 'border-box',
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
            <button
              onClick={fetchScenario}
              style={{
                background: 'transparent', color: 'var(--text-muted)',
                border: '1px solid var(--border)', borderRadius: 8,
                padding: '8px 16px', fontSize: '0.8rem', cursor: 'pointer',
              }}
            >Skip</button>
            <button
              onClick={handleSubmit}
              disabled={!decision.trim() || saving}
              style={{
                background: decision.trim() ? '#f59e0b' : 'var(--surface)',
                color: decision.trim() ? '#000' : 'var(--text-muted)',
                border: 'none', borderRadius: 8, padding: '8px 20px',
                fontSize: '0.85rem', fontWeight: 600,
                cursor: !decision.trim() || saving ? 'not-allowed' : 'pointer',
              }}
            >{saving ? 'Saving…' : 'Record Decision →'}</button>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>Session History</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {history.map((h, i) => (
              <div key={i} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 16px' }}>
                <p style={{ fontSize: '0.78rem', color: '#fde68a', fontWeight: 600, marginBottom: 4 }}>{h.scenario}</p>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>{h.decision}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
