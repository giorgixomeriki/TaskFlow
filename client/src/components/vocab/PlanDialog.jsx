import { useState } from 'react';
import { MAX_PLANNED } from '../../services/vocabularyStudioService';
import { Dialog } from './Dialogs';
import { addDays, dayName, isDate, onDay, planChanges } from './plan';
import { useStudio } from './VocabularyStudio';
import { plural } from './words';

/**
 * Puts words on a day, or moves them there. One click on a day is enough.
 * @param {{words: {id: string, from?: string}[], title: string, onClose: () => void, onDone?: () => void}} props `from` is the day a word moves away from
 */
export default function PlanDialog({ words, title, onClose, onDone }) {
  const { overview, changePlan } = useStudio();
  const [busy, setBusy] = useState(false);
  const { date: today, newPerDay } = overview?.plan ?? {};
  const isLong = words.length > newPerDay;
  const [spread, setSpread] = useState(true);
  const perDay = isLong && spread ? newPerDay : undefined;
  const from = words[0]?.from;

  const put = async (date) => {
    setBusy(true);
    const verb = from ? 'moved' : 'planned';
    const done = await changePlan(planChanges(words, date, perDay), (n) => `${plural(n, 'word')} ${verb} ${perDay ? `from ${onDay(date, today)} on` : `${from ? 'to' : 'for'} ${onDay(date, today)}`}`);
    setBusy(false);
    if (done !== null) { onDone?.(); onClose(); }
  };

  if (!today) return <Dialog title={title} onClose={onClose}><p className="vs-muted">Loading…</p></Dialog>;
  if (words.length > MAX_PLANNED) return <Dialog title={title} onClose={onClose}><p>Choose up to {MAX_PLANNED.toLocaleString('en')} words at a time.</p></Dialog>;
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="vs-form">
        {isLong && <label className="vs-check"><input type="checkbox" checked={spread} onChange={(e) => setSpread(e.target.checked)} />Spread out, {newPerDay} words a day</label>}
        <div className="vs-days">
          {Array.from({ length: 7 }, (_, i) => addDays(today, i)).filter((d) => d !== from).map((d) => <button key={d} type="button" className="vs-btn" disabled={busy} onClick={() => put(d)}>{dayName(d, today)}</button>)}
        </div>
        <label>Another day<input type="date" className="vs-input" min={today} disabled={busy} onChange={(e) => { if (isDate(e.target.value) && e.target.value >= today && e.target.value < '2100') put(e.target.value); }} /></label>
        {!from && <p className="vs-muted">This only plans the words. Their status, collections and reviews stay as they are.</p>}
      </div>
    </Dialog>
  );
}
