import { useEffect, useState } from 'react';
import { MAX_PLANNED, getPlanRange } from '../../services/vocabularyStudioService';
import { Dialog } from './Dialogs';
import { addDays, dayName, isDate, onDay, planChanges } from './plan';
import { useStudio } from './VocabularyStudio';
import { plural } from './words';

const PER_DAY = [5, 10, 15, 20, 25, 30];
const LOOK_AHEAD = 60; // the API answers for two months at once

/**
 * Puts words on a day, or moves them there. One click on a day is enough.
 * @param {{words: {id: string, from?: string}[], title: string, onClose: () => void, onDone?: () => void}} props `from` is the day a word moves away from
 */
export default function PlanDialog({ words, title, onClose, onDone }) {
  const { overview, changePlan } = useStudio();
  const [busy, setBusy] = useState(false);
  const { date: today, newPerDay } = overview?.plan ?? {};
  const isLong = words.length > PER_DAY[0];
  const [wantsSpread, setWantsSpread] = useState(null);
  const [target, setTarget] = useState(null);
  const [planned, setPlanned] = useState({});
  const spread = wantsSpread ?? words.length > newPerDay;
  const perDay = isLong && spread ? target ?? newPerDay : undefined;
  const from = words[0]?.from;

  useEffect(() => {
    if (!isLong || !today) return;
    getPlanRange(today, addDays(today, LOOK_AHEAD)).then(({ days }) => setPlanned(Object.fromEntries(days.map((d) => [d.date, d.planned - d.moved - words.filter((w) => w.from === d.date).length])))).catch(() => {}); // then they are spread evenly
  }, [isLong, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const put = async (date) => {
    setBusy(true);
    const verb = from ? 'moved' : 'planned';
    const done = await changePlan(planChanges(words, date, perDay, planned), (n) => `${plural(n, 'word')} ${verb} ${perDay ? `from ${onDay(date, today)} on` : `${from ? 'to' : 'for'} ${onDay(date, today)}`}`);
    setBusy(false);
    if (done !== null) { onDone?.(); onClose(); }
  };

  if (!today) return <Dialog title={title} onClose={onClose}><p className="vs-muted">Loading…</p></Dialog>;
  if (words.length > MAX_PLANNED) return <Dialog title={title} onClose={onClose}><p>Choose up to {MAX_PLANNED.toLocaleString('en')} words at a time.</p></Dialog>;
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="vs-form">
        {isLong && (
          <div className="vs-row">
            <label className="vs-check"><input type="checkbox" checked={spread} onChange={(e) => setWantsSpread(e.target.checked)} />Spread out, at most</label>
            <select aria-label="Words a day" className="vs-input vs-inline" disabled={!spread} value={target ?? newPerDay} onChange={(e) => setTarget(Number(e.target.value))}>{PER_DAY.map((n) => <option key={n}>{n}</option>)}</select>
            <span>a day</span>
            <p className="vs-muted">Words already planned are counted, so full days are skipped.</p>
          </div>
        )}
        <div className="vs-days">
          {Array.from({ length: 7 }, (_, i) => addDays(today, i)).filter((d) => d !== from).map((d) => <button key={d} type="button" className="vs-btn" disabled={busy} onClick={() => put(d)}>{dayName(d, today)}</button>)}
        </div>
        <label>Another day<input type="date" className="vs-input" min={today} disabled={busy} onChange={(e) => { if (isDate(e.target.value) && e.target.value >= today && e.target.value < '2100') put(e.target.value); }} /></label>
        {!from && <p className="vs-muted">This only plans the words. Their status, collections and reviews stay as they are.</p>}
      </div>
    </Dialog>
  );
}
