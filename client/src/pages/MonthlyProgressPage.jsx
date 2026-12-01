import { useState, useEffect } from 'react';
import { getMonthlyProgress } from '../services/cognitiveService';

const PHASE_INFO = {
  working_memory: {
    label: 'Working Memory',
    description: 'Building the foundation — strengthen your ability to hold and manipulate information under load.',
    icon: '🔢',
    color: '#3b82f6',
    exercises: ['Number sequence recall', 'Dual N-back exercises', 'Mental arithmetic chains'],
  },
  deep_work: {
    label: 'Deep Work',
    description: 'Building focus stamina — extend your ability to concentrate on cognitively demanding tasks.',
    icon: '🎯',
    color: '#6366f1',
    exercises: ['25/45/90-minute focus blocks', 'Distraction journaling', 'Flow state triggers'],
  },
  decision_speed: {
    label: 'Decision Speed',
    description: 'Training fast, decisive thinking — reduce analysis paralysis under uncertainty.',
    icon: '⚡',
    color: '#f59e0b',
    exercises: ['Startup scenario sprints', 'Timed QA analysis', 'Rapid risk assessment'],
  },
  mental_models: {
    label: 'Mental Models',
    description: 'Building a framework library — apply cross-domain reasoning to novel problems.',
    icon: '🧠',
    color: '#10b981',
    exercises: ['First-principles breakdowns', 'Inversion exercises', 'Second-order thinking logs'],
  },
};

const PHASES_ORDER = ['working_memory', 'deep_work', 'decision_speed', 'mental_models'];

export default function MonthlyProgressPage() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMonthlyProgress()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  const currentPhase = data?.currentPhase || 'working_memory';
  const phaseIdx     = data?.phaseIndex   ?? 0;
  const startedAt    = data?.startedAt ? new Date(data.startedAt) : new Date();

  return (
    <div style={{ padding: '32px 40px', maxWidth: 780, margin: '0 auto' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>Monthly Progress</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 28 }}>
        4-month cognitive development program
      </p>

      {/* Timeline */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginBottom: 36, overflowX: 'auto', paddingBottom: 4 }}>
        {PHASES_ORDER.map((phase, i) => {
          const info    = PHASE_INFO[phase];
          const past    = i < phaseIdx;
          const current = i === phaseIdx;
          return (
            <div key={phase} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
                <div style={{
                  width: 44, height: 44, borderRadius: '50%',
                  background: current ? info.color : past ? `${info.color}60` : '#1a1a28',
                  border: `3px solid ${current ? info.color : past ? `${info.color}80` : 'var(--border)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.2rem',
                  boxShadow: current ? `0 0 16px ${info.color}60` : 'none',
                }}>{info.icon}</div>
                <span style={{
                  fontSize: '0.65rem', fontWeight: current ? 700 : 400,
                  color: current ? info.color : 'var(--text-muted)',
                  marginTop: 6, textAlign: 'center', maxWidth: 80,
                }}>Month {i + 1}</span>
                <span style={{
                  fontSize: '0.62rem', color: current ? info.color : 'var(--text-muted)',
                  textAlign: 'center', maxWidth: 80, fontWeight: current ? 600 : 400,
                }}>{info.label}</span>
              </div>
              {i < PHASES_ORDER.length - 1 && (
                <div style={{
                  height: 2, flex: 0.5, background: i < phaseIdx ? '#6366f1' : 'var(--border)',
                  marginBottom: 28,
                }} />
              )}
            </div>
          );
        })}
      </div>

      {/* Current phase card */}
      {(() => {
        const info  = PHASE_INFO[currentPhase];
        return (
          <div style={{
            background: `${info.color}0a`, border: `1px solid ${info.color}44`,
            borderRadius: 14, padding: '28px 28px', marginBottom: 24,
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
              <span style={{ fontSize: '2.5rem' }}>{info.icon}</span>
              <div>
                <p style={{ fontSize: '0.7rem', color: info.color, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>
                  Current Phase — Month {phaseIdx + 1}
                </p>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text)', margin: '0 0 10px' }}>{info.label}</h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>{info.description}</p>
              </div>
            </div>
            <div style={{ marginTop: 20, paddingTop: 16, borderTop: `1px solid ${info.color}30` }}>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Focus Exercises</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {info.exercises.map((ex) => (
                  <span key={ex} style={{
                    background: `${info.color}18`, color: info.color,
                    borderRadius: 6, padding: '4px 10px', fontSize: '0.75rem', fontWeight: 500,
                  }}>{ex}</span>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Meta */}
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px' }}>
          <p style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)', margin: 0 }}>
            {startedAt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginTop: 4 }}>Program Started</p>
        </div>
        <div style={{ flex: 1, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px' }}>
          <p style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)', margin: 0 }}>
            Month {phaseIdx + 1} of 4
          </p>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginTop: 4 }}>Program Progress</p>
        </div>
        <div style={{ flex: 1, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px' }}>
          <p style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)', margin: 0 }}>
            {data?.monthsElapsed ?? 0} months
          </p>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginTop: 4 }}>Elapsed</p>
        </div>
      </div>
    </div>
  );
}
