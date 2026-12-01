import { useState, useEffect, useRef } from 'react';
import { getMemoryExercise } from '../../services/cognitiveService';

const DURATION = 60;
const PHASES   = { INTRO: 'intro', LOADING: 'loading', PLAYING: 'playing', DONE: 'done' };

export default function TypingSpeedGame({ onDone }) {
  const [phase,     setPhase]     = useState(PHASES.INTRO);
  const [sentence,  setSentence]  = useState('');
  const [typed,     setTyped]     = useState('');
  const [timeLeft,  setTimeLeft]  = useState(DURATION);
  const [started,   setStarted]   = useState(false);
  const [wpm,       setWpm]       = useState(0);
  const [accuracy,  setAccuracy]  = useState(100);
  const timerRef  = useRef(null);
  const inputRef  = useRef(null);
  const startTime = useRef(null);

  const loadSentence = async () => {
    setPhase(PHASES.LOADING);
    try {
      const cfg = await getMemoryExercise('typing_speed');
      setSentence(cfg.sentence);
    } catch {
      setSentence('The quick brown fox jumps over the lazy dog near the riverbank on a warm summer afternoon.');
    }
    setTyped('');
    setTimeLeft(DURATION);
    setStarted(false);
    setWpm(0);
    setAccuracy(100);
    setPhase(PHASES.PLAYING);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const finish = (typedText) => {
    clearInterval(timerRef.current);
    const elapsed = (Date.now() - startTime.current) / 1000 / 60; // minutes
    const wordsTyped = typedText.trim().split(/\s+/).length;
    const calcWpm = elapsed > 0 ? Math.round(wordsTyped / elapsed) : 0;
    let correct = 0;
    const compareLen = Math.min(typedText.length, sentence.length);
    for (let i = 0; i < compareLen; i++) if (typedText[i] === sentence[i]) correct++;
    const calcAccuracy = typedText.length > 0 ? Math.round((correct / typedText.length) * 100) : 0;
    setWpm(calcWpm);
    setAccuracy(calcAccuracy);
    setPhase(PHASES.DONE);
  };

  useEffect(() => {
    if (!started || phase !== PHASES.PLAYING) return;
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) { clearInterval(timerRef.current); finish(typed); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, phase]);

  const handleInput = (e) => {
    if (phase !== PHASES.PLAYING) return;
    const val = e.target.value;
    if (!started) { startTime.current = Date.now(); setStarted(true); }
    setTyped(val);
    if (val.length >= sentence.length) finish(val);
  };

  // Render character-by-character coloring
  const renderSentence = () => {
    return sentence.split('').map((ch, i) => {
      let color = 'var(--text-muted)';
      if (i < typed.length) color = typed[i] === ch ? '#10b981' : '#ef4444';
      return (
        <span key={i} style={{ color, borderBottom: i === typed.length ? '2px solid var(--primary)' : 'none' }}>{ch}</span>
      );
    });
  };

  const timerColor = timeLeft <= 10 ? '#ef4444' : timeLeft <= 30 ? '#f59e0b' : '#10b981';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, padding: '32px 16px', maxWidth: 680, width: '100%' }}>
      <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.3rem', margin: 0 }}>Typing Speed</h2>

      {phase === PHASES.INTRO && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--text-muted)', marginBottom: 8 }}>Type the sentence as fast and accurately as possible.</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 24 }}>60 seconds. Score = WPM.</p>
          <button onClick={loadSentence} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>Start</button>
        </div>
      )}

      {phase === PHASES.LOADING && <p style={{ color: 'var(--text-muted)' }}>Loading…</p>}

      {phase === PHASES.PLAYING && (
        <>
          <div style={{ display: 'flex', gap: 24 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Time: <strong style={{ color: timerColor }}>{timeLeft}s</strong></span>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Progress: <strong style={{ color: 'var(--primary)' }}>{Math.round((typed.length / sentence.length) * 100)}%</strong></span>
          </div>

          <div style={{ background: '#0a0a14', border: '1px solid var(--border)', borderRadius: 12, padding: '20px 24px', width: '100%', fontSize: '1.1rem', lineHeight: 1.8, fontFamily: 'monospace', letterSpacing: '0.02em' }}>
            {renderSentence()}
          </div>

          <textarea
            ref={inputRef}
            value={typed}
            onChange={handleInput}
            placeholder="Start typing here…"
            rows={3}
            style={{ width: '100%', background: '#0a0a12', border: '2px solid var(--primary)', borderRadius: 10, padding: '12px 14px', color: 'var(--text)', fontSize: '1rem', resize: 'none', boxSizing: 'border-box', fontFamily: 'monospace' }}
          />
          <button onClick={() => finish(typed)} style={{ background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 14px', fontSize: '0.78rem', cursor: 'pointer' }}>
            Finish Early
          </button>
        </>
      )}

      {phase === PHASES.DONE && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Results</p>
          <div style={{ display: 'flex', gap: 24, justifyContent: 'center', marginBottom: 20 }}>
            <div>
              <p style={{ fontSize: '3rem', color: 'var(--primary)', fontWeight: 800, margin: 0 }}>{wpm}</p>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>WPM</p>
            </div>
            <div>
              <p style={{ fontSize: '3rem', color: '#10b981', fontWeight: 800, margin: 0 }}>{accuracy}%</p>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Accuracy</p>
            </div>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: 24 }}>
            {wpm >= 80 ? 'Exceptional typist!' : wpm >= 60 ? 'Above average!' : wpm >= 40 ? 'Good pace.' : 'Keep practicing.'}
          </p>
          <button onClick={() => onDone({ score: wpm, accuracy, durationSeconds: DURATION - timeLeft })}
            style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>
            Save Score ({wpm} WPM)
          </button>
        </div>
      )}
    </div>
  );
}
