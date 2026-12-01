import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  getSkills, startPractice, submitPracticeAnswer, completePracticeSession, getAiStatus, generateQuestions,
} from '../services/learningService';

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

function PracticeSetup({ topic, skillName, onStart }) {
  const [difficulty, setDifficulty] = useState('');
  const [count, setCount] = useState(10);
  const [starting, setStarting] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genMessage, setGenMessage] = useState('');

  useEffect(() => { getAiStatus().then((s) => setAiConfigured(s.configured)).catch(() => {}); }, []);

  const handleStart = async () => {
    setStarting(true);
    try {
      await onStart({ difficulty: difficulty || null, questionCount: Number(count) });
    } finally {
      setStarting(false);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setGenMessage('');
    try {
      const result = await generateQuestions({ topicId: topic.id, difficulty: difficulty || 'Medium', count: 5 });
      setGenMessage(`Added ${result.savedCount} new AI-generated question${result.savedCount === 1 ? '' : 's'}.`);
    } catch {
      setGenMessage('AI generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  if (topic.questionCount === 0) {
    return (
      <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'center' }}>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
          {skillName}
        </p>
        <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text)', marginBottom: 14 }}>{topic.name}</h2>
        <div style={{ background: 'var(--surface)', border: '1px dashed var(--border)', borderRadius: 'var(--radius-md)', padding: 24 }}>
          <p style={{ fontSize: '0.88rem', color: 'var(--text)', marginBottom: 6 }}>No questions here yet.</p>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
            {topic.name} doesn't have any practice questions in the bank yet — this isn't a bug, the topic just hasn't been
            {aiConfigured ? ' filled in. Generate some with AI below, or seed content for it directly.' : ' filled in. Add a content pack for it, or configure AI generation to fill it on demand.'}
          </p>
        </div>

        {aiConfigured && (
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="btn-gradient"
            style={{ width: '100%', marginTop: 16 }}
          >
            {generating ? 'Generating…' : 'Generate 5 questions with AI'}
          </button>
        )}
        {genMessage && <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8 }}>{genMessage}</p>}
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 460, margin: '0 auto' }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
        {skillName}
      </p>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text)', marginBottom: 20 }}>{topic.name}</h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Difficulty</span>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} style={inputStyle}>
            <option value="">Any</option>
            {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Number of questions</span>
          <input type="number" min={1} max={30} value={count} onChange={(e) => setCount(e.target.value)} style={inputStyle} />
        </label>
      </div>

      <button className="btn-gradient" style={{ width: '100%', marginBottom: 12 }} onClick={handleStart} disabled={starting}>
        {starting ? 'Starting…' : 'Start Practice'}
      </button>

      {aiConfigured && (
        <button
          onClick={handleGenerate}
          disabled={generating}
          style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border)', background: 'transparent', color: 'var(--text-muted)', fontSize: '0.78rem', cursor: 'pointer' }}
        >
          {generating ? 'Generating…' : 'Generate 5 more with AI'}
        </button>
      )}
      {genMessage && <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8, textAlign: 'center' }}>{genMessage}</p>}
    </div>
  );
}

function QuestionCard({ question, onAnswered }) {
  const [selected, setSelected] = useState(null);
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const isTyped = question.type === 'ShortAnswer';

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await submitPracticeAnswer(question.sessionId, {
        questionId: question.id,
        selectedOptionIndex: isTyped ? null : selected,
        responseText: isTyped ? text : null,
      });
      setResult(res);
    } finally {
      setSubmitting(false);
    }
  };

  const options = [question.optionA, question.optionB, question.optionC, question.optionD].filter(Boolean);

  return (
    <div style={{ maxWidth: 520, margin: '0 auto' }}>
      <div
        style={{
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
          padding: 28, minHeight: 200, display: 'flex', flexDirection: 'column', gap: 14, justifyContent: 'center',
        }}
      >
        <p style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text)' }}>{question.text}</p>

        {!isTyped && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {options.map((opt, idx) => {
              const isPicked = selected === idx;
              const isCorrectOption = result && idx === result.correctAnswerIndex;
              let borderColor = 'var(--border)';
              let background = 'transparent';
              let color = 'var(--text)';
              if (!result) {
                if (isPicked) { borderColor = 'var(--primary-light)'; background = 'rgba(59,130,246,0.1)'; }
              } else if (isCorrectOption) {
                borderColor = 'var(--success)'; background = 'rgba(16,185,129,0.1)'; color = 'var(--success)';
              } else if (isPicked && !result.isCorrect) {
                borderColor = 'var(--danger)'; background = 'rgba(239,68,68,0.1)'; color = 'var(--danger)';
              }
              return (
                <button
                  key={idx}
                  onClick={() => !result && setSelected(idx)}
                  disabled={!!result}
                  style={{
                    textAlign: 'left', padding: '10px 14px', borderRadius: 'var(--radius-md)',
                    border: `1px solid ${borderColor}`, background, color,
                    cursor: result ? 'default' : 'pointer', fontSize: '0.88rem',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8,
                  }}
                >
                  <span>{opt}</span>
                  {result && isPicked && <span style={{ fontSize: '0.72rem', opacity: 0.85 }}>Your answer</span>}
                </button>
              );
            })}
          </div>
        )}

        {isTyped && (
          result ? (
            <p style={{ fontSize: '0.88rem', color: 'var(--text)' }}>
              Your answer: <strong>{text.trim() === '' ? '(left blank)' : text}</strong>
            </p>
          ) : (
            <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Your answer…" style={inputStyle} />
          )
        )}

        {result && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <p style={{ fontSize: '0.9rem', fontWeight: 700, color: result.isCorrect ? 'var(--success)' : 'var(--danger)' }}>
              {result.isCorrect ? 'Correct' : 'Incorrect'}
            </p>
            {!result.isCorrect && (
              <p style={{ fontSize: '0.85rem', color: 'var(--text)' }}>Correct answer: <strong>{result.correctAnswerText}</strong></p>
            )}
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{result.explanation}</p>
          </div>
        )}
      </div>

      <div style={{ marginTop: 16 }}>
        {!result ? (
          <button
            className="btn-gradient" style={{ width: '100%' }} onClick={handleSubmit}
            disabled={submitting || (isTyped ? text.trim() === '' : selected === null)}
          >
            Submit
          </button>
        ) : (
          <button className="btn-gradient" style={{ width: '100%' }} onClick={() => onAnswered(result.isCorrect)}>
            Next
          </button>
        )}
      </div>
    </div>
  );
}

