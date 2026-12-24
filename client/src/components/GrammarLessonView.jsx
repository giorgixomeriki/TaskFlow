import { useState, useEffect, useCallback } from 'react';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';
import ErrorBox from './ErrorBox';
import {
  getGrammarLessonDetail,
  startGrammarLesson,
  submitGrammarExercise,
  completeGrammarLesson,
} from '../services/englishGrammarService';

function ExerciseCard({ lessonId, exercise, result, onAnswered }) {
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submitAnswer = async (value) => {
    if (!value.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await submitGrammarExercise(lessonId, exercise.index, value);
      onAnswered(exercise.index, res);
    } catch {
      setError('That wasn’t saved. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = () => submitAnswer(answer);

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18, marginBottom: 12 }}>
      <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
        Exercise {exercise.index + 1} · {exercise.type.replace(/([A-Z])/g, ' $1').trim()}
      </p>
      <p style={{ fontSize: '0.95rem', color: 'var(--text)', marginBottom: 12 }}>{exercise.prompt}</p>

      {result ? (
        <div style={{ fontSize: '0.85rem' }}>
          <p style={{ color: result.isCorrect ? 'var(--success)' : 'var(--danger)', fontWeight: 700, marginBottom: 4 }}>
            {result.isCorrect ? 'Correct' : `Not quite — correct answer: ${result.correctAnswer}`}
          </p>
          <p style={{ color: 'var(--text-muted)' }}>{result.explanation}</p>
        </div>
      ) : exercise.options ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {exercise.options.map((opt) => (
            <button
              key={opt}
              onClick={() => { setAnswer(opt); submitAnswer(opt); }}
              disabled={submitting}
              style={{
                textAlign: 'left',
                padding: '9px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border)',
                background: 'var(--bg)',
                color: 'var(--text)',
                cursor: 'pointer',
                fontSize: '0.88rem',
              }}
            >
              {opt}
            </button>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            placeholder="Your answer…"
            style={{ flex: 1, padding: '9px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.88rem' }}
          />
          <button className="btn-gradient" onClick={handleSubmit} disabled={submitting}>Check</button>
        </div>
      )}
      {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.82rem', marginTop: 8 }}>{error}</p>}
    </div>
  );
}

export default function GrammarLessonView({ slug, onComplete }) {
  const [lesson, setLesson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [results, setResults] = useState({});
  const [completing, setCompleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getGrammarLessonDetail(slug);
      setLesson(data);
      startGrammarLesson(data.id).catch(() => {});
    } catch {
      setError('This could not be loaded. The server may still be waking up.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  const handleAnswered = (index, result) => {
    setResults((prev) => ({ ...prev, [index]: result }));
  };

  const handleComplete = async () => {
    setCompleting(true);
    setError('');
    try {
      await completeGrammarLesson(lesson.id);
      onComplete?.();
    } catch {
      setError('That wasn’t saved. Check your connection and try again.');
    } finally {
      setCompleting(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!lesson) return <LoadError message={error || undefined} onRetry={load} />;

  const allAnswered = lesson.exercises.length === 0 || lesson.exercises.every((ex) => results[ex.index]);

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {lesson.topicName} · {lesson.level}
      </p>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text)', margin: '4px 0 16px' }}>{lesson.title}</h2>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18, marginBottom: 16 }}>
        <p style={{ fontSize: '0.9rem', color: 'var(--text)', lineHeight: 1.6, marginBottom: 12 }}>{lesson.explanation}</p>
        <p style={{ fontSize: '0.85rem', color: 'var(--primary-light)', fontWeight: 600, marginBottom: 12 }}>{lesson.rule}</p>

        {lesson.examples.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            {lesson.examples.map((ex, i) => (
              <div key={i} style={{ marginBottom: 6 }}>
                <p style={{ fontSize: '0.86rem', color: 'var(--text)' }}>{ex.english}</p>
                {ex.georgian && <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{ex.georgian}</p>}
              </div>
            ))}
          </div>
        )}

        {lesson.commonMistakes.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginBottom: 12 }}>
            <p style={{ fontSize: '0.75rem', color: 'var(--warning)', fontWeight: 700, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Common mistakes</p>
            {lesson.commonMistakes.map((m, i) => (
              <div key={i} style={{ marginBottom: 8, fontSize: '0.82rem' }}>
                <p style={{ color: 'var(--danger)' }}>✗ {m.mistake}</p>
                <p style={{ color: 'var(--success)' }}>✓ {m.correction}</p>
                <p style={{ color: 'var(--text-muted)' }}>{m.note}</p>
              </div>
            ))}
          </div>
        )}

        {lesson.georgianNote && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{lesson.georgianNote}</p>
          </div>
        )}
      </div>

      {lesson.exercises.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>Practice</h3>
          {lesson.exercises.map((ex) => (
            <ExerciseCard key={ex.index} lessonId={lesson.id} exercise={ex} result={results[ex.index]} onAnswered={handleAnswered} />
          ))}
        </div>
      )}

      {lesson.completed ? (
        <p style={{ textAlign: 'center', fontSize: '0.85rem', color: 'var(--success)', fontWeight: 600 }}>Lesson completed</p>
      ) : (
        <button className="btn-gradient" style={{ width: '100%' }} onClick={handleComplete} disabled={completing || !allAnswered}>
          {completing ? 'Saving…' : allAnswered ? 'Complete Lesson' : 'Answer all exercises to continue'}
        </button>
      )}
      {error && <div role="alert" style={{ marginTop: 12 }}><ErrorBox message={error} /></div>}
    </div>
  );
}
