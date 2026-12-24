import { useCallback, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import GrammarLessonView from '../components/GrammarLessonView';
import { getGrammarTopics, getGrammarLessons } from '../services/englishGrammarService';

function TopicsBody() {
  const navigate = useNavigate();
  const [topics, setTopics] = useState(null);
  const [lessons, setLessons] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([getGrammarTopics(), getGrammarLessons()]).then(([t, l]) => {
      setTopics(t);
      setLessons(l);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingSpinner />;
  if (!topics || !lessons) return <LoadError onRetry={load} />;

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      {topics.map((topic) => (
        <div key={topic.id} style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)' }}>{topic.name}</h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{topic.completedCount}/{topic.lessonCount} done</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {lessons.filter((l) => l.topicId === topic.id).map((lesson) => (
              <button
                key={lesson.id}
                onClick={() => navigate(`/english/grammar/${lesson.slug}`)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 16px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)',
                  background: 'var(--surface)',
                  color: 'var(--text)',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  textAlign: 'left',
                }}
              >
                <span>{lesson.title}</span>
                <span style={{ fontSize: '0.72rem', color: lesson.completed ? 'var(--success)' : lesson.started ? 'var(--warning)' : 'var(--text-muted)' }}>
                  {lesson.completed ? 'Done' : lesson.started ? 'In progress' : lesson.level}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function GrammarPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>Grammar</h1>
        {slug ? (
          <button
            onClick={() => navigate('/english/grammar')}
            style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
          >
            All Topics
          </button>
        ) : (
          <button
            onClick={() => navigate('/english')}
            style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
          >
            English Today
          </button>
        )}
      </header>
      <EnglishConnectGate>
        {slug ? <GrammarLessonView key={slug} slug={slug} /> : <TopicsBody />}
      </EnglishConnectGate>
    </div>
  );
}
