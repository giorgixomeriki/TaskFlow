import { useState } from 'react';
import Player from './Player';
import { shortGeorgian } from './words';

/** A short set of exercises on another page, with its result. */
export default function QuickPlay({ name, make, onClose, doneLabel = 'Done' }) {
  const [round, setRound] = useState(() => ({ number: 0, questions: make() }));
  const [result, setResult] = useState(null);
  if (!result) return <Player key={round.number} name={name} questions={round.questions} onFinish={setResult} onQuit={onClose} />;
  const missed = round.questions.map((q) => q.word.item).filter((item, i, all) => result.missed.has(item.id) && all.findIndex((x) => x.id === item.id) === i);
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <h1 className="vs-title">{missed.length === 0 ? 'All right the first time' : `${result.correct} of ${result.answered} answers right`}</h1>
        {missed.length > 0 && <p>Worth another look: {missed.map((m, i) => <span key={m.id}>{i > 0 && ', '}<b lang="en">{m.displayWord}</b>{m.georgian && <span lang="ka"> ({shortGeorgian(m.georgian)})</span>}</span>)}</p>}
        <div className="vs-row">
          <button type="button" className="vs-btn is-primary is-large" onClick={onClose}>{doneLabel}</button>
          <button type="button" className="vs-btn is-large" onClick={() => { setResult(null); setRound({ number: round.number + 1, questions: make() }); }}>Again</button>
        </div>
      </div>
    </div>
  );
}
