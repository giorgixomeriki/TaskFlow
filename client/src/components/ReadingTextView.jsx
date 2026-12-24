import { useState, useEffect, useCallback, useRef } from 'react';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';
import ErrorBox from './ErrorBox';
import { getReadingTextDetail, submitReadingAttempt, getReadingNote, saveReadingNote } from '../services/englishReadingService';
import { lookupVocabularyWord, addWordToDeck } from '../services/englishVocabularyService';

const NOTE_SAVE_DEBOUNCE_MS = 1200;

function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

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

function ClickableBody({ body }) {
  const [selected, setSelected] = useState(null);
  const tokens = body.split(/(\s+)/);

  return (
    <div style={{ fontSize: '0.95rem', color: 'var(--text)', lineHeight: 1.8 }}>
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
      {selected && <WordPopover word={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function ReadingTimer({ elapsedSeconds, running, onPause, onResume, onReset }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '6px 10px',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border)',
        background: 'var(--surface)',
      }}
    >
      <span
        title="Elapsed reading time"
        style={{
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: '0.85rem',
          fontWeight: 700,
          color: running ? 'var(--text)' : 'var(--text-muted)',
          minWidth: 52,
          textAlign: 'center',
        }}
      >
        {formatDuration(elapsedSeconds)}
      </span>
      <button
        onClick={running ? onPause : onResume}
        title={running ? 'Pause timer' : 'Resume timer'}
        style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.75rem', padding: '2px 6px' }}
      >
        {running ? 'Pause' : 'Resume'}
      </button>
      <button
        onClick={onReset}
        title="Reset timer to 00:00"
        style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.75rem', padding: '2px 6px' }}
      >
        Reset
      </button>
    </div>
  );
}

