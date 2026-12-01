import { useState, useEffect, useRef, useCallback } from 'react';

const GRID = 3;
const HIGHLIGHT_MS = 500;
const PHASES = { INTRO: 'intro', SHOWING: 'showing', INPUT: 'input', RESULT: 'result', DONE: 'done' };

function makeSequence(len) {
  return Array.from({ length: len }, () => Math.floor(Math.random() * GRID * GRID));
}

export default function SequenceMemoryGame({ onDone }) {
  const [phase,    setPhase]    = useState(PHASES.INTRO);
  const [level,    setLevel]    = useState(3); // start with 3-cell sequence
  const [sequence, setSequence] = useState([]);
  const [lit,      setLit]      = useState(-1);
  const [userSeq,  setUserSeq]  = useState([]);
  const [flash,    setFlash]    = useState(null); // {cell, correct}
  const [maxLevel, setMaxLevel] = useState(0);
  const timerRef = useRef(null);

  const startRound = useCallback((lvl) => {
    const seq = makeSequence(lvl);
    setSequence(seq);
    setUserSeq([]);
    setLit(-1);
    setPhase(PHASES.SHOWING);
  }, []);

  useEffect(() => {
    if (phase !== PHASES.SHOWING) return;
    let i = 0;
    const next = () => {
      if (i >= sequence.length) { setLit(-1); setPhase(PHASES.INPUT); return; }
      setLit(sequence[i]);
      i++;
      timerRef.current = setTimeout(() => { setLit(-1); timerRef.current = setTimeout(next, 150); }, HIGHLIGHT_MS);
    };
    timerRef.current = setTimeout(next, 400);
    return () => clearTimeout(timerRef.current);
  }, [phase, sequence]);

  const handleCellClick = (idx) => {
    if (phase !== PHASES.INPUT) return;
    const pos = userSeq.length;
    const correct = sequence[pos] === idx;
    setFlash({ cell: idx, correct });
    setTimeout(() => setFlash(null), 300);

    if (!correct) {
      setMaxLevel((m) => Math.max(m, level - 1));
      setPhase(PHASES.DONE);
      return;
    }
    const newUserSeq = [...userSeq, idx];
    setUserSeq(newUserSeq);
    if (newUserSeq.length === sequence.length) {
      setMaxLevel((m) => Math.max(m, level));
      setPhase(PHASES.RESULT);
    }
  };

  const cellColor = (idx) => {
    if (lit === idx) return '#6366f1';
    if (flash?.cell === idx) return flash.correct ? '#10b981' : '#ef4444';
    return '#1a1a2e';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, padding: '32px 16px' }}>
      <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.3rem', margin: 0 }}>Sequence Memory</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>Watch the pattern, then repeat it in order.</p>

      {phase === PHASES.INTRO && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>Squares will light up one at a time. Click them in the same order.</p>
          <button onClick={() => startRound(level)} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>Start</button>
        </div>
      )}

      {[PHASES.SHOWING, PHASES.INPUT, PHASES.RESULT].includes(phase) && (
        <>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            {phase === PHASES.SHOWING ? 'Watch…' : phase === PHASES.INPUT ? `Repeat sequence (${userSeq.length}/${sequence.length})` : '✓ Correct!'}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${GRID}, 80px)`, gap: 8 }}>
            {Array.from({ length: GRID * GRID }).map((_, idx) => (
              <div key={idx} onClick={() => handleCellClick(idx)}
                style={{
                  width: 80, height: 80, borderRadius: 10, background: cellColor(idx),
                  border: `2px solid ${lit === idx ? '#6366f1' : 'var(--border)'}`,
                  cursor: phase === PHASES.INPUT ? 'pointer' : 'default',
                  transition: 'background 0.15s',
                }} />
            ))}
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Level {level}</p>
          {phase === PHASES.RESULT && (
            <button onClick={() => startRound(level + 1)} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 28px', fontWeight: 700, cursor: 'pointer' }}>
              Next Level →
            </button>
          )}
        </>
      )}

      {phase === PHASES.DONE && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '2.5rem', marginBottom: 8 }}>❌</p>
          <p style={{ fontWeight: 700, color: '#ef4444', marginBottom: 4 }}>Wrong order!</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>Max level reached: {maxLevel}</p>
          <button onClick={() => onDone({ score: maxLevel })}
            style={{ background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, cursor: 'pointer' }}>
            Save Score ({maxLevel})
          </button>
        </div>
      )}

      {[PHASES.SHOWING, PHASES.INPUT, PHASES.RESULT].includes(phase) && (
        <button onClick={() => onDone({ score: maxLevel })} style={{ background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 14px', fontSize: '0.78rem', cursor: 'pointer' }}>
          End & Save
        </button>
      )}
    </div>
  );
}
