import { useCallback, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import GrammarLessonView from '../components/GrammarLessonView';
import StartPractice from '../components/learn/StartPractice';
import { getLearnHome } from '../services/englishLearnService';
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

/** The adaptive exercises that belong to a lesson. Shows nothing if they can't be loaded: the lesson works without them. */
function LessonPractice({ slug }) {
  const [home, setHome] = useState(null);
  useEffect(() => { getLearnHome().then(setHome).catch(() => {}); }, []);
  const topic = home?.topics.find((t) => t.lessons?.includes(slug));
  if (!topic) return null;
  return (
    <section className="en-card" style={{ maxWidth: 640, margin: '16px auto 0' }}>
      <h2 className="en-h2">Now use it</h2>
      <p className="en-muted" style={{ marginBottom: 12 }}>
        “{topic.title}”: build, translate, correct and say sentences for about 20 minutes. It gets harder or easier as you go.
      </p>
      <StartPractice options={{ mode: 'Topic', minutes: 20, topicSlug: topic.slug }} label="Practise this topic" hasActive={Boolean(home.activeSession)} />
    </section>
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
        {slug ? <><GrammarLessonView key={slug} slug={slug} /><LessonPractice slug={slug} /></> : <TopicsBody />}
      </EnglishConnectGate>
    </div>
  );
}
