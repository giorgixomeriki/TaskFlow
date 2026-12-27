import { useEffect, useRef, useState } from 'react';
import { saveListeningCollection } from '../../services/englishListeningService';
import { Dialog } from '../vocab/Dialogs';
import Icon, { IconButton } from '../vocab/Icon';
import { addDays, dayName, isDate, onDay } from '../vocab/plan';
import { useStudio } from '../vocab/VocabularyStudio';
import { messageOf } from '../vocab/words';
import { DIFFICULTIES, UNDERSTOOD, clock } from './listening';
import { useListening } from './useListening';

/** Puts something on a day of the planner, or takes it off. */
export function PlanListening({ resource, onClose }) {
  const { itemOf, mark, today } = useListening();
  const { notify } = useStudio();
  const { plannedOn } = itemOf(resource.key);
  const put = (date) => { mark(resource.key, { Planned: date }); notify(date ? `Planned for ${onDay(date, today)}` : 'Taken off the plan'); onClose(); };
  return (
    <Dialog title={`Plan “${resource.title}”`} onClose={onClose}>
      <div className="vs-form">
        <div className="vs-days">{Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => <button key={d} type="button" className={`vs-btn${d === plannedOn ? ' is-on' : ''}`} aria-pressed={d === plannedOn} onClick={() => put(d)}>{dayName(d, today)}</button>)}</div>
        <label>Another day<input type="date" className="vs-input" min={today} defaultValue={plannedOn ?? ''} onChange={(e) => { if (isDate(e.target.value) && e.target.value >= today && e.target.value < '2100') put(e.target.value); }} /></label>
        {plannedOn && <button type="button" className="vs-btn is-plain" onClick={() => put(null)}>Take it off {onDay(plannedOn, today)}</button>}
      </div>
    </Dialog>
  );
}

function ListeningCollections({ resource, onClose }) {
  const { studio, setStudio } = useListening();
  const { notify } = useStudio();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (collection, message) => {
    setBusy(true);
    try {
      const saved = await saveListeningCollection(collection);
      setStudio((s) => ({ ...s, collections: collection.id ? s.collections.map((c) => (c.id === saved.id ? saved : c)) : [...s.collections, saved] }));
      setName('');
      notify(message);
    } catch (err) { notify(messageOf(err, 'That wasn’t saved. Please try again.')); }
    setBusy(false);
  };
  const toggle = (c) => { const isIn = c.items.includes(resource.key); save({ ...c, items: isIn ? c.items.filter((k) => k !== resource.key) : [...c.items, resource.key] }, `${isIn ? 'Removed from' : 'Added to'} ${c.name}`); };
  return (
    <Dialog title={`Collections with “${resource.title}”`} onClose={onClose}>
      <div className="vs-form">
        {studio.collections.map((c) => { const on = c.items.includes(resource.key); return <button key={c.id} type="button" className={`vs-choice${on ? ' is-on' : ''}`} style={{ minHeight: 44 }} disabled={busy} aria-pressed={on} onClick={() => toggle(c)}><span>{c.name}</span><span className="vs-count">{c.items.length}</span>{on && <Icon name="check" />}</button>; })}
        <form className="vs-row" onSubmit={(e) => { e.preventDefault(); save({ name: name.trim(), items: [resource.key] }, `${name.trim()} was made`); }}>
          <input className="vs-input vs-inline vs-grow" value={name} onChange={(e) => setName(e.target.value)} placeholder="New collection" aria-label="Name of a new collection" maxLength={60} />
          <button type="submit" className="vs-btn is-primary" style={{ minHeight: 44 }} disabled={busy || !name.trim()}>Create</button>
        </form>
      </div>
    </Dialog>
  );
}

