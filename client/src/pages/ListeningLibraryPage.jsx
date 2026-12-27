import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Cards, Line, useOpenLink } from '../components/listening/Cards';
import { HOME, stateOf, timeText } from '../components/listening/listening';
import { useListening } from '../components/listening/useListening';
import { Dialog } from '../components/vocab/Dialogs';
import { IconButton } from '../components/vocab/Icon';
import { dayName } from '../components/vocab/plan';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { messageOf } from '../components/vocab/words';
import { deleteListeningCollection, saveListeningCollection } from '../services/englishListeningService';

const VIEWS = { favourites: 'Favourites', later: 'Later', started: 'Started', done: 'Completed', collections: 'Collections', notes: 'Notes', history: 'History' };
const EMPTY = {
  favourites: 'Tap the heart on anything you like.', later: 'Tap the clock to keep something for another time.', started: 'Whatever you begin and don’t finish waits here.',
  done: 'Lessons are completed when you answer their questions, videos when you have watched them.', notes: 'Your notes and bookmarks appear here.', history: 'What you listen to appears here.',
};
const ACTIVITIES = { Listen: 'listened', Questions: 'questions', Gaps: 'missing words', Dictation: 'dictation', Shadow: 'shadowing', Retell: 'retelling' };

function Rename({ collection, onSave, onClose }) {
  const [name, setName] = useState(collection.name);
  return <Dialog title="Rename the collection" onClose={onClose}><form className="vs-form" onSubmit={(e) => { e.preventDefault(); onSave({ ...collection, name: name.trim() }); }}><input className="vs-input" aria-label="Name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /><button type="submit" className="vs-btn is-primary" disabled={!name.trim()}>Save</button></form></Dialog>;
}

function Collections() {
  const { studio, setStudio, byKey } = useListening();
  const { notify } = useStudio();
  const [renaming, setRenaming] = useState(null);
  const save = async (collection) => {
    try { const saved = await saveListeningCollection(collection); setStudio((s) => ({ ...s, collections: s.collections.map((c) => (c.id === saved.id ? saved : c)) })); setRenaming(null); } catch (err) { notify(messageOf(err, 'That wasn’t saved. Please try again.')); }
  };
  const remove = async (collection) => {
    const without = (s) => ({ ...s, collections: s.collections.filter((c) => c.id !== collection.id) });
    const undo = async () => { try { const saved = await saveListeningCollection({ name: collection.name, items: collection.items }); setStudio((s) => ({ ...s, collections: [...s.collections, saved] })); } catch (err) { notify(messageOf(err, 'That couldn’t be undone.')); } };
    try { await deleteListeningCollection(collection.id); setStudio(without); notify(`${collection.name} was deleted. What was in it is still in the library.`, { label: 'Undo', run: undo }); } catch (err) { notify(messageOf(err, 'That wasn’t deleted. Please try again.')); }
  };
  if (!studio.collections.length) return <p className="vs-muted">Make a collection with “Collect” inside any lesson or video, for example “Before the interview”.</p>;
  return (
    <>
      {studio.collections.map((c) => (
        <section key={c.id} className="vs-stack">
          <div className="vs-row"><h2 className="vs-h2 vs-grow">{c.name} <span className="vs-muted">{c.items.length}</span></h2><IconButton icon="edit" label={`Rename ${c.name}`} onClick={() => setRenaming(c)} /><IconButton icon="close" label={`Delete ${c.name}`} onClick={() => remove(c)} /></div>
          {c.items.length ? <Cards list={c.items.map((k) => byKey.get(k)).filter(Boolean)} /> : <p className="vs-muted">Nothing in it yet.</p>}
        </section>
      ))}
      {renaming && <Rename collection={renaming} onSave={save} onClose={() => setRenaming(null)} />}
    </>
  );
}

export default function ListeningLibraryPage() {
  const { studio, byKey, itemOf, today } = useListening();
  const [params, setParams] = useSearchParams();
  const open = useOpenLink();
  const view = VIEWS[params.get('view')] ? params.get('view') : 'favourites';
  const items = studio.items.filter((i) => byKey.has(i.key)).sort((a, b) => (b.updatedAt ?? '9').localeCompare(a.updatedAt ?? '9'));
  const lists = {
    favourites: items.filter((i) => i.isFavorite), later: items.filter((i) => i.isLater), started: items.filter((i) => stateOf(i) === 'started'), done: items.filter((i) => stateOf(i) === 'done'),
    notes: items.filter((i) => i.note || i.bookmarks.length), history: studio.history.filter((h) => byKey.has(h.key)),
  };
  const list = lists[view];
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <h1 className="vs-title">My library</h1>
        <div className="ls-chips" role="group" aria-label="Part of the library">{Object.entries(VIEWS).map(([key, name]) => <button key={key} type="button" className={`vs-chip${view === key ? ' is-on' : ''}`} aria-pressed={view === key} onClick={() => setParams({ view: key }, { replace: true })}>{name}{(key === 'collections' ? studio.collections : lists[key]).length > 0 && key !== 'history' && <span className="vs-count">{(key === 'collections' ? studio.collections : lists[key]).length}</span>}</button>)}</div>
        {view === 'collections' ? <Collections /> : list.length === 0 ? <div className="vs-empty"><p>{EMPTY[view]}</p><Link to={`${HOME}/explore`} className="vs-btn is-primary">Explore</Link></div>
          : view === 'notes' ? <ul className="gs-lines">{list.map((i) => <li key={i.key}><Link to={open(i.key, 'finish')} className="vs-under"><b lang="en">{byKey.get(i.key).title}</b></Link>{i.note && <p className="ls-written">{i.note}</p>}{i.bookmarks.length > 0 && <p className="vs-muted">Bookmarks: {i.bookmarks.map((b) => b.label || 'without a name').join(', ')}</p>}</li>)}</ul>
          : view === 'history' ? <ul className="ls-lines">{list.map((h) => <Line key={`${h.key}${h.day}`} resource={byKey.get(h.key)} link={{ to: open(h.key) }} note={[dayName(h.day, today), h.seconds >= 30 && timeText(Math.max(60, h.seconds)), h.activities.map((a) => ACTIVITIES[a]).join(', '), h.total > 0 && `${h.correct} of ${h.total} right`].filter(Boolean).join(', ')} />)}</ul>
          : <Cards list={list.map((i) => byKey.get(i.key))} />}
        {view === 'done' && list.some((i) => itemOf(i.key).understood) && <p className="vs-muted">Compare your own opinion with your answers under Progress.</p>}
      </div>
    </div>
  );
}
