import { useState } from 'react';
import { addWordToDeck } from '../services/englishVocabularyService';

export default function NewVocabularyList({ words, onDone }) {
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [tally, setTally] = useState({ learned: 0, known: 0, skipped: 0 });

  if (words.length === 0) {
    return (
      <div style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: 20 }}>No new words available today.</p>
        <button className="btn-gradient" onClick={onDone}>Continue</button>
      </div>
    );
  }

  if (index >= words.length) {
    return (
      <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'center' }}>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text)', marginBottom: 16 }}>New words done</h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 20 }}>
          Learned {tally.learned} · Already knew {tally.known} · Skipped {tally.skipped}
        </p>
        <button className="btn-gradient" onClick={onDone}>Continue</button>
      </div>
    );
  }

  const word = words[index];
  const advance = (key) => {
    setTally((prev) => ({ ...prev, [key]: prev[key] + 1 }));
    setIndex((i) => i + 1);
  };

  const handleLearn = async () => {
    setBusy(true);
    try {
      await addWordToDeck(word.id);
      advance('learned');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 520, margin: '0 auto' }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
        New word {index + 1} / {words.length}
      </p>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 28, minHeight: 180, display: 'flex', flexDirection: 'column', gap: 10, justifyContent: 'center' }}>
        <p style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text)' }}>{word.displayWord}</p>
        {word.phonetic && <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{word.phonetic}</p>}
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{word.englishDefinition}</p>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{word.georgianTranslation}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 16 }}>
        <button onClick={handleLearn} disabled={busy} className="btn-gradient">Learn</button>
        <button onClick={() => advance('known')} disabled={busy} style={outlineBtn('var(--primary-light)')}>Know Already</button>
        <button onClick={() => advance('skipped')} disabled={busy} style={outlineBtn('var(--text-muted)')}>Skip</button>
      </div>
    </div>
  );
}

const outlineBtn = (color) => ({
  padding: '10px 6px',
  borderRadius: 'var(--radius-md)',
  border: `1px solid ${color}`,
  background: 'transparent',
  color,
  fontSize: '0.85rem',
  fontWeight: 600,
  cursor: 'pointer',
});
