import { useState, useEffect, useRef } from 'react';
import { useCognitive } from '../providers/CognitiveProvider';
import { saveEnergy, startDeepWork, updateMode } from '../services/cognitiveService';

const MODES = ['qa', 'developer', 'founder', 'student'];
const DEEP_WORK_OPTIONS = [25, 45, 90];

function MetricCard({ label, value, unit, color }) {
  return (
    <div style={{
      background: 'var(--surface)', border: '1px solid var(--border)',
      borderRadius: 12, padding: '16px 20px', flex: 1, minWidth: 120,
    }}>
      <p style={{ fontSize: '1.8rem', fontWeight: 800, color: color || 'var(--text)', lineHeight: 1 }}>
        {value}<span style={{ fontSize: '0.9rem', fontWeight: 400, color: 'var(--text-muted)', marginLeft: 4 }}>{unit}</span>
      </p>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 6 }}>{label}</p>
    </div>
  );
}

function EnergySlider({ current, onSave }) {
  const [val, setVal] = useState(current || 5);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setVal(current || 5); }, [current]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await onSave(val);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      return res;
    } finally {
      setSaving(false);
    }
  };

  const color = val >= 7 ? '#10b981' : val >= 5 ? '#f59e0b' : '#ef4444';

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '20px 24px' }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>Energy Level</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <span style={{ fontSize: '2rem', fontWeight: 800, color, minWidth: 32, textAlign: 'center' }}>{val}</span>
        <input
          type="range" min={1} max={10} value={val}
          onChange={(e) => setVal(Number(e.target.value))}
          style={{ flex: 1, accentColor: color }}
        />
        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            background: saved ? '#10b981' : 'var(--primary)', color: '#fff',
            border: 'none', borderRadius: 8, padding: '8px 16px',
            fontSize: '0.8rem', cursor: saving ? 'not-allowed' : 'pointer', fontWeight: 600,
          }}
        >
          {saved ? 'Saved ✓' : saving ? '…' : 'Log'}
        </button>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 6 }}>
        <span>1 — Exhausted</span><span>5 — Okay</span><span>10 — Peak</span>
      </div>
    </div>
  );
}