/** Favourite, later, a day and collections: the row under the title. */
export function MarkRow({ resource, children }) {
  const { itemOf, mark, today, isOffline } = useListening();
  const [dialog, setDialog] = useState('');
  const item = itemOf(resource.key);
  const toggle = (field, on, icon, name) => <button type="button" className={`vs-btn${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => mark(resource.key, { [field]: on ? null : 'true' })}><Icon name={icon} filled={on && icon === 'heart'} />{name}</button>;
  return (
    <div className="gs-actions ls-marks">
      {toggle('Favorite', item.isFavorite, 'heart', 'Favourite')}
      {toggle('Later', item.isLater, 'clock', 'Later')}
      {!isOffline && <button type="button" className={`vs-btn${item.plannedOn >= today ? ' is-on' : ''}`} onClick={() => setDialog('plan')}><Icon name="calendar" />{item.plannedOn >= today ? dayName(item.plannedOn, today) : 'Plan'}</button>}
      {!isOffline && <button type="button" className="vs-btn" onClick={() => setDialog('collections')}><Icon name="folder" />Collect</button>}
      {children}
      {dialog === 'plan' && <PlanListening resource={resource} onClose={() => setDialog('')} />}
      {dialog === 'collections' && <ListeningCollections resource={resource} onClose={() => setDialog('')} />}
    </div>
  );
}

const Choice = ({ label, options, value, onChange }) => (
  <div className="ls-choice"><span className="vs-muted">{label}</span>
    <div className="vs-segments" role="group" aria-label={label}>{Object.entries(options).map(([key, name]) => <button key={key} type="button" className={value === Number(key) ? 'is-on' : ''} aria-pressed={value === Number(key)} onClick={() => onChange(value === Number(key) ? null : key)}>{name}</button>)}</div>
  </div>
);

/** The learner's own opinion. It never mixes with the score of their answers. */
export function Opinion({ resource, withDifficulty = true }) {
  const { itemOf, mark } = useListening();
  const item = itemOf(resource.key);
  return (
    <div className="vs-stack">
      <Choice label="How much did you understand?" options={UNDERSTOOD} value={item.understood} onChange={(v) => mark(resource.key, { Understood: v })} />
      {withDifficulty && <Choice label="How difficult was it?" options={DIFFICULTIES} value={item.difficulty} onChange={(v) => mark(resource.key, { Difficulty: v })} />}
    </div>
  );
}

export const NOTE_LENGTH = 4000;
const SAVE_AFTER_MS = 800;
const MAX_BOOKMARKS = 50;
export function Note({ resource }) {
  const { itemOf, mark } = useListening();
  const saved = itemOf(resource.key).note ?? '';
  const [text, setText] = useState(saved);
  const latest = useRef(null);
  latest.current = () => { if (text.trim() !== saved) mark(resource.key, { Note: text.trim() || null }); };
  useEffect(() => { setText((now) => (now.trim() === saved ? now : saved)); }, [saved]); // changed elsewhere, for example by “Keep in my notes”
  useEffect(() => { const timer = setTimeout(() => latest.current(), SAVE_AFTER_MS); return () => clearTimeout(timer); }, [text]);
  useEffect(() => () => latest.current(), []); // the page is left while something is still unsaved
  return <label className="ls-note"><span className="vs-h2">My notes</span><textarea className="vs-input" rows={3} maxLength={NOTE_LENGTH} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => latest.current()} placeholder="Expressions, questions, anything to come back to" /><span className="vs-muted">{text.trim() === saved ? (saved && 'Saved') : 'Saving…'}</span></label>;
}

/** Places to come back to. @param {{timeOf: () => number, onGo: (seconds: number) => void}} props */
export function Bookmarks({ resource, timeOf, onGo }) {
  const { itemOf, mark } = useListening();
  const { bookmarks } = itemOf(resource.key);
  const [label, setLabel] = useState('');
  const save = (list) => mark(resource.key, { Bookmarks: list.length ? JSON.stringify(list) : null });
  const add = (e) => { e.preventDefault(); const seconds = Math.floor(timeOf()); save([...bookmarks.filter((b) => b.seconds !== seconds), { seconds, label: label.trim() }].sort((a, b) => a.seconds - b.seconds)); setLabel(''); };
  return (
    <section className="vs-stack ls-bookmarks">
      <h2 className="vs-h2">Bookmarks</h2>
      <form className="vs-row" onSubmit={add}><input className="vs-input vs-inline vs-grow" aria-label="Name of the bookmark" placeholder="What happens here (optional)" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} /><button type="submit" className="vs-btn" style={{ minHeight: 44 }} disabled={bookmarks.length >= MAX_BOOKMARKS}><Icon name="save" />Mark this place</button></form>
      {bookmarks.length > 0 && <ul className="ls-found">{bookmarks.map((b) => <li key={b.seconds}><button type="button" className="vs-btn is-plain vs-grow ls-mark" onClick={() => onGo(b.seconds)}><b>{clock(b.seconds)}</b>{b.label}</button><IconButton icon="close" label={`Remove the bookmark at ${clock(b.seconds)}`} onClick={() => save(bookmarks.filter((x) => x !== b))} /></li>)}</ul>}
    </section>
  );
}
