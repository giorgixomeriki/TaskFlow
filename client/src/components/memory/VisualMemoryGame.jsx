import { useState, useEffect, useRef, useCallback } from 'react';

const SHOW_MS = 1500;
const PHASES  = { INTRO: 'intro', SHOWING: 'showing', INPUT: 'input', RESULT: 'result', DONE: 'done' };

function getGridSize(level) {
  if (level <= 3) return 3;
  if (level <= 6) return 4;
  return 5;
}

function getPatternCount(level) {
  return Math.min(level + 2, level <= 3 ? 5 : level <= 6 ? 9 : 14);
}

function randomPattern(total, count) {
  const all = Array.from({ length: total }, (_, i) => i);
  return all.sort(() => Math.random() - 0.5).slice(0, count).sort((a, b) => a - b);
}

export default function VisualMemoryGame({ onDone }) {
  const [phase,    setPhase]    = useState(PHASES.INTRO);
  const [level,    setLevel]    = useState(1);
  const [gridSize, setGridSize] = useState(3);
  const [pattern,  setPattern]  = useState([]);
  const [selected, setSelected] = useState([]);
  const [maxLevel, setMaxLevel] = useState(0);
  const [wrong,    setWrong]    = useState([]);
  const timerRef = useRef(null);

  const startRound = useCallback((lvl) => {
    const gs = getGridSize(lvl);
    const total = gs * gs;
    const count = getPatternCount(lvl);
    const pat = randomPattern(total, count);
    setGridSize(gs);
    setPattern(pat);
    setSelected([]);
    setWrong([]);
    setPhase(PHASES.SHOWING);
    timerRef.current = setTimeout(() => setPhase(PHASES.INPUT), SHOW_MS);
  }, []);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleCellClick = (idx) => {
    if (phase !== PHASES.INPUT) return;
    if (selected.includes(idx)) return;
    const newSelected = [...selected, idx];
    setSelected(newSelected);
    if (newSelected.length === pattern.length) {
      // Check
      const wrongCells = newSelected.filter((c) => !pattern.includes(c));
      if (wrongCells.length === 0) {
        setMaxLevel((m) => Math.max(m, level));
        setPhase(PHASES.RESULT);
      } else {
        setWrong(wrongCells);
        setTimeout(() => { setMaxLevel((m) => Math.max(m, level - 1)); setPhase(PHASES.DONE); }, 1000);
      }
    }
  };

  const cellBg = (idx) => {
    if (phase === PHASES.SHOWING && pattern.includes(idx)) return '#6366f1';
    if (phase === PHASES.INPUT || phase === PHASES.RESULT) {
      if (wrong.includes(idx)) return '#ef4444';
      if (selected.includes(idx) && pattern.includes(idx)) return '#10b981';
      if (selected.includes(idx)) return '#ef4444';
    }
    return '#1a1a2e';
  };

  const cellSize = gridSize === 3 ? 80 : gridSize === 4 ? 66 : 56;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, padding: '32px 16px' }}>
      <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.3rem', margin: 0 }}>Visual Memory</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>Remember which squares were highlighted.</p>

      {phase === PHASES.INTRO && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--text-muted)', marginBottom: 8 }}>Squares will flash briefly. Click them all from memory.</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 24 }}>The grid grows as you advance.</p>
          <button onClick={() => startRound(level)} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>Start</button>
        </div>
      )}

      {[PHASES.SHOWING, PHASES.INPUT, PHASES.RESULT].includes(phase) && (
        <>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            {phase === PHASES.SHOWING ? 'Memorize…' : phase === PHASES.INPUT ? `Select ${pattern.length - selected.length} more squares` : '✓ Perfect!'}
          </p>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Level {level} | Grid {gridSize}×{gridSize} | Pattern: {pattern.length} squares</p>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${gridSize}, ${cellSize}px)`, gap: 6 }}>
            {Array.from({ length: gridSize * gridSize }).map((_, idx) => (
              <div key={idx} onClick={() => handleCellClick(idx)}
                style={{
                  width: cellSize, height: cellSize, borderRadius: 8,
                  background: cellBg(idx),
                  border: `2px solid ${pattern.includes(idx) && phase === PHASES.SHOWING ? '#6366f1' : 'var(--border)'}`,
                  cursor: phase === PHASES.INPUT ? 'pointer' : 'default',
                  transition: 'background 0.15s',
                }} />
            ))}
          </div>
          {phase === PHASES.RESULT && (
            <button onClick={() => startRound(level + 1)} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 28px', fontWeight: 700, cursor: 'pointer' }}>
              Next Level →
            </button>
          )}
          <button onClick={() => onDone({ score: maxLevel })} style={{ background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 14px', fontSize: '0.78rem', cursor: 'pointer' }}>End & Save</button>
        </>
      )}

      {phase === PHASES.DONE && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '2.5rem', marginBottom: 8 }}>❌</p>
          <p style={{ fontWeight: 700, color: '#ef4444', marginBottom: 4 }}>Wrong pattern!</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>Max level: {maxLevel}</p>
          <button onClick={() => onDone({ score: maxLevel })}
            style={{ background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, cursor: 'pointer' }}>
            Save Score ({maxLevel})
          </button>
        </div>
      )}
    </div>
  );
}