function KeyVocabularyPanel({ items }) {
  if (!items || items.length === 0) return null;
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18, marginBottom: 16 }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--primary-light)', fontWeight: 700, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Key Vocabulary
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.map((v, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text)' }}>{v.word}</span>
              {v.georgian && <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{v.georgian}</span>}
            </div>
            {v.note && <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{v.note}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function HistoryPanel({ attempts }) {
  if (!attempts || attempts.length === 0) return null;
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 16, marginBottom: 16 }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Your Previous Attempts
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {attempts.map((a, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            <span>{new Date(a.completedAt).toLocaleDateString()}</span>
            <span>
              {a.scorePercent}% · {formatDuration(a.durationSeconds)}
              {a.wordsPerMinute ? ` · ${a.wordsPerMinute} WPM` : ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function NotesPanel({ value, onChange, onManualSave, onClear, status, updatedAt }) {
  const statusLabel = status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : status === 'error' ? 'Could not save' : '';
  const statusColor = status === 'error' ? 'var(--danger)' : status === 'saving' ? 'var(--warning)' : 'var(--success)';

  return (
    <div style={{ position: 'sticky', top: 20, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <p style={{ fontSize: '0.75rem', color: 'var(--text)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Notes</p>
        {statusLabel && <span style={{ fontSize: '0.72rem', color: statusColor }}>{statusLabel}</span>}
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Write anything you notice while reading — new words, confusing sentences, your own summary…"
        rows={10}
        style={{
          width: '100%',
          padding: 10,
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border)',
          background: 'var(--bg)',
          color: 'var(--text)',
          fontSize: '0.85rem',
          lineHeight: 1.5,
          resize: 'vertical',
          boxSizing: 'border-box',
          marginBottom: 8,
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          {updatedAt ? `Last saved ${new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Not saved yet'}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={onClear}
            disabled={!value}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: value ? 'pointer' : 'default', fontSize: '0.75rem' }}
          >
            Clear
          </button>
          <button
            onClick={onManualSave}
            style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', color: 'var(--text)', cursor: 'pointer', fontSize: '0.75rem', padding: '4px 10px' }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ReadingTextView({ slug, onComplete }) {
  const [text, setText] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // ── Timer ──
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);
  const accumulatedRef = useRef(0);
  const segmentStartRef = useRef(null);

  // ── Notes ──
  const [noteText, setNoteText] = useState('');
  const [noteStatus, setNoteStatus] = useState('idle');
  const [noteUpdatedAt, setNoteUpdatedAt] = useState(null);
  const noteReadyRef = useRef(false);
  const noteDebounceRef = useRef(null);

  const getLiveElapsedSeconds = useCallback(() => {
    if (!timerRunning || segmentStartRef.current === null) return accumulatedRef.current;
    return accumulatedRef.current + Math.floor((Date.now() - segmentStartRef.current) / 1000);
  }, [timerRunning]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setResult(null);
    setAnswers({});
    noteReadyRef.current = false;
    setNoteText('');
    setNoteStatus('idle');
    setNoteUpdatedAt(null);
    accumulatedRef.current = 0;
    segmentStartRef.current = Date.now();
    setElapsedSeconds(0);
    setTimerRunning(true);
    try {
      const data = await getReadingTextDetail(slug);
      setText(data);
      try {
        const note = await getReadingNote(data.id);
        setNoteText(note.noteText || '');
        setNoteUpdatedAt(note.updatedAt || null);
      } finally {
        noteReadyRef.current = true;
      }
    } catch {
      setError('This could not be loaded. The server may still be waking up.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  // Timer tick — recomputed from wall-clock timestamps, not a naive counter, so it stays accurate even if the tab is backgrounded/throttled.
  useEffect(() => {
    if (!timerRunning || result) return;
    segmentStartRef.current = Date.now();
    const interval = setInterval(() => {
      setElapsedSeconds(accumulatedRef.current + Math.floor((Date.now() - segmentStartRef.current) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning, result]);

  useEffect(() => () => { if (noteDebounceRef.current) clearTimeout(noteDebounceRef.current); }, []);

  const handlePauseTimer = () => {
    if (!timerRunning) return;
    accumulatedRef.current = getLiveElapsedSeconds();
    setElapsedSeconds(accumulatedRef.current);
    setTimerRunning(false);
  };
  const handleResumeTimer = () => setTimerRunning(true);
  const handleResetTimer = () => {
    accumulatedRef.current = 0;
    segmentStartRef.current = Date.now();
    setElapsedSeconds(0);
  };

  const persistNote = useCallback(async (value) => {
    if (!text) return;
    setNoteStatus('saving');
    try {
      const res = await saveReadingNote(text.id, value);
      setNoteUpdatedAt(res.updatedAt);
      setNoteStatus('saved');
    } catch {
      setNoteStatus('error');
    }
  }, [text]);

  const handleNoteChange = (value) => {
    setNoteText(value);
    if (!noteReadyRef.current) return;
    if (noteDebounceRef.current) clearTimeout(noteDebounceRef.current);
    noteDebounceRef.current = setTimeout(() => persistNote(value), NOTE_SAVE_DEBOUNCE_MS);
  };

  const handleManualSaveNote = () => {
    if (noteDebounceRef.current) clearTimeout(noteDebounceRef.current);
    persistNote(noteText);
  };

  const handleClearNote = () => {
    setNoteText('');
    if (noteDebounceRef.current) clearTimeout(noteDebounceRef.current);
    persistNote('');
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      const payload = text.questions.map((q) => ({ questionIndex: q.index, answer: answers[q.index] || '' }));
      const finalDuration = getLiveElapsedSeconds();
      const res = await submitReadingAttempt(text.id, payload, finalDuration);
      accumulatedRef.current = finalDuration;
      setElapsedSeconds(finalDuration);
      setTimerRunning(false);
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
  const minutesReadable = (seconds) => Math.max(1, Math.round(seconds / 60));

  return (
    <div style={{ maxWidth: 1040, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 4 }}>
        <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {text.level} · {text.topic.replace(/-/g, ' ')} · est. {text.estimatedMinutes} min
        </p>
        {!result && (
          <ReadingTimer
            elapsedSeconds={elapsedSeconds}
            running={timerRunning}
            onPause={handlePauseTimer}
            onResume={handleResumeTimer}
            onReset={handleResetTimer}
          />
        )}
      </div>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text)', margin: '4px 0 16px' }}>{text.title}</h2>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(360px, 100%), 1fr))', gap: 20, alignItems: 'start' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 20, marginBottom: 16 }}>
            <ClickableBody body={text.body} />
          </div>

          <KeyVocabularyPanel items={text.keyVocabulary} />
          {!result && <HistoryPanel attempts={text.recentAttempts} />}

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
                <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Time: {formatDuration(result.durationSeconds)}
                    {' '}({minutesReadable(result.durationSeconds)} min vs. est. {result.estimatedMinutes} min)
                  </span>
                  {result.wordsPerMinute && (
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{result.wordsPerMinute} WPM</span>
                  )}
                </div>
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
        </div>

        <NotesPanel
          value={noteText}
          onChange={handleNoteChange}
          onManualSave={handleManualSaveNote}
          onClear={handleClearNote}
          status={noteStatus}
          updatedAt={noteUpdatedAt}
        />
      </div>
      {error && <div role="alert" style={{ marginTop: 12 }}><ErrorBox message={error} /></div>}
    </div>
  );
}
