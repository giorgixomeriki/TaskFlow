import { useState, useEffect } from 'react';
import { getWeeklyAnalytics } from '../services/cognitiveService';

function BarChart({ days, metric, color, label, unit }) {
  const values = days.map((d) => d[metric] || 0);
  const max    = Math.max(...values, 1);
  const dayLabels = days.map((d) => {
    const date = new Date(d.date);
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  });

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '18px 20px' }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 14 }}>{label}</p>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 80 }}>
        {values.length > 0 ? values.map((v, i) => (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>{v}{unit}</span>
            <div style={{
              width: '100%', borderRadius: 4,
              background: `${color}30`,
              height: 60,
              display: 'flex', alignItems: 'flex-end',
            }}>
              <div style={{
                width: '100%', borderRadius: 4,
                background: color,
                height: `${(v / max) * 100}%`,
                transition: 'height 0.4s ease',
              }} />
            </div>
            <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>{dayLabels[i]}</span>
          </div>
        )) : (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', alignSelf: 'center', width: '100%', textAlign: 'center' }}>No data yet</p>
        )}
      </div>
    </div>
  );
}

export default function WeeklyReviewPage() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getWeeklyAnalytics()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  const totals = data?.totals || {};
  const days   = data?.days   || [];

  return (
    <div style={{ padding: '32px 40px', maxWidth: 860, margin: '0 auto' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>Weekly Review</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 28 }}>
        Last 7 days of cognitive performance
      </p>

      {/* Totals summary */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
        {[
          { label: 'Deep Work',    value: totals.deepWorkMinutes, unit: 'min',  color: 'var(--primary)' },
          { label: 'Trainer',      value: totals.mathProblems,    unit: ' sess', color: '#6366f1' },
          { label: 'Reading',      value: totals.readingPages,    unit: ' pg',  color: '#10b981' },
          { label: 'Decisions',    value: totals.startupDecisions, unit: '',    color: '#f59e0b' },
          { label: 'Avg Energy',   value: totals.avgEnergy,       unit: '/10',  color: '#8b5cf6' },
        ].map(({ label, value, unit, color }) => (
          <div key={label} style={{
            flex: 1, minWidth: 100, background: 'var(--surface)',
            border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px',
          }}>
            <p style={{ fontSize: '1.5rem', fontWeight: 800, color, margin: 0, lineHeight: 1 }}>
              {value ?? 0}<span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{unit}</span>
            </p>
            <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginTop: 6 }}>{label}</p>
          </div>
        ))}
      </div>

      {/* Bar charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <BarChart days={days} metric="deepWorkMinutes"  color="#3b82f6" label="Deep Work (min)"   unit="m" />
        <BarChart days={days} metric="mathProblems"     color="#6366f1" label="Trainer Sessions"  unit="" />
        <BarChart days={days} metric="startupDecisions" color="#f59e0b" label="Decisions Made"    unit="" />
        <BarChart days={days} metric="energyLevel"      color="#8b5cf6" label="Energy Level"      unit="" />
      </div>

      {days.length === 0 && (
        <div style={{
          marginTop: 20, background: 'var(--surface)', border: '1px solid var(--border)',
          borderRadius: 12, padding: '40px 32px', textAlign: 'center',
        }}>
          <p style={{ color: 'var(--text-muted)' }}>No data for the past 7 days. Start training to see your review.</p>
        </div>
      )}
    </div>
  );
}
