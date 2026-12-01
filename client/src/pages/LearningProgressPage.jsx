import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import { getProgress } from '../services/learningService';

const MASTERY_COLOR = {
  Weak: 'var(--danger)',
  Learning: 'var(--warning)',
  Good: 'var(--primary-light)',
  Strong: 'var(--success)',
};

export default function LearningProgressPage() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { getProgress().then(setProgress).finally(() => setLoading(false)); }, []);

  if (loading) return <div style={{ padding: 48 }}><LoadingSpinner /></div>;

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>Learning Progress</h1>
        <button
          onClick={() => navigate('/learning')}
          style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
        >
          Learning
        </button>
      </header>

      {(!progress || progress.topics.length === 0) && (
        <p style={{ color: 'var(--text-muted)' }}>No practice sessions yet — start one from the Learning page.</p>
      )}

      {progress?.topics.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <th style={thStyle}>Topic</th>
                <th style={thStyle}>Skill</th>
                <th style={thStyle}>Sessions</th>
                <th style={thStyle}>Answered</th>
                <th style={thStyle}>Correct %</th>
                <th style={thStyle}>Mastery</th>
                <th style={thStyle}>Last Practiced</th>
              </tr>
            </thead>
            <tbody>
              {progress.topics.map((t) => (
                <tr key={t.topicId} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={tdStyle}>{t.topicName}</td>
                  <td style={{ ...tdStyle, color: 'var(--text-muted)' }}>{t.skillName}</td>
                  <td style={tdStyle}>{t.attempts}</td>
                  <td style={tdStyle}>{t.questionsAnswered}</td>
                  <td style={tdStyle}>{t.correctPercent}%</td>
                  <td style={tdStyle}>
                    <span style={{ color: MASTERY_COLOR[t.masteryLabel] || 'var(--text)', fontWeight: 600 }}>{t.masteryLabel}</span>
                  </td>
                  <td style={{ ...tdStyle, color: 'var(--text-muted)' }}>
                    {t.lastPracticedAt ? new Date(t.lastPracticedAt).toLocaleDateString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const thStyle = { padding: '8px 10px' };
const tdStyle = { padding: '10px', color: 'var(--text)' };
