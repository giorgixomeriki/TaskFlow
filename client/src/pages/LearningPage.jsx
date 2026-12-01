import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import { getSkills, getProgress } from '../services/learningService';

const MASTERY_COLOR = {
  Weak: 'var(--danger)',
  Learning: 'var(--warning)',
  Good: 'var(--primary-light)',
  Strong: 'var(--success)',
};

function WeakAreaCard({ area, onPractice }) {
  return (
    <div
      style={{
        background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
        padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
      }}
    >
      <div>
        <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text)' }}>{area.topicName}</p>
        <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{area.skillName} · {area.correctPercent}% correct</p>
      </div>
      <button onClick={() => onPractice(area.topicId)} className="btn-gradient" style={{ padding: '6px 14px', fontSize: '0.78rem' }}>
        Practice
      </button>
    </div>
  );
}

function TopicRow({ topic, onPractice }) {
  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
        padding: '9px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{topic.name}</span>
        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{topic.questionCount} questions</span>
      </div>
      <button
        onClick={() => onPractice(topic.slug)}
        disabled={topic.questionCount === 0}
        style={{
          fontSize: '0.75rem', padding: '5px 12px', borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border)', background: 'transparent',
          color: topic.questionCount === 0 ? 'var(--text-muted)' : 'var(--text)',
          cursor: topic.questionCount === 0 ? 'not-allowed' : 'pointer',
        }}
      >
        {topic.questionCount === 0 ? 'No questions yet' : 'Practice →'}
      </button>
    </div>
  );
}

export default function LearningPage() {
  const navigate = useNavigate();
  const [skills, setSkills] = useState(null);
  const [weakAreas, setWeakAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getSkills(), getProgress()])
      .then(([skillsData, progressData]) => {
        setSkills(skillsData);
        setWeakAreas(progressData.weakAreas);
      })
      .catch(() => setError('Could not reach the Learning service. Is the SkillArena API running?'))
      .finally(() => setLoading(false));
  }, []);

  const goPractice = (slug) => navigate(`/learning/practice/${slug}`);

  if (loading) return <div style={{ padding: 48 }}><LoadingSpinner /></div>;

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>Learning</h1>
        <button
          onClick={() => navigate('/learning/progress')}
          style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
        >
          Progress
        </button>
      </header>

      {error && <p style={{ color: 'var(--danger)', marginBottom: 20 }}>{error}</p>}

      {weakAreas.length > 0 && (
        <section style={{ marginBottom: 28 }}>
          <h2 style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
            Weak Areas
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
            {weakAreas.map((a) => <WeakAreaCard key={a.topicId} area={a} onPractice={goPractice} />)}
          </div>
        </section>
      )}

      {skills?.map((skill) => (
        <section key={skill.id} style={{ marginBottom: 22 }}>
          <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>{skill.name}</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {skill.topics.map((topic) => (
              <TopicRow key={topic.id} topic={topic} onPractice={goPractice} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