function ActiveSession({ sessionId, questions, onFinished }) {
  const [index, setIndex] = useState(0);

  const question = { ...questions[index], sessionId };

  const handleAnswered = async () => {
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
    } else {
      const summary = await completePracticeSession(sessionId);
      onFinished(summary);
    }
  };

  return (
    <div>
      <p style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 16 }}>
        {index + 1} / {questions.length}
      </p>
      <QuestionCard key={question.id} question={question} onAnswered={handleAnswered} />
    </div>
  );
}

function Results({ summary, onPracticeAgain, onBack }) {
  return (
    <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'center' }}>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text)', marginBottom: 20 }}>{summary.topicName} — Results</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 24 }}>
        <Stat label="Score" value={`${summary.percentCorrect}%`} />
        <Stat label="Questions" value={summary.totalQuestions} />
        <Stat label="Correct" value={summary.correctCount} color="var(--success)" />
        <Stat label="Incorrect" value={summary.incorrectCount} color="var(--danger)" />
      </div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
        <button className="btn-gradient" onClick={onPracticeAgain}>Practice Again</button>
        <button onClick={onBack} style={{ padding: '10px 20px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer' }}>
          Back to Learning
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 16 }}>
      <p style={{ fontSize: '1.4rem', fontWeight: 800, color: color || 'var(--text)' }}>{value}</p>
      <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
    </div>
  );
}

export default function PracticeSessionPage() {
  const { topicSlug } = useParams();
  const navigate = useNavigate();

  const [topic, setTopic] = useState(null);
  const [skillName, setSkillName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [session, setSession] = useState(null); // { sessionId, questions }
  const [summary, setSummary] = useState(null);

  const loadTopic = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const skills = await getSkills();
      for (const skill of skills) {
        const match = skill.topics.find((t) => t.slug === topicSlug);
        if (match) {
          setTopic(match);
          setSkillName(skill.name);
          setLoading(false);
          return;
        }
      }
      setError(`No topic found for "${topicSlug}".`);
      setLoading(false);
    } catch {
      setError('Could not reach the Learning service.');
      setLoading(false);
    }
  }, [topicSlug]);

  useEffect(() => { loadTopic(); }, [loadTopic]);

  const handleStart = async ({ difficulty, questionCount }) => {
    const result = await startPractice({ topicId: topic.id, difficulty, questionCount });
    setSession({ sessionId: result.sessionId, questions: result.questions });
  };

  const handleFinished = (finalSummary) => {
    setSummary(finalSummary);
    setSession(null);
  };

  const handlePracticeAgain = () => {
    setSummary(null);
    loadTopic();
  };

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <button
        onClick={() => navigate('/learning')}
        style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.8rem', cursor: 'pointer', marginBottom: 18 }}
      >
        ← Learning
      </button>

      {loading && <LoadingSpinner />}
      {error && <p style={{ color: 'var(--danger)', textAlign: 'center' }}>{error}</p>}

      {!loading && !error && summary && (
        <Results summary={summary} onPracticeAgain={handlePracticeAgain} onBack={() => navigate('/learning')} />
      )}

      {!loading && !error && !summary && session && (
        <ActiveSession sessionId={session.sessionId} questions={session.questions} onFinished={handleFinished} />
      )}

      {!loading && !error && !summary && !session && topic && (
        <PracticeSetup topic={topic} skillName={skillName} onStart={handleStart} />
      )}
    </div>
  );
}

const inputStyle = {
  padding: '9px 12px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border)',
  background: 'var(--bg)',
  color: 'var(--text)',
  fontSize: '0.88rem',
  outline: 'none',
};
