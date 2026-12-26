import { useEffect, useRef, useState } from 'react';
import { changeGrammarPlan } from '../../services/englishGrammarService';
import { addDays, dayName, isDate, onDay } from '../vocab/plan';
import { messageOf } from '../vocab/words';
import { MINUTES } from './grammar';

export const Minutes = ({ value, onChange, label = 'How long' }) => (
  <div className="vs-segments" role="group" aria-label={label}>{MINUTES.map((m) => <button key={m} type="button" className={value === m ? 'is-on' : ''} aria-pressed={value === m} onClick={() => onChange(m)}>{m} min</button>)}</div>
);

/**
 * Puts a topic on a day of the shared planner, or moves it to another one.
 * @param {{topic: {slug: string, title: string}, today: string, from?: string, minutes?: number, onDone: (message: string) => void, onClose: () => void}} props from: the day it moves away from
 */
export default function PlanTopic({ topic, today, from, minutes: old = 20, onDone, onClose }) {
  const ref = useRef(null);
  const [date, setDate] = useState(from ? addDays(from < today ? addDays(today, -1) : from, 1) : today);
  const [minutes, setMinutes] = useState(old);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { ref.current.showModal(); }, []);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await changeGrammarPlan({ slug: topic.slug, from, to: date, minutes }); onDone(`${topic.title} is planned for ${onDay(date, today)}`); onClose(); } catch (err) { setError(messageOf(err, 'The plan wasn’t saved. Please try again.')); setBusy(false); }
  };
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="plan-topic">
      <form className="vs-form" onSubmit={save}>
        <h2 id="plan-topic" className="vs-h2">{from ? 'Move' : 'Plan'} “{topic.title}”</h2>
        <div className="vs-days">{Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => <button key={d} type="button" className={`vs-btn${d === date ? ' is-on' : ''}`} aria-pressed={d === date} onClick={() => setDate(d)}>{dayName(d, today)}</button>)}</div>
        <label>Another day<input type="date" className="vs-input" min={today} value={date} onChange={(e) => { if (isDate(e.target.value)) setDate(e.target.value); }} /></label>
        <Minutes value={minutes} onChange={setMinutes} />
        {error && <p className="vs-bad" role="alert">{error}</p>}
        <div className="vs-row"><button type="submit" className="vs-btn is-primary" disabled={busy}>{from ? 'Move' : 'Add to the plan'}</button><button type="button" className="vs-btn is-plain" onClick={() => ref.current.close()}>Cancel</button></div>
      </form>
    </dialog>
  );
}
