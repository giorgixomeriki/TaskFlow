import { useState, useEffect } from 'react';
import { getTodayRoutine, generateRoutine } from '../services/cognitiveService';

const TYPE_COLORS = {
  math:             '#3b82f6',
  programming_logic:'#6366f1',
  qa_thinking:      '#8b5cf6',
  startup:          '#f59e0b',
  reading:          '#10b981',
};

export default function TodayRoutinePage() {
  const [routine,   setRoutine]   = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [generating, setGenerating] = useState(false);
  const [completed, setCompleted] = useState(new Set());

  useEffect(() => {
    getTodayRoutine()
      .then((data) => {
        if (data) {
          setRoutine(data.parsed || JSON.parse(data.routineJSON));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const data = await generateRoutine();
      setRoutine(data.parsed);
      setCompleted(new Set());
    } finally {
      setGenerating(false);
    }
  };

  const toggleBlock = (idx) => {
    setCompleted((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <div style={{ padding: '32px 40px', maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', margin: 0 }}>Today's Routine</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 4 }}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <button
          onClick={handleGenerate}
          disabled={generating}
          style={{
            background: 'var(--primary)', color: '#fff', border: 'none',
            borderRadius: 8, padding: '9px 18px', fontWeight: 600,
            fontSize: '0.85rem', cursor: generating ? 'not-allowed' : 'pointer',
          }}
        >
          {generating ? 'Generating…' : routine ? 'Regenerate' : 'Generate Routine'}
        </button>
      </div>

      {!routine ? (
        <div style={{
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12,
          padding: '48px 32px', textAlign: 'center',
        }}>
          <p style={{ fontSize: '2rem', marginBottom: 12 }}>📋</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No routine for today yet.</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 4 }}>Click "Generate Routine" to build one based on your mode.</p>
        </div>
      ) : (
        <>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20,
            background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 8, padding: '10px 16px',
          }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Mode:</span>
            <span style={{
              background: '#6366f120', color: '#a78bfa',
              borderRadius: 4, padding: '2px 8px', fontSize: '0.75rem', fontWeight: 700,
              textTransform: 'capitalize',
            }}>{routine.mode}</span>
            <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {completed.size}/{routine.blocks?.length} complete
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {(routine.blocks || []).map((block, idx) => {
              const done  = completed.has(idx);
              const color = TYPE_COLORS[block.type] || 'var(--primary)';
              return (
                <div
                  key={idx}
                  onClick={() => toggleBlock(idx)}
                  style={{
                    background: done ? `${color}10` : 'var(--surface)',
                    border: `1px solid ${done ? color : 'var(--border)'}`,
                    borderRadius: 12, padding: '16px 20px', cursor: 'pointer',
                    display: 'flex', alignItems: 'flex-start', gap: 14,
                    transition: 'all 0.15s',
                    opacity: done ? 0.7 : 1,
                  }}
                >
                  <div style={{
                    width: 22, height: 22, borderRadius: '50%', flexShrink: 0, marginTop: 2,
                    background: done ? color : 'transparent',
                    border: `2px solid ${color}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {done && <span style={{ color: '#fff', fontSize: '0.7rem' }}>✓</span>}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                      <p style={{
                        fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)',
                        margin: 0, textDecoration: done ? 'line-through' : 'none',
                      }}>{block.label}</p>
                      <span style={{
                        background: `${color}20`, color,
                        borderRadius: 4, padding: '1px 7px', fontSize: '0.65rem', fontWeight: 600,
                      }}>{block.durationMin}m</span>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>{block.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
