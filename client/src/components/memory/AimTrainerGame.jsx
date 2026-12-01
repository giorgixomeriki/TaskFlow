import { useState, useEffect, useRef, useCallback } from 'react';

const DURATION = 30;
const TARGET_SIZE = 70;
const PHASES = { INTRO: 'intro', PLAYING: 'playing', DONE: 'done' };

function randomPos(areaW, areaH, size) {
  return {
    x: Math.random() * (areaW - size),
    y: Math.random() * (areaH - size),
  };
}

export default function AimTrainerGame({ onDone }) {
  const [phase,   setPhase]   = useState(PHASES.INTRO);
  const [hits,    setHits]    = useState(0);
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [target,  setTarget]  = useState({ x: 200, y: 100 });
  const areaRef  = useRef(null);
  const timerRef = useRef(null);

  const spawnTarget = useCallback(() => {
    if (!areaRef.current) return;
    const { width, height } = areaRef.current.getBoundingClientRect();
    setTarget(randomPos(width, height, TARGET_SIZE));
  }, []);

  const startGame = () => {
    setHits(0);
    setTimeLeft(DURATION);
    setPhase(PHASES.PLAYING);
    spawnTarget();
  };

  useEffect(() => {
    if (phase !== PHASES.PLAYING) return;
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          setPhase(PHASES.DONE);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [phase]);

  const handleTargetClick = (e) => {
    e.stopPropagation();
    setHits((h) => h + 1);
    spawnTarget();
  };

  const timerColor = timeLeft <= 10 ? '#ef4444' : timeLeft <= 20 ? '#f59e0b' : '#10b981';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, padding: '24px 16px' }}>
      <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.3rem', margin: 0 }}>Aim Trainer</h2>

      {phase === PHASES.INTRO && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 8 }}>Click the targets as fast as you can.</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 24 }}>You have 30 seconds. Score = targets hit.</p>
          <button onClick={startGame} style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>Start</button>
        </div>
      )}

      {phase === PHASES.PLAYING && (
        <>
          <div style={{ display: 'flex', gap: 24, marginBottom: 4 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Hits: <strong style={{ color: '#10b981' }}>{hits}</strong></span>
            <span style={{ fontSize: '0.8rem', color: timerColor, fontWeight: 700 }}>{timeLeft}s</span>
          </div>
          <div ref={areaRef}
            style={{ position: 'relative', width: 560, height: 360, background: '#0a0a14', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden', cursor: 'crosshair' }}>
            <div onClick={handleTargetClick}
              style={{
                position: 'absolute', left: target.x, top: target.y,
                width: TARGET_SIZE, height: TARGET_SIZE, borderRadius: '50%',
                background: 'radial-gradient(circle at 35% 35%, #f87171, #dc2626)',
                boxShadow: '0 0 12px #ef444480',
                cursor: 'pointer', transition: 'left 0.05s, top 0.05s',
              }} />
          </div>
        </>
      )}

      {phase === PHASES.DONE && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Targets Hit in 30s</p>
          <p style={{ fontSize: '3rem', color: '#ef4444', fontWeight: 800, marginBottom: 4 }}>{hits}</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: 24 }}>
            {hits >= 30 ? 'Incredible aim!' : hits >= 20 ? 'Sharp reflexes!' : hits >= 10 ? 'Good start.' : 'Keep practicing.'}
          </p>
          <button onClick={() => onDone({ score: hits, durationSeconds: DURATION })}
            style={{ background: '#ef4444', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}>
            Save Score ({hits} hits)
          </button>
        </div>
      )}
    </div>
  );
}
