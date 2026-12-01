import { useState, useEffect, useRef, useCallback } from 'react';

const SEQUENCE_LENGTHS = [4, 5, 6, 7, 8];
const DISPLAY_DELAY_MS = 800;
const PHASES = { INTRO: 'intro', SHOWING: 'showing', INPUT: 'input', RESULT: 'result' };

function generateSequence(length) {
  return Array.from({ length }, () => Math.floor(Math.random() * 9) + 1);
}

export default function NumberMemoryGame({ onDone }) {
  const [phase,    setPhase]    = useState(PHASES.INTRO);
  const [level,    setLevel]    = useState(0);
  const [sequence, setSequence] = useState([]);
  const [showIdx,  setShowIdx]  = useState(-1);
  const [input,    setInput]    = useState('');
  const [score,    setScore]    = useState(0);
  const [streak,   setStreak]   = useState(0);
  const [history,  setHistory]  = useState([]);
  const intervalRef = useRef(null);

  const startRound = useCallback(() => {
    const seq = generateSequence(SEQUENCE_LENGTHS[level]);
    setSequence(seq);
    setInput('');
    setShowIdx(-1);
    setPhase(PHASES.SHOWING);
  }, [level]);

  useEffect(() => {
    if (phase !== PHASES.SHOWING) return;
    let i = 0;
    intervalRef.current = setInterval(() => {
      setShowIdx(i);
      i++;
      if (i >= sequence.length) {
        clearInterval(intervalRef.current);
        setTimeout(() => { setShowIdx(-1); setPhase(PHASES.INPUT); }, DISPLAY_DELAY_MS);
      }
    }, DISPLAY_DELAY_MS);
    return () => clearInterval(intervalRef.current);
  }, [phase, sequence]);

  const handleSubmit = () => {
    const userNums = input.trim().split(/\s+/).map(Number);
    const correct  = sequence.every((n, i) => n === userNums[i]) && userNums.length === sequence.length;
    const newScore = correct ? score + SEQUENCE_LENGTHS[level] : score;
    const newStreak = correct ? streak + 1 : 0;
    const newLevel  = correct ? Math.min(level + 1, SEQUENCE_LENGTHS.length - 1) : Math.max(level - 1, 0);
    setScore(newScore);
    setStreak(newStreak);
    setHistory((h) => [{ sequence, correct, level }, ...h].slice(0, 6));
    setPhase(PHASES.RESULT);
    setTimeout(() => {
      if (!correct && level === 0 && streak === 0) {
        onDone({ score: newScore });
      } else {
        setLevel(newLevel);
        setPhase(PHASES.INTRO);
      }
    }, 1800);
  };

  const len = SEQUENCE_LENGTHS[level];
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, padding: '32px 16px' }}>
      <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.3rem', margin: 0 }}>Digit Span</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>Memorize the sequence and type it back.</p>

      <div style={{ display: 'flex', gap: 16 }}>
        {[{ l: 'Score', v: score, c: 'var(--primary)' }, { l: 'Streak', v: streak, c: '#10b981' }, { l: 'Length', v: `${len}`, c: '#f59e0b' }].map(({ l, v, c }) => (
          <div key={l} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 18px', textAlign: 'center' }}>
            <p style={{ fontSize: '1.4rem', fontWeight: 800, color: c, margin: 0 }}>{v}</p>
            <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginTop: 4 }}>{l}</p>
          </div>
        ))}
      </div>

      <div style={{
        background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14,
        padding: '36px 28px', minWidth: 360, minHeight: 160,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20,
      }}>
        {phase === PHASES.INTRO && (
          <>
            <p style={{ color: 'var(--text-muted)' }}>Ready for a {len}-digit sequence?</p>
            <button onClick={startRound} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>Start</button>
          </>
        )}
        {phase === PHASES.SHOWING && (
          <>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Memorize</p>
            <div style={{ display: 'flex', gap: 8 }}>
              {sequence.map((n, i) => (
                <div key={i} style={{
                  width: 48, height: 60, borderRadius: 10,
                  background: i === showIdx ? 'var(--primary)' : '#1a1a28',
                  border: `2px solid ${i === showIdx ? 'var(--primary)' : 'var(--border)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: i === showIdx ? '1.6rem' : '0.8rem',
                  fontWeight: 800, color: i === showIdx ? '#fff' : 'var(--text-muted)',
                  transition: 'all 0.2s',
                }}>{i <= showIdx ? n : '?'}</div>
              ))}
            </div>
          </>
        )}
        {phase === PHASES.INPUT && (
          <>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Type the {len} numbers (space-separated)</p>
            <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && input.trim() && handleSubmit()}
              placeholder={Array(len).fill('_').join(' ')}
              style={{ background: '#0a0a12', border: '2px solid var(--primary)', borderRadius: 10, padding: '12px 18px', color: 'var(--text)', fontSize: '1.2rem', textAlign: 'center', width: 280, letterSpacing: '0.15em' }} />
            <button onClick={handleSubmit} disabled={!input.trim()}
              style={{ background: input.trim() ? 'var(--primary)' : 'var(--surface)', color: input.trim() ? '#fff' : 'var(--text-muted)', border: 'none', borderRadius: 10, padding: '10px 28px', fontWeight: 700, cursor: !input.trim() ? 'not-allowed' : 'pointer' }}>
              Submit
            </button>
          </>
        )}
        {phase === PHASES.RESULT && (
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontSize: '2.5rem', marginBottom: 8 }}>{history[0]?.correct ? '✅' : '❌'}</p>
            <p style={{ fontWeight: 700, color: history[0]?.correct ? '#10b981' : '#ef4444' }}>{history[0]?.correct ? 'Correct!' : 'Wrong'}</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>Answer: {sequence.join(' ')}</p>
          </div>
        )}
      </div>

      <button onClick={() => onDone({ score })} style={{ background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 16px', fontSize: '0.8rem', cursor: 'pointer' }}>
        Finish & Save Score
      </button>
    </div>
  );
}
