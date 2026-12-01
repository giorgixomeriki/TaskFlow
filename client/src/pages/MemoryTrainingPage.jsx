import { useState } from 'react';
import { useCognitive } from '../providers/CognitiveProvider';
import { submitMemorySession } from '../services/cognitiveService';
import NumberMemoryGame    from '../components/memory/NumberMemoryGame';
import ReactionTimeGame    from '../components/memory/ReactionTimeGame';
import SequenceMemoryGame  from '../components/memory/SequenceMemoryGame';
import AimTrainerGame      from '../components/memory/AimTrainerGame';
import VerbalMemoryGame    from '../components/memory/VerbalMemoryGame';
import ChimpTestGame       from '../components/memory/ChimpTestGame';
import VisualMemoryGame    from '../components/memory/VisualMemoryGame';
import TypingSpeedGame     from '../components/memory/TypingSpeedGame';

const EXERCISES = [
  {
    type:        'number_sequence',
    label:       'Digit Span',
    description: 'Memorize a sequence of digits and type them back.',
    icon:        '🔢',
    color:       '#3b82f6',
    component:   NumberMemoryGame,
    scoreLabel:  'pts',
  },
  {
    type:        'reaction_time',
    label:       'Reaction Time',
    description: 'Click as fast as you can when the screen turns green.',
    icon:        '⚡',
    color:       '#10b981',
    component:   ReactionTimeGame,
    scoreLabel:  'ms avg',
  },
  {
    type:        'sequence_memory',
    label:       'Sequence Memory',
    description: 'Watch which squares light up, then repeat the pattern.',
    icon:        '🔲',
    color:       '#6366f1',
    component:   SequenceMemoryGame,
    scoreLabel:  'max level',
  },
  {
    type:        'aim_trainer',
    label:       'Aim Trainer',
    description: 'Hit as many targets as possible in 30 seconds.',
    icon:        '🎯',
    color:       '#ef4444',
    component:   AimTrainerGame,
    scoreLabel:  'hits',
  },
  {
    type:        'verbal_memory',
    label:       'Verbal Memory',
    description: 'Track whether each word is SEEN or NEW.',
    icon:        '📖',
    color:       '#8b5cf6',
    component:   VerbalMemoryGame,
    scoreLabel:  'streak',
  },
  {
    type:        'chimp_test',
    label:       'Chimp Test',
    description: 'Click numbered tiles in order after they disappear.',
    icon:        '🐒',
    color:       '#f59e0b',
    component:   ChimpTestGame,
    scoreLabel:  'max tiles',
  },
  {
    type:        'visual_memory',
    label:       'Visual Memory',
    description: 'Reproduce a flash pattern on an expanding grid.',
    icon:        '👁️',
    color:       '#06b6d4',
    component:   VisualMemoryGame,
    scoreLabel:  'max level',
  },
  {
    type:        'typing_speed',
    label:       'Typing Speed',
    description: 'Type the sentence as fast and accurately as possible.',
    icon:        '⌨️',
    color:       '#ec4899',
    component:   TypingSpeedGame,
    scoreLabel:  'WPM',
  },
];

function ScoreScreen({ exercise, score, accuracy, onBack }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 320, gap: 20, padding: 32 }}>
      <span style={{ fontSize: '3rem' }}>{exercise.icon}</span>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.12em' }}>Score Saved</p>
      <p style={{ fontSize: '3.5rem', fontWeight: 800, color: exercise.color, margin: 0 }}>
        {score}<span style={{ fontSize: '1.2rem', color: 'var(--text-muted)', marginLeft: 8 }}>{exercise.scoreLabel}</span>
      </p>
      {accuracy != null && (
        <p style={{ fontSize: '1rem', color: '#10b981' }}>{accuracy}% accuracy</p>
      )}
      <button onClick={onBack}
        style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 32px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer', marginTop: 8 }}>
        ← Back to Lab
      </button>
    </div>
  );
}

