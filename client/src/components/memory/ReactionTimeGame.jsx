import { useState, useEffect, useRef, useCallback } from 'react';

const TOTAL_ROUNDS = 5;
const PHASES = { INTRO: 'intro', WAITING: 'waiting', READY: 'ready', RESULT: 'result', DONE: 'done' };

export default function ReactionTimeGame({ onDone }) {
  const [phase,    setPhase]    = useState(PHASES.INTRO);
  const [round,    setRound]    = useState(1);
  const [times,    setTimes]    = useState([]);
  const [startMs,  setStartMs]  = useState(null);
  const [lastMs,   setLastMs]   = useState(null);
  const [tooSoon,  setTooSoon]  = useState(false);
  const timerRef = useRef(null);

  const startWaiting = useCallback(() => {
    setTooSoon(false);
    setPhase(PHASES.WAITING);
    const delay = 1000 + Math.random() * 2000;
    timerRef.current = setTimeout(() => {
      setStartMs(Date.now());
      setPhase(PHASES.READY);
    }, delay);
  }, []);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleClick = () => {
    if (phase === PHASES.WAITING) {
      clearTimeout(timerRef.current);
      setTooSoon(true);
      setPhase(PHASES.RESULT);
      return;
    }
    if (phase === PHASES.READY) {
      const elapsed = Date.now() - startMs;
      setLastMs(elapsed);
      setTimes((t) => [...t, elapsed]);
      setPhase(PHASES.RESULT);
    }
  };

  const handleNext = () => {
    if (round >= TOTAL_ROUNDS) {
      setPhase(PHASES.DONE);
    } else {
      setRound((r) => r + 1);
      startWaiting();
    }
  };

  const avg = times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;

  const bgColor = {
    [PHASES.INTRO]:   '#111115',
    [PHASES.WAITING]: '#1a0a0a',
    [PHASES.READY]:   '#0a2a0a',
    [PHASES.RESULT]:  '#111115',
    [PHASES.DONE]:    '#111115',
  }[phase] || '#111115';

  return (
    <div onClick={[PHASES.WAITING, PHASES.READY].includes(phase) ? handleClick : undefined}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400, gap: 24, padding: '32px 16px', background: bgColor, borderRadius: 14, border: '1px solid var(--border)', cursor: [PHASES.WAITING, PHASES.READY].includes(phase) ? 'pointer' : 'default', transition: 'background 0.15s', userSelect: 'none' }}>

      {phase === PHASES.INTRO && (
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.3rem', marginBottom: 12 }}>Reaction Time</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 8 }}>Wait for the screen to turn green, then click as fast as you can.</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: 24 }}>{TOTAL_ROUNDS} rounds — your average will be saved.</p>
          <button onClick={startWaiting} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>Start</button>
        </div>
      )}

      {phase === PHASES.WAITING && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '1.5rem', color: '#ef4444', fontWeight: 700, marginBottom: 8 }}>Wait…</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Don't click yet. Wait for green.</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: 16 }}>Round {round} / {TOTAL_ROUNDS}</p>
        </div>
      )}

      {phase === PHASES.READY && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '2rem', color: '#10b981', fontWeight: 800 }}>CLICK!</p>
        </div>
      )}

      {phase === PHASES.RESULT && (
        <div style={{ textAlign: 'center' }}>
          {tooSoon ? (
            <>
              <p style={{ fontSize: '1.5rem', color: '#ef4444', fontWeight: 700, marginBottom: 8 }}>Too soon!</p>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>You clicked before the screen turned green.</p>
            </>
          ) : (
            <>
              <p style={{ fontSize: '2.5rem', color: '#10b981', fontWeight: 800, marginBottom: 4 }}>{lastMs}ms</p>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 8 }}>Round {round} / {TOTAL_ROUNDS}</p>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: 20 }}>
                Results so far: {times.map((t, i) => <span key={i} style={{ color: 'var(--text)', marginRight: 6 }}>{t}ms</span>)}
              </p>
            </>
          )}
          <button onClick={handleNext} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 28px', fontWeight: 700, cursor: 'pointer' }}>
            {round >= TOTAL_ROUNDS ? 'See Results' : 'Next Round →'}
          </button>
        </div>
      )}

      {phase === PHASES.DONE && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Average Reaction Time</p>
          <p style={{ fontSize: '3rem', color: '#10b981', fontWeight: 800, marginBottom: 4 }}>{avg}ms</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: 24 }}>
            {avg < 200 ? 'Exceptional!' : avg < 250 ? 'Great!' : avg < 300 ? 'Good' : 'Keep practicing'}
          </p>
          <button onClick={() => onDone({ score: avg, durationSeconds: TOTAL_ROUNDS * 2 })}
            style={{ background: '#10b981', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>
            Save Score
          </button>
        </div>
      )}
    </div>
  );
}
