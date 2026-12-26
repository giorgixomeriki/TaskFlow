import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import { Dialog } from '../components/vocab/Dialogs';
import { IconButton } from '../components/vocab/Icon';
import PlanDialog from '../components/vocab/PlanDialog';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { messageOf, plural } from '../components/vocab/words';
import { browseLibrary, createCollection, deleteCollection, getLibraryIds, orderCollections, renameCollection } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';

/** Filters rather than copies, so they are never out of date. "Add to collection" there keeps a copy. */
const READY = [
  ['Everyday English', 'topic=everyday-english&topic=daily-conversation&topic=common-expressions'],
  ['B1 essentials', 'level=B1&field=General&sort=Easiest'],
  ['B2 essentials', 'level=B2&field=General&sort=Easiest'],
  ['C1 preparation', 'level=C1&field=General'],
  ['Phrasal verbs', 'type=PhrasalVerb&sort=Easiest'],
  ['Business English', 'topic=business&topic=workplace-english'],
  ['QA and software testing', 'topic=qa&topic=software-engineering'],
  ['Banking and fintech', 'topic=banking&topic=economics-finance'],
  ['Work and job interviews', 'topic=human-resources&topic=workplace-english'],
  ['Recently learned', 'flag=Studied&sort=RecentlyStudied'],
];

function NameDialog({ title, name: old = '', onSave, onClose }) {
  const [name, setName] = useState(old);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try { await onSave(name); onClose(); } catch (err) { setError(messageOf(err, 'That wasn’t saved. Please try again.')); }
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="vs-form" onSubmit={submit}>
        <label>Name<input className="vs-input" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required /></label>
        {error && <p className="vs-bad" role="alert">{error}</p>}
        <button type="submit" className="vs-btn is-primary is-large">Save</button>
      </form>
    </Dialog>
  );
}

export default function VocabularyCollectionsPage() {
  const navigate = useNavigate();
  const { overview, refresh, notify } = useStudio();
  const [dialog, setDialog] = useState(null);
  const [counts, setCounts] = useState({});
  useEffect(() => {
    let on = true;
    READY.forEach(([, query]) => browseLibrary(query, { page: 1, pageSize: 1 }).then((r) => on && setCounts((c) => ({ ...c, [query]: r.totalCount }))).catch(() => {}));
    return () => { on = false; };
  }, []);
  if (!overview) return <div className="vs-page"><LoadingSpinner /></div>;

  const own = overview.collections.filter((c) => c.kind === 'Custom');
  const marks = overview.collections.filter((c) => c.kind !== 'Custom');
  const move = async (index, by) => {
    const ids = own.map((c) => c.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    try { await orderCollections(ids); await refresh(); } catch (err) { notify(messageOf(err, 'The order wasn’t saved. Please try again.')); }
  };
  const practise = (c, query) => navigate(`${HOME}/practice?collection=${c.id}&${query}&start=1`);

  const plan = async (c) => {
    try { setDialog({ plan: (await getLibraryIds(new URLSearchParams({ collection: c.id }))).map((id) => ({ id })), name: c.name }); } catch (err) { notify(messageOf(err, 'The words could not be loaded. Please try again.')); }
  };

  const tile = (c, index) => (
    <article key={c.id} className="vs-card vs-tile">
      <div className="vs-row">
        <h3 className="vs-grow"><Link to={`${HOME}?collection=${c.id}`}>{c.name}</Link></h3>
        {c.kind === 'Custom' && index > 0 && <IconButton icon="up" label={`Move ${c.name} earlier`} onClick={() => move(index, -1)} />}
        {c.kind === 'Custom' && index < own.length - 1 && <IconButton icon="down" label={`Move ${c.name} later`} onClick={() => move(index, 1)} />}
        {c.kind === 'Custom' && <IconButton icon="edit" label={`Rename ${c.name}`} onClick={() => setDialog({ edit: c })} />}
        {c.kind === 'Custom' && <IconButton icon="close" label={`Delete ${c.name}`} onClick={() => setDialog({ remove: c })} />}
      </div>
      <p className="vs-muted">{[plural(c.words, 'word'), `${c.studying} in My Words`, c.due > 0 && `${c.due} due`, c.assessed > 0 && c.assessed < c.words && `${c.assessed} assessed`, c.mastered > 0 && `${c.mastered} mastered`].filter(Boolean).join(' · ')}</p>
      <div className="vs-row">
        <button type="button" className="vs-btn is-primary" disabled={c.words === 0} onClick={() => navigate(`${HOME}/today?collection=${c.id}`)}>Study</button>
        <button type="button" className="vs-btn" disabled={c.words === 0} onClick={() => plan(c)}>Plan</button>
        {c.difficult > 0 && c.kind === 'Custom' && <button type="button" className="vs-btn" onClick={() => practise(c, 'mode=Difficult&size=10&activity=battle')}>{c.difficult} difficult</button>}
        {c.assessed < c.words && <button type="button" className="vs-btn" onClick={() => navigate(`${HOME}/sort?collection=${c.id}`)}>Quick sort</button>}
        <button type="button" className="vs-btn is-plain" onClick={() => navigate(`${HOME}?collection=${c.id}`)}>Open</button>
      </div>
    </article>
  );

  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <div className="vs-row"><h1 className="vs-title vs-grow">Collections</h1><button type="button" className="vs-btn is-primary" onClick={() => setDialog({ create: '' })}>New collection</button></div>
        {own.length === 0 && (
          <div className="vs-card vs-stack">
            <p>Make a collection for anything: a book, a trip, a meeting. Add words from their page, or select several in the list.</p>
            <div className="vs-row"><button type="button" className="vs-btn" onClick={() => setDialog({ create: 'Words from My Books' })}>Start “Words from My Books”</button></div>
          </div>
        )}
        <div className="vs-grid">{own.map(tile)}{marks.filter((c) => c.words > 0).map(tile)}</div>
        <section>
          <h2 className="vs-h2">Ready to use</h2>
          <p className="vs-muted" style={{ margin: '4px 0 12px' }}>Picked from the library by level and topic. Open one to study it, or keep a copy as your own collection.</p>
          <div className="vs-grid">
            {READY.map(([name, query]) => (
              <button key={name} type="button" className="vs-card vs-tile" disabled={counts[query] === 0} onClick={() => navigate(`${HOME}?${query}`)}>
                <h3>{name}</h3><span className="vs-muted">{counts[query] === undefined ? '\u00a0' : plural(counts[query], 'word')}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
      {dialog?.create !== undefined && <NameDialog title="New collection" name={dialog.create} onClose={() => setDialog(null)} onSave={async (name) => { await createCollection(name); await refresh(); }} />}
      {dialog?.plan && <PlanDialog words={dialog.plan} title={`Plan ${plural(dialog.plan.length, 'word')} from ${dialog.name}`} onClose={() => setDialog(null)} />}
      {dialog?.edit && (
        <NameDialog title="Rename collection" name={dialog.edit.name} onClose={() => setDialog(null)} onSave={async (name) => { await renameCollection(dialog.edit.id, name); await refresh(); }} />
      )}
      {dialog?.remove && (
        <Dialog title={`Delete “${dialog.remove.name}”?`} onClose={() => setDialog(null)}>
          <div className="vs-form">
            <p>The words themselves and your progress stay.</p>
            <button type="button" className="vs-btn is-danger is-large" onClick={async () => { try { await deleteCollection(dialog.remove.id); setDialog(null); await refresh(); } catch (err) { notify(messageOf(err, 'It wasn’t deleted. Please try again.')); } }}>Delete collection</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