function DeepWorkTimer({ onComplete }) {
  const [selected, setSelected] = useState(45);
  const [running, setRunning]   = useState(false);
  const [seconds, setSeconds]   = useState(0);
  const intervalRef = useRef(null);

  const totalSecs = selected * 60;
  const remaining = totalSecs - seconds;
  const pct       = (seconds / totalSecs) * 100;

  const start = () => { setRunning(true); setSeconds(0); };
  const stop  = () => { setRunning(false); clearInterval(intervalRef.current); setSeconds(0); };

  useEffect(() => {
    if (!running) return;
    intervalRef.current = setInterval(() => {
      setSeconds((s) => {
        if (s + 1 >= totalSecs) {
          clearInterval(intervalRef.current);
          setRunning(false);
          onComplete(selected);
          return 0;
        }
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [running, selected, totalSecs, onComplete]);

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '20px 24px' }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16 }}>Deep Work Timer</p>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {DEEP_WORK_OPTIONS.map((m) => (
          <button
            key={m}
            onClick={() => { if (!running) setSelected(m); }}
            style={{
              background: selected === m ? 'var(--primary)' : 'var(--surface-alt, #1a1a22)',
              color: selected === m ? '#fff' : 'var(--text-muted)',
              border: '1px solid var(--border)', borderRadius: 8,
              padding: '6px 14px', fontSize: '0.8rem', cursor: running ? 'not-allowed' : 'pointer',
              fontWeight: selected === m ? 700 : 400,
            }}
          >{m}m</button>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div style={{ position: 'relative', width: 72, height: 72 }}>
          <svg width="72" height="72" style={{ transform: 'rotate(-90deg)' }}>
            <circle cx="36" cy="36" r="30" fill="none" stroke="var(--border)" strokeWidth="4" />
            <circle cx="36" cy="36" r="30" fill="none" stroke="var(--primary)" strokeWidth="4"
              strokeDasharray={`${2 * Math.PI * 30}`}
              strokeDashoffset={`${2 * Math.PI * 30 * (1 - pct / 100)}`}
              strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s linear' }} />
          </svg>
          <span style={{
            position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text)',
          }}>{fmt(running ? remaining : totalSecs)}</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {!running
            ? <button onClick={start} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 20px', fontWeight: 600, cursor: 'pointer' }}>Start</button>
            : <button onClick={stop}  style={{ background: 'var(--danger)',  color: '#fff', border: 'none', borderRadius: 8, padding: '8px 20px', fontWeight: 600, cursor: 'pointer' }}>Stop</button>
          }
        </div>
      </div>
    </div>
  );
}

export default function CognitiveDashboard() {
  const { profile, todayMetrics, deepWorkCount, loading, refreshDashboard, setMode } = useCognitive();
  const [toast, setToast]       = useState(null);
  const [modeLoading, setModeLoading] = useState(false);

  const metrics = todayMetrics || { deepWorkMinutes: 0, mathProblems: 0, chessPuzzles: 0, readingPages: 0, startupDecisions: 0, energyLevel: 5 };

  const handleEnergySave = async (level) => {
    const res = await saveEnergy(level);
    await refreshDashboard();
    if (res.recoverySuggestion) {
      setToast('Low energy detected for 3+ days. Consider a rest day or lighter schedule.');
      setTimeout(() => setToast(null), 6000);
    }
    return res;
  };

  const handleDeepWorkComplete = async (mins) => {
    await startDeepWork(mins);
    await refreshDashboard();
    setToast(`Deep work session (${mins}m) recorded!`);
    setTimeout(() => setToast(null), 3000);
  };

  const handleModeChange = async (mode) => {
    setModeLoading(true);
    try {
      await updateMode(mode);
      setMode(mode);
    } finally {
      setModeLoading(false);
    }
  };

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <div style={{ padding: '32px 40px', maxWidth: 900, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', margin: 0 }}>Cognitive Dashboard</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 4 }}>Track your mental performance today</p>
        </div>
        {/* Mode selector */}
        <div style={{ display: 'flex', gap: 6 }}>
          {MODES.map((m) => (
            <button
              key={m}
              onClick={() => handleModeChange(m)}
              disabled={modeLoading}
              style={{
                background: profile.mode === m ? 'rgba(99,102,241,0.15)' : 'transparent',
                color: profile.mode === m ? '#a78bfa' : 'var(--text-muted)',
                border: `1px solid ${profile.mode === m ? '#6366f1' : 'var(--border)'}`,
                borderRadius: 8, padding: '5px 12px', fontSize: '0.75rem',
                cursor: modeLoading ? 'not-allowed' : 'pointer', fontWeight: profile.mode === m ? 700 : 400,
                textTransform: 'capitalize',
              }}
            >{m}</button>
          ))}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div style={{
          background: '#1a1a2e', border: '1px solid #6366f1', borderRadius: 10,
          padding: '12px 18px', marginBottom: 24, color: '#a78bfa', fontSize: '0.85rem',
        }}>{toast}</div>
      )}

      {/* Metrics row */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        <MetricCard label="Deep Work" value={metrics.deepWorkMinutes} unit="min" color="var(--primary)" />
        <MetricCard label="Trainer Sessions" value={metrics.mathProblems} unit="" color="#6366f1" />
        <MetricCard label="Reading Pages" value={metrics.readingPages} unit="pg" color="#10b981" />
        <MetricCard label="Decisions" value={metrics.startupDecisions} unit="" color="#f59e0b" />
        <MetricCard label="Sessions Today" value={deepWorkCount} unit="" color="#8b5cf6" />
      </div>

      {/* Energy + Deep Work */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        <EnergySlider current={metrics.energyLevel} onSave={handleEnergySave} />
        <DeepWorkTimer onComplete={handleDeepWorkComplete} />
      </div>

      {/* Quick links */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        {[
          { href: '/routine/today',              label: 'Today\'s Routine', icon: '📋', color: '#3b82f6' },
          { href: '/training/qa',                label: 'QA Trainer',       icon: '🧠', color: '#6366f1' },
          { href: '/training/startup-decisions', label: 'Decisions',        icon: '🎯', color: '#f59e0b' },
          { href: '/training/memory',            label: 'Memory',           icon: '🔢', color: '#10b981' },
          { href: '/review/weekly',              label: 'Weekly Review',    icon: '📊', color: '#8b5cf6' },
          { href: '/progress/monthly',           label: 'Monthly Progress', icon: '🏆', color: '#ef4444' },
        ].map(({ href, label, icon, color }) => (
          <a
            key={href} href={href}
            style={{
              display: 'flex', alignItems: 'center', gap: 10,
              background: 'var(--surface)', border: '1px solid var(--border)',
              borderRadius: 10, padding: '14px 16px', textDecoration: 'none',
              color: 'var(--text)', transition: 'border-color 0.15s',
            }}
            onMouseEnter={(e) => e.currentTarget.style.borderColor = color}
            onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border)'}
          >
            <span style={{ fontSize: '1.3rem' }}>{icon}</span>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{label}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
