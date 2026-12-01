import { useState, useEffect } from 'react';
import { getMemoryExercise } from '../../services/cognitiveService';

const PHASES = { INTRO: 'intro', LOADING: 'loading', PLAYING: 'playing', DONE: 'done' };

export default function VerbalMemoryGame({ onDone }) {
  const [phase,    setPhase]    = useState(PHASES.INTRO);
  const [words,    setWords]    = useState([]);
  const [seen,     setSeen]     = useState(new Set());
  const [idx,      setIdx]      = useState(0);
  const [streak,   setStreak]   = useState(0);
  const [lives,    setLives]    = useState(3);
  const [feedback, setFeedback] = useState(null); // 'correct' | 'wrong'

  const loadWords = async () => {
    setPhase(PHASES.LOADING);
    try {
      const cfg = await getMemoryExercise('verbal_memory');
      setWords(cfg.words);
      setSeen(new Set());
      setIdx(0);
      setStreak(0);
      setLives(3);
      setPhase(PHASES.PLAYING);
    } catch {
      // fallback words
      setWords(['apple','river','lamp','cloud','mirror','forest','candle','bridge','garden','stone','window','flame','tower','shadow','ocean','feather','silver','copper','anchor','bottle']);
      setPhase(PHASES.PLAYING);
    }
  };

  const handleAnswer = (answer) => {
    if (phase !== PHASES.PLAYING || !words.length) return;
    const currentWord = words[idx % words.length];
    const alreadySeen = seen.has(currentWord);
    const correct = answer === 'seen' ? alreadySeen : !alreadySeen;

    setFeedback(correct ? 'correct' : 'wrong');
    setTimeout(() => setFeedback(null), 400);

    if (correct) {
      setStreak((s) => s + 1);
      setSeen((prev) => new Set([...prev, currentWord]));
    } else {
      const newLives = lives - 1;
      setLives(newLives);
      if (newLives <= 0) { setPhase(PHASES.DONE); return; }
    }
    setIdx((i) => i + 1);
  };

  const currentWord = words.length > 0 ? words[idx % words.length] : '…';
  const isRepeat    = seen.has(currentWord);

  const feedbackBg = feedback === 'correct' ? '#0a2a0a' : feedback === 'wrong' ? '#2a0a0a' : 'var(--surface)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, padding: '32px 16px' }}>
      <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.3rem', margin: 0 }}>Verbal Memory</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>Mark each word as SEEN or NEW.</p>

      {phase === PHASES.INTRO && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--text-muted)', marginBottom: 8 }}>Words will appear one at a time.</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 24 }}>Mark SEEN if you've already seen it this round, NEW if it's first time.</p>
          <button onClick={loadWords} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>Start</button>
        </div>
      )}

      {phase === PHASES.LOADING && <p style={{ color: 'var(--text-muted)' }}>Loading…</p>}

      {phase === PHASES.PLAYING && (
        <>
          <div style={{ display: 'flex', gap: 20 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Streak: <strong style={{ color: '#10b981' }}>{streak}</strong></span>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Lives: <strong style={{ color: '#ef4444' }}>{'❤️'.repeat(lives)}</strong></span>
          </div>

          <div style={{
            background: feedbackBg, border: '1px solid var(--border)', borderRadius: 14,
            padding: '48px 60px', minWidth: 300, textAlign: 'center', transition: 'background 0.2s',
          }}>
            <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text)', margin: 0 }}>{currentWord}</p>
          </div>

          <div style={{ display: 'flex', gap: 16 }}>
            <button onClick={() => handleAnswer('seen')}
              style={{ background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, padding: '14px 36px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>
              SEEN
            </button>
            <button onClick={() => handleAnswer('new')}
              style={{ background: '#10b981', color: '#fff', border: 'none', borderRadius: 10, padding: '14px 36px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>
              NEW
            </button>
          </div>
          <button onClick={() => onDone({ score: streak })} style={{ background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 14px', fontSize: '0.78rem', cursor: 'pointer' }}>
            End & Save
          </button>
        </>
      )}

      {phase === PHASES.DONE && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '2.5rem', marginBottom: 8 }}>💥</p>
          <p style={{ fontWeight: 700, color: '#ef4444', marginBottom: 4 }}>Out of lives!</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>Correct streak: {streak}</p>
          <button onClick={() => onDone({ score: streak })}
            style={{ background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, cursor: 'pointer' }}>
            Save Score ({streak})
          </button>
        </div>
      )}
    </div>
  );
}
