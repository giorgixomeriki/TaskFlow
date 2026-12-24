import { useState, useEffect, useCallback } from 'react';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';
import ErrorBox from './ErrorBox';
import useSpeech from '../hooks/useSpeech';
import { getListeningTextDetail, submitListeningAttempt } from '../services/englishListeningService';
import { lookupVocabularyWord, addWordToDeck } from '../services/englishVocabularyService';

function WordPopover({ word, onClose }) {
  const [entry, setEntry] = useState(undefined); // undefined = loading, null = not found
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setEntry(undefined);
    setAdded(false);
    lookupVocabularyWord(word).then(setEntry).catch(() => setEntry(null));
  }, [word]);

  const handleAdd = async () => {
    if (!entry) return;
    await addWordToDeck(entry.id);
    setAdded(true);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.4)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 460,
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: '16px 16px 0 0',
          padding: 22,
        }}
      >
        {entry === undefined ? (
          <LoadingSpinner />
        ) : entry === null ? (
          <div>
            <p style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{word}</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Not in the vocabulary library yet.</p>
          </div>
        ) : (
          <div>
            <p style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>{entry.displayWord}</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 4 }}>{entry.englishDefinition}</p>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 4 }}>{entry.georgianTranslation}</p>
            <button
              className="btn-gradient"
              style={{ width: '100%', marginTop: 14 }}
              onClick={handleAdd}
              disabled={added || !!entry.userState}
            >
              {added || entry.userState ? 'In your deck' : 'Add to Vocabulary'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ClickableTranscript({ transcript }) {
  const [selected, setSelected] = useState(null);
  const lines = transcript.split('\n');

  return (
    <div style={{ fontSize: '0.95rem', color: 'var(--text)', lineHeight: 1.9 }}>
      {lines.map((line, lineIndex) => {
        const tokens = line.split(/(\s+)/);
        return (
          <p key={lineIndex} style={{ marginBottom: 6 }}>
            {tokens.map((token, i) => {
              const clean = token.replace(/[^a-zA-Z']/g, '');
              if (!clean) return <span key={i}>{token}</span>;
              return (
                <span
                  key={i}
                  onClick={() => setSelected(clean.toLowerCase())}
                  style={{ cursor: 'pointer', borderRadius: 3 }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--surface)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                >
                  {token}
                </span>
              );
            })}
          </p>
        );
      })}
      {selected && <WordPopover word={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

/** "Anna: Hello" is spoken as "Hello" in Anna's voice, so the names aren't read out. */
const toSpokenLines = (transcript) => transcript.split('\n').filter((l) => l.trim()).map((line) => {
  const match = line.match(/^([A-Z][\w .'-]{0,30}):\s*(.+)$/);
  return match ? { speaker: match[1], text: match[2] } : { text: line };
});

export default function ListeningTextView({ slug, onComplete }) {
  const [text, setText] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTranscript, setShowTranscript] = useState(false);
  const { supported, speaking, speak, stop } = useSpeech();
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setResult(null);
    setAnswers({});
    setShowTranscript(false);
    try {
      const data = await getListeningTextDetail(slug);
      setText(data);
    } catch {
      setError('This could not be loaded. The server may still be waking up.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      const payload = text.questions.map((q) => ({ questionIndex: q.index, answer: answers[q.index] || '' }));
      const res = await submitListeningAttempt(text.id, payload);
      setResult(res);
    } catch {
      setError('That wasn’t saved. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!text) return <LoadError message={error || undefined} onRetry={load} />;

  const allAnswered = text.questions.every((q) => answers[q.index]);

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {text.level} · {text.topic.replace(/-/g, ' ')} · {text.estimatedMinutes} min
      </p>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text)', margin: '4px 0 16px' }}>{text.title}</h2>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 20, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: showTranscript ? 14 : 0 }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            {supported
              ? 'Listen first and answer the questions, then check the transcript. The voice is your browser’s, not a recording.'
              : 'This browser can’t read text aloud, so use the transcript instead.'}
          </span>
        </div>
        {supported && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '12px 0' }}>
            {speaking ? (
              <button type="button" className="btn-gradient" onClick={stop}>■ Stop</button>
            ) : (
              <>
                <button type="button" className="btn-gradient" onClick={() => speak(toSpokenLines(text.transcript))}>▶ Play</button>
                <button type="button" className="btn-gradient" onClick={() => speak(toSpokenLines(text.transcript), { rate: 0.75 })}>▶ Slower</button>
              </>
            )}
          </div>
        )}
        {!showTranscript ? (
          <button
            className="btn-gradient"
            style={{ width: '100%' }}
            onClick={() => setShowTranscript(true)}
          >
            Show Transcript
          </button>
        ) : (
          <ClickableTranscript transcript={text.transcript} />
        )}
      </div>

      {!result ? (
        <div>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>Comprehension</h3>
          {text.questions.map((q) => (
            <div key={q.index} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 16, marginBottom: 10 }}>
              <p style={{ fontSize: '0.9rem', color: 'var(--text)', marginBottom: 10 }}>{q.prompt}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {q.options.map((opt) => (
                  <label key={opt} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.85rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name={`q-${q.index}`}
                      checked={answers[q.index] === opt}
                      onChange={() => setAnswers((prev) => ({ ...prev, [q.index]: opt }))}
                    />
                    {opt}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <button className="btn-gradient" style={{ width: '100%' }} onClick={handleSubmit} disabled={!allAnswered || submitting}>
            {submitting ? 'Submitting…' : 'Submit Answers'}
          </button>
        </div>
      ) : (
        <div>
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <p style={{ fontSize: '1.4rem', fontWeight: 800, color: result.scorePercent >= 70 ? 'var(--success)' : 'var(--warning)' }}>
              {result.correctCount}/{result.totalCount} ({result.scorePercent}%)
            </p>
          </div>
          {result.answers.map((a) => (
            <div key={a.questionIndex} style={{ fontSize: '0.85rem', marginBottom: 10 }}>
              <p style={{ color: a.isCorrect ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                {a.isCorrect ? 'Correct' : `Incorrect — correct answer: ${a.correctAnswer}`}
              </p>
              <p style={{ color: 'var(--text-muted)' }}>{a.explanation}</p>
            </div>
          ))}
          {onComplete && (
            <button className="btn-gradient" style={{ width: '100%', marginTop: 8 }} onClick={onComplete}>Continue</button>
          )}
        </div>
      )}
      {error && <div role="alert" style={{ marginTop: 12 }}><ErrorBox message={error} /></div>}
    </div>
  );
}