export default function MemoryTrainingPage() {
  const { addMemoryResult, memoryHistory } = useCognitive();
  const [active,    setActive]    = useState(null); // exercise config
  const [lastScore, setLastScore] = useState(null); // { exercise, score, accuracy }
  const [saving,    setSaving]    = useState(false);

  const handleDone = async ({ score, accuracy = null, durationSeconds = null }) => {
    if (!active) return;
    setSaving(true);
    try {
      await submitMemorySession(active.type, score, accuracy, durationSeconds);
      addMemoryResult({ type: active.type, label: active.label, score, accuracy, ts: Date.now() });
      setLastScore({ exercise: active, score, accuracy });
    } finally {
      setSaving(false);
      setActive(null);
    }
  };

  // Show score screen after done
  if (lastScore) {
    return (
      <div style={{ padding: '32px 40px', maxWidth: 680, margin: '0 auto' }}>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14 }}>
          <ScoreScreen
            exercise={lastScore.exercise}
            score={lastScore.score}
            accuracy={lastScore.accuracy}
            onBack={() => setLastScore(null)}
          />
        </div>
      </div>
    );
  }

  // Show active exercise
  if (active) {
    const ExerciseComponent = active.component;
    return (
      <div style={{ padding: '24px 40px', maxWidth: 760, margin: '0 auto' }}>
        <button onClick={() => setActive(null)}
          style={{ background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 14px', fontSize: '0.8rem', cursor: 'pointer', marginBottom: 20 }}>
          ← Back to Lab
        </button>
        <div style={{ background: 'var(--surface)', border: `1px solid ${active.color}44`, borderRadius: 14 }}>
          {saving ? (
            <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>Saving score…</div>
          ) : (
            <ExerciseComponent onDone={handleDone} />
          )}
        </div>
      </div>
    );
  }

  // Hub layout
  return (
    <div style={{ padding: '32px 40px', maxWidth: 860, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)', margin: 0 }}>Memory Lab</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 6 }}>
          8 cognitive exercises — reaction, memory, speed, and precision.
        </p>
      </div>

      {/* Exercise grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 36 }}>
        {EXERCISES.map((ex) => {
          const best = memoryHistory.filter((h) => h.type === ex.type).sort((a, b) => b.score - a.score)[0];
          return (
            <button
              key={ex.type}
              onClick={() => setActive(ex)}
              style={{
                background: 'var(--surface)', border: `1px solid var(--border)`,
                borderTop: `3px solid ${ex.color}`,
                borderRadius: 12, padding: '20px 18px', textAlign: 'left', cursor: 'pointer',
                transition: 'border-color 0.15s, transform 0.1s',
                display: 'flex', flexDirection: 'column', gap: 8,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = ex.color; e.currentTarget.style.transform = 'translateY(-2px)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.borderTopColor = ex.color; e.currentTarget.style.transform = 'none'; }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '1.6rem' }}>{ex.icon}</span>
                {best && (
                  <span style={{ fontSize: '0.65rem', color: ex.color, background: `${ex.color}18`, borderRadius: 4, padding: '2px 6px', fontWeight: 700 }}>
                    Best: {best.score} {ex.scoreLabel}
                  </span>
                )}
              </div>
              <p style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)', margin: 0 }}>{ex.label}</p>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.5, margin: 0 }}>{ex.description}</p>
            </button>
          );
        })}
      </div>

      {/* Session history */}
      {memoryHistory.length > 0 && (
        <div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>Recent Sessions</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {memoryHistory.map((h, i) => {
              const ex = EXERCISES.find((e) => e.type === h.type);
              return (
                <div key={i} style={{
                  background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8,
                  padding: '9px 14px', display: 'flex', alignItems: 'center', gap: 12, fontSize: '0.8rem',
                }}>
                  <span>{ex?.icon || '🧠'}</span>
                  <span style={{ color: 'var(--text)', fontWeight: 600 }}>{h.label}</span>
                  <span style={{ color: ex?.color || 'var(--primary)', fontWeight: 700, marginLeft: 'auto' }}>
                    {h.score} {ex?.scoreLabel}
                  </span>
                  {h.accuracy != null && (
                    <span style={{ color: '#10b981', fontSize: '0.72rem' }}>{h.accuracy}% acc</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
