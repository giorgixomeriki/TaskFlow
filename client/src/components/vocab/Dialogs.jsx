import { useEffect, useRef, useState } from 'react';
import ErrorBox from '../ErrorBox';
import { changeCollectionWords, createCollection, saveOwnWord } from '../../services/vocabularyStudioService';
import Icon, { IconButton } from './Icon';
import { useStudio } from './VocabularyStudio';
import { LEVELS, TYPES, messageOf, plural } from './words';

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="vs-row" style={{ marginBottom: 14 }}>
        <h2 className="vs-h2 vs-grow">{title}</h2>
        <IconButton icon="close" label="Close" onClick={() => ref.current.close()} />
      </div>
      {children}
    </dialog>
  );
}

/** Puts words into collections, or takes a single word out again. */
export function CollectionDialog({ wordIds, title, memberOf = [], onClose, onChanged }) {
  const { overview, refresh, notify } = useStudio();
  const [inside, setInside] = useState(memberOf);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const collections = overview?.collections.filter((c) => c.kind === 'Custom') ?? [];

  const run = async (action) => {
    setBusy(true);
    setError('');
    try { await action(); refresh(); onChanged?.(); } catch (err) { setError(messageOf(err, 'That wasn’t saved. Please try again.')); } finally { setBusy(false); }
  };
  const toggle = (c) => run(async () => {
    const remove = inside.includes(c.id);
    await changeCollectionWords(c.id, wordIds, remove);
    setInside(remove ? inside.filter((id) => id !== c.id) : [...inside, c.id]);
    notify(`${remove ? 'Removed from' : 'Added to'} ${c.name}`);
  });
  const create = (e) => {
    e.preventDefault();
    run(async () => {
      const made = await createCollection(name, wordIds);
      setInside([...inside, made.id]);
      setName('');
      notify(`${made.name}: ${plural(made.words, 'word')}`);
    });
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="vs-form">
        {collections.map((c) => {
          const on = inside.includes(c.id);
          return (
            <button key={c.id} type="button" className={`vs-choice${on ? ' is-on' : ''}`} style={{ minHeight: 44 }} disabled={busy} aria-pressed={on} onClick={() => toggle(c)}>
              <span>{c.name}</span><span className="vs-count">{c.words}</span>{on && <Icon name="check" />}
            </button>
          );
        })}
        <form className="vs-row" onSubmit={create}>
          <input className="vs-input vs-grow" style={{ width: 'auto' }} value={name} onChange={(e) => setName(e.target.value)} placeholder="New collection" aria-label="Name of a new collection" maxLength={60} />
          <button type="submit" className="vs-btn is-primary" style={{ minHeight: 44 }} disabled={busy || !name.trim()}>Create</button>
        </form>
        {error && <ErrorBox message={error} />}
      </div>
    </Dialog>
  );
}

/** @param {{word?: object}} props the learner's own word to change; without it a new one is added */
export function OwnWordDialog({ word, text = '', type = 'Noun', example = '', onClose, onSaved, onOpen }) {
  const [form, setForm] = useState({
    text: word?.displayWord ?? text, georgian: word?.georgian ?? '', partOfSpeech: word?.partOfSpeech ?? type, level: word?.level ?? 'B1', definition: word?.definition ?? '', example: word?.exampleText ?? example,
  });
  const [existing, setExisting] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = (name) => ({ value: form[name], onChange: (e) => { setForm({ ...form, [name]: e.target.value }); if (name === 'text') setExisting([]); } });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await saveOwnWord(word?.id, { ...form, addAnyway: existing.length > 0 });
      if (result.saved) onSaved(result.saved); else setExisting(result.existing);
    } catch (err) { setError(messageOf(err, 'The word wasn’t saved. Please try again.')); } finally { setBusy(false); }
  };

  return (
    <Dialog title={word ? 'Change your word' : 'Add your own word'} onClose={onClose}>
      <form className="vs-form" onSubmit={submit}>
        <label>English word or expression<input className="vs-input" lang="en" required maxLength={100} {...field('text')} /></label>
        <label>Georgian translation<input className="vs-input" lang="ka" required maxLength={300} {...field('georgian')} /></label>
        <div className="vs-pair">
          <label>Kind<select {...field('partOfSpeech')}>{Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Level<select {...field('level')}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
        </div>
        <label>Example sentence (optional)<textarea className="vs-input" lang="en" rows={2} maxLength={500} {...field('example')} /></label>
        <label>Meaning in English (optional)<input className="vs-input" lang="en" maxLength={500} {...field('definition')} /></label>
        {existing.length > 0 && (
          <div className="vs-verdict" role="alert">
            <p>This is already in the library:</p>
            {existing.map((w) => <button key={w.id} type="button" className="vs-link" onClick={() => onOpen(w)}><b>{w.displayWord}</b><span lang="ka">{w.georgian}</span></button>)}
          </div>
        )}
        {error && <ErrorBox message={error} />}
        <button type="submit" className="vs-btn is-primary is-large" disabled={busy}>{existing.length > 0 ? 'Add mine as well' : word ? 'Save changes' : 'Add to My Words'}</button>
      </form>
    </Dialog>
  );
}
