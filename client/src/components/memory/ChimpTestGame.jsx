import { useState, useEffect, useRef, useCallback } from 'react';

const GRID_COLS = 5;
const GRID_ROWS = 4;
const SHOW_MS   = 1500;
const PHASES    = { INTRO: 'intro', SHOWING: 'showing', INPUT: 'input', RESULT: 'result', DONE: 'done' };

function getRandomCells(n, total) {
  const all = Array.from({ length: total }, (_, i) => i);
  const shuffled = all.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

export default function ChimpTestGame({ onDone }) {
  const [phase,     setPhase]     = useState(PHASES.INTRO);
  const [tileCount, setTileCount] = useState(4);
  const [tiles,     setTiles]     = useState([]); // [{cell, num}]
  const [hidden,    setHidden]    = useState(false);
  const [nextNum,   setNextNum]   = useState(1);
  const [maxLevel,  setMaxLevel]  = useState(0);
  const [flashCell, setFlashCell] = useState(null);
  const timerRef = useRef(null);

  const startRound = useCallback((count) => {
    const cells = getRandomCells(count, GRID_COLS * GRID_ROWS);
    const shuffledNums = cells.map((cell, i) => ({ cell, num: i + 1 }));
    setTiles(shuffledNums);
    setHidden(false);
    setNextNum(1);
    setPhase(PHASES.SHOWING);
    timerRef.current = setTimeout(() => setHidden(true), SHOW_MS);
  }, []);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  useEffect(() => {
    if (phase === PHASES.SHOWING && hidden) setPhase(PHASES.INPUT);
  }, [hidden, phase]);

  const handleCellClick = (cell) => {
    if (phase !== PHASES.INPUT) return;
    const tile = tiles.find((t) => t.cell === cell);
    if (!tile) return; // clicked empty cell — wrong
    if (tile.num !== nextNum) {
      setFlashCell({ cell, correct: false });
      setTimeout(() => { setFlashCell(null); setPhase(PHASES.DONE); }, 600);
      return;
    }
    setFlashCell({ cell, correct: true });
    setTimeout(() => setFlashCell(null), 200);
    const newNext = nextNum + 1;
    setNextNum(newNext);
    if (newNext > tileCount) {
      setMaxLevel((m) => Math.max(m, tileCount));
      setPhase(PHASES.RESULT);
    }
  };

  const getCellDisplay = (idx) => {
    const tile = tiles.find((t) => t.cell === idx);
    if (!tile) return null;
    if (!hidden) return tile.num;
    // After hiding: show blank white square only for tiles not yet clicked
    if (nextNum > tile.num) return null; // already clicked — hide
    return ''; // blank white square
  };

  const cellBg = (idx) => {
    if (flashCell?.cell === idx) return flashCell.correct ? '#10b981' : '#ef4444';
    const tile = tiles.find((t) => t.cell === idx);
    if (!tile) return 'transparent';
    if (!hidden) return '#e0e7ff';
    if (nextNum > tile.num) return 'transparent'; // already clicked
    return '#e0e7ff'; // blank white square
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, padding: '32px 16px' }}>
      <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.3rem', margin: 0 }}>Chimp Test</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>
        {phase === PHASES.SHOWING ? 'Memorize the numbers…' : phase === PHASES.INPUT ? `Click tiles in order: ${nextNum} → ${tileCount}` : 'Can you beat a chimp?'}
      </p>

      {phase === PHASES.INTRO && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--text-muted)', marginBottom: 8 }}>Numbers appear briefly, then hide. Click them 1 → N in order.</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 24 }}>Each correct round adds more tiles.</p>
          <button onClick={() => startRound(tileCount)} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>Start</button>
        </div>
      )}

      {[PHASES.SHOWING, PHASES.INPUT].includes(phase) && (
        <>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Tiles: {tileCount} | Max: {maxLevel}</p>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${GRID_COLS}, 56px)`, gridTemplateRows: `repeat(${GRID_ROWS}, 56px)`, gap: 6 }}>
            {Array.from({ length: GRID_COLS * GRID_ROWS }).map((_, idx) => {
              const display = getCellDisplay(idx);
              const bg = cellBg(idx);
              if (bg === 'transparent') return <div key={idx} style={{ width: 56, height: 56 }} />;
              return (
                <div key={idx} onClick={() => handleCellClick(idx)}
                  style={{
                    width: 56, height: 56, borderRadius: 8, background: bg,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 800, fontSize: '1.1rem', color: '#1a1a2e',
                    cursor: phase === PHASES.INPUT ? 'pointer' : 'default',
                    transition: 'background 0.15s',
                  }}>
                  {display}
                </div>
              );
            })}
          </div>
          <button onClick={() => onDone({ score: maxLevel })} style={{ background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 14px', fontSize: '0.78rem', cursor: 'pointer' }}>End & Save</button>
        </>
      )}

      {phase === PHASES.RESULT && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '1.5rem', color: '#10b981', fontWeight: 700, marginBottom: 8 }}>✓ Level {tileCount} cleared!</p>
          <button onClick={() => { setTileCount((n) => n + 1); startRound(tileCount + 1); }}
            style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 28px', fontWeight: 700, cursor: 'pointer' }}>
            Next Level ({tileCount + 1} tiles) →
          </button>
        </div>
      )}

      {phase === PHASES.DONE && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '2.5rem', marginBottom: 8 }}>🐒</p>
          <p style={{ fontWeight: 700, color: '#ef4444', marginBottom: 4 }}>Wrong order!</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>Max tiles: {maxLevel}</p>
          <button onClick={() => onDone({ score: maxLevel })}
            style={{ background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, cursor: 'pointer' }}>
            Save Score ({maxLevel})
          </button>
        </div>
      )}
    </div>
  );
}
