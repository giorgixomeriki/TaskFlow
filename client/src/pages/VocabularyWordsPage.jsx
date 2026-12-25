import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import { CollectionDialog, Dialog, OwnWordDialog } from '../components/vocab/Dialogs';
import Icon, { IconButton } from '../components/vocab/Icon';
import Rail from '../components/vocab/Rail';
import SearchBox from '../components/vocab/SearchBox';
import useLibrary from '../components/vocab/useLibrary';
import { usePrefs } from '../components/vocab/usePrefs';
import { useStudio } from '../components/vocab/VocabularyStudio';
import WordList from '../components/vocab/WordList';
import WordPanel from '../components/vocab/WordPanel';
import { FIELDS, FLAGS, SORTS, STATES, TYPES, messageOf, plural, shortGeorgian, topicName } from '../components/vocab/words';
import { FILTER_KEYS, filterParams, getLibraryIds, markWord, studyWords } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const MAX_PICKED = 100;
const KEYS = [['/', 'Search'], ['↑ ↓', 'Previous or next word in the list'], ['← →', 'Previous or next word when one is open'], ['Enter', 'Open the first word'], ['P', 'Say the word'], ['A', 'Add to My Words'], ['S', 'Save'], ['D', 'Mark as difficult'], ['Esc', 'Close the word']];

function Today() {
  const navigate = useNavigate();
  const { overview } = useStudio();
  if (!overview) return null;
  const { due, newWords, difficult } = overview;
  const start = (query) => navigate(`${HOME}/practice?${query}&start=1`);
  return (
    <div className="vs-today">
      <button type="button" disabled={due === 0} onClick={() => start('mode=Review&size=20')}><strong>{due === 0 ? 'No reviews due' : `Review ${plural(due, 'word')}`}</strong><span>{due === 0 ? 'You’re up to date' : 'Before you forget them'}</span></button>
      <button type="button" onClick={() => start(`mode=New&size=${newWords.count}`)} title={newWords.reason}><strong>Learn {newWords.count} new words</strong><span>Near your level</span></button>
      {difficult > 0 && <button type="button" onClick={() => start('mode=Difficult&size=10&activity=battle')}><strong>{plural(difficult, 'difficult word')}</strong><span>Take them on</span></button>}
    </div>
  );
}

function ViewMenu() {
  const [prefs, set] = usePrefs();
  const { speech } = useStudio();
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (!ref.current?.contains(e.target)) ref.current?.removeAttribute('open'); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  const check = (key, on = true, off = false) => ({ type: 'checkbox', checked: prefs[key] === on, onChange: (e) => set({ [key]: e.target.checked ? on : off }) });
  return (
    <details className="vs-menu" ref={ref}>
      <summary className="vs-btn" aria-label="View and sound settings"><Icon name="settings" /></summary>
      <div>
        <label>Examples in the list<input {...check('view', 'detailed', 'compact')} /></label>
        <label>Hide Georgian until I point at it<input {...check('hideGeorgian')} /></label>
        <label>Light colours for reading<input {...check('theme', 'light', 'dark')} /></label>
        {speech.supported && (
          <>
            <label>Say each word I open<input {...check('autoPlay')} /></label>
            <label>Accent<select value={prefs.accent} onChange={(e) => set({ accent: e.target.value })}><option value="US">American</option><option value="GB">British</option></select></label>
            <label>Speed<select value={prefs.rate} onChange={(e) => set({ rate: Number(e.target.value) })}><option value={0.7}>Slow</option><option value={0.95}>Normal</option><option value={1.15}>Fast</option></select></label>
          </>
        )}
      </div>
    </details>
  );
}

const chipName = (key, value, collections) => ({
  search: () => `“${value}”`, level: () => value, type: () => TYPES[value], topic: () => topicName(value), state: () => STATES[value], flag: () => FLAGS[value], field: () => FIELDS[value],
  collection: () => collections?.find((c) => c.id === value)?.name ?? 'Collection',
}[key]() ?? value);

export default function VocabularyWordsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const [params, setParams] = useSearchParams();
  const { overview, refresh, notify, say } = useStudio();
  const [prefs] = usePrefs();
  const [railShown, setRailShown] = useState(false);
  const [selection, setSelection] = useState(null); // a Set while choosing several words
  const [dialog, setDialog] = useState(null);
  const lastPicked = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);

  const filterKey = filterParams(params).toString();
  const filter = useMemo(() => new URLSearchParams(filterKey), [filterKey]);
  const library = useLibrary(filterKey, id);
  const { total, itemAt, indexOf, patch } = library;
  const search = filter.get('search') ?? '';
  const active = FILTER_KEYS.flatMap((key) => filter.getAll(key).map((value) => [key, value]));
  const sort = filter.get('sort') ?? (search ? 'Relevance' : 'Alphabetical');

  // ---- Address ----
  const go = useCallback((next, { replace = false } = {}) => { setRailShown(false); navigate({ pathname: HOME, search: next.toString() }, { replace }); }, [navigate]);
  const toggle = (key, value, single = false) => {
    const next = new URLSearchParams(filter);
    const values = next.getAll(key);
    next.delete(key);
    (values.includes(value) ? values.filter((v) => v !== value) : single ? [value] : [...values, value]).forEach((v) => next.append(key, v));
    navigate({ pathname: HOME, search: next.toString() });
  };
  const onSearch = useCallback((text) => {
    const next = new URLSearchParams(filterKey);
    const before = next.get('search');
    if (text) next.set('search', text); else next.delete('search');
    if (!before !== !text) next.delete('sort');
    go(next, { replace: !!before }); // one step back leaves the search, not one letter of it
  }, [filterKey, go]);
  const openWord = useCallback((wordId) => navigate({ pathname: `${HOME}/${wordId}`, search: filterKey }, { replace: !!id }), [navigate, filterKey, id]);
  const closeWord = useCallback(() => navigate({ pathname: HOME, search: filterKey }), [navigate, filterKey]);

  // ---- Changes ----
  const mark = useCallback(async (word, kind, on) => {
    const change = kind === 'Saved' ? { isSaved: on } : { isMarkedDifficult: on, isDifficult: on || word.isDifficult };
    const before = { isSaved: word.isSaved, isMarkedDifficult: word.isMarkedDifficult, isDifficult: word.isDifficult };
    patch([word.id], change);
    try { await markWord(word.id, kind, on); refresh(); } catch (err) { patch([word.id], before); notify(messageOf(err, 'That wasn’t saved. Please try again.')); }
  }, [patch, refresh, notify]);
  const study = useCallback(async (words) => {
    try {
      const updated = await studyWords(words.map((w) => w.id ?? w));
      const byId = new Map(updated.map((w) => [w.id, w]));
      patch([...byId.keys()], (item) => byId.get(item.id));
      refresh();
      notify(updated.length === 1 ? `${updated[0].displayWord} is in My Words` : `${updated.length} words are in My Words`);
      return updated;
    } catch (err) { notify(messageOf(err, 'That wasn’t saved. Please try again.')); return []; }
  }, [patch, refresh, notify]);

  const pick = useCallback((wordId, isRange) => {
    const from = isRange && lastPicked.current ? indexOf(lastPicked.current) : -1;
    const to = indexOf(wordId);
    lastPicked.current = wordId;
    setSelection((old) => {
      const next = new Set(old);
      if (from >= 0 && to >= 0) for (let i = Math.min(from, to); i <= Math.max(from, to); i += 1) { const w = itemAt(i); if (w) next.add(w.id); }
      else if (next.has(wordId)) next.delete(wordId); else next.add(wordId);
      return next;
    });
  }, [indexOf, itemAt]);
  const actions = useMemo(() => ({ open: (w) => openWord(w.id), mark, study, pick }), [openWord, mark, study, pick]);

  const onLoaded = useCallback((wordId, item) => patch([wordId], { ...item, id: wordId }), [patch]);

  // ---- Moving through the list ----
  const index = id ? indexOf(id) : -1;
  const previous = index > 0 ? itemAt(index - 1) : null;
  const next = index >= 0 ? itemAt(index + 1) : null;
  const { showRange } = library;
  useEffect(() => { if (index >= 0) showRange(Math.max(0, index - 1), Math.min(total, index + 2)); }, [index, total, showRange]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea, select, dialog')) return;
      const word = index >= 0 ? itemAt(index) : null;
      const move = { ArrowDown: next ?? (!id && itemAt(0)), ArrowUp: previous, ArrowRight: id && next, ArrowLeft: id && previous }[e.key];
      const run = move ? () => openWord(move.id)
        : e.key === '/' ? () => searchRef.current?.focus()
        : e.key === 'Escape' && (id || selection) ? () => (id ? closeWord() : setSelection(null))
        : e.key === '?' ? () => setDialog('keys')
        : word && { p: () => say(word.displayWord), s: () => mark(word, 'Saved', !word.isSaved), d: () => mark(word, 'Difficult', !word.isMarkedDifficult), a: () => word.state === 'Unseen' && study([word]) }[e.key.toLowerCase()];
      if (run) { e.preventDefault(); run(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, id, next, previous, itemAt, openWord, closeWord, mark, study, say, selection]);

  // ---- Whole results ----
  const picked = selection ? [...selection] : [];
  const practise = () => (selection
    ? navigate(`${HOME}/practice?mode=Selected`, { state: { wordIds: picked } })
    : navigate(`${HOME}/practice?${filter}`));
  const collectResult = async () => {
    try { setDialog({ ids: await getLibraryIds(filter), all: true }); } catch (err) { notify(messageOf(err, 'The words could not be loaded. Please try again.')); }
  };
  const listen = () => {
    const words = picked.map((wordId) => itemAt(indexOf(wordId))).filter(Boolean);
    say(words.flatMap((w) => [{ text: w.displayWord }, ...(w.exampleText ? [{ text: w.exampleText }] : [])]));
  };

  const isHome = active.length === 0 && !filter.get('sort') && !selection;

  return (
    <div className="vs-body">
      <Rail params={filter} facets={library.facets} isShown={railShown} onView={(query) => go(new URLSearchParams(query))} onToggle={toggle} />
      {railShown && <button type="button" className="vs-shade" aria-label="Close filters" onClick={() => setRailShown(false)} />}

      <div className="vs-main">
        <div className="vs-tools">
          <div className="vs-row">
            <SearchBox value={search} items={library.pages[1] ?? []} isStale={library.isStale} onSearch={onSearch} onOpen={(w) => openWord(w.id)} inputRef={searchRef} />
            <button type="button" className={`vs-btn vs-narrow${active.length > (search ? 1 : 0) ? ' is-on' : ''}`} onClick={() => setRailShown(true)}><Icon name="filter" />Filters{active.length > (search ? 1 : 0) ? ` (${active.length - (search ? 1 : 0)})` : ''}</button>
            <select aria-label="Sort" value={sort} onChange={(e) => { const p = new URLSearchParams(filter); p.set('sort', e.target.value); go(p); }}>
              {Object.entries(SORTS).filter(([s]) => s !== 'Relevance' || search).map(([s, label]) => <option key={s} value={s}>{label}</option>)}
            </select>
            <ViewMenu />
          </div>
          <div className="vs-row">
            <span className="vs-muted" role="status">{library.key === null ? 'Loading…' : plural(total, 'word')}</span>
            {active.filter(([key]) => key !== 'search').map(([key, value]) => (
              <button key={key + value} type="button" className="vs-chip is-on" aria-label={`Remove filter ${chipName(key, value, overview?.collections)}`} onClick={() => toggle(key, value)}>{chipName(key, value, overview?.collections)} ×</button>
            ))}
            {active.length > 0 && <button type="button" className="vs-btn is-plain" onClick={() => go(new URLSearchParams())}>Clear all</button>}
            <span className="vs-grow" />
            {!isHome && total > 0 && !selection && <button type="button" className="vs-btn" onClick={practise}><Icon name="play" />Practise these</button>}
            {!isHome && total > 0 && !selection && <button type="button" className="vs-btn is-plain vs-wide" onClick={collectResult}>Add to collection</button>}
            <button type="button" className={`vs-btn${selection ? ' is-on' : ' is-plain'}`} onClick={() => setSelection(selection ? null : new Set())}>{selection ? 'Stop selecting' : 'Select'}</button>
            <button type="button" className="vs-btn is-plain" onClick={() => setDialog('own')}><Icon name="plus" />Add word</button>
            <button type="button" className="vs-btn is-plain vs-wide" aria-label="Keyboard shortcuts" title="Keyboard shortcuts" onClick={() => setDialog('keys')}>?</button>
          </div>
          {library.didYouMean && !library.isStale && (
            <p className="vs-muted">Nothing spelled “{search}”. Did you mean <button type="button" className="vs-chip is-on" onClick={() => onSearch(library.didYouMean)}>{library.didYouMean}</button></p>
          )}
        </div>
        {isHome && <Today />}

        {library.error && (library.key === null || library.isStale)
          ? <LoadError message="The words could not be loaded. The server may still be waking up." onRetry={() => library.reload(id)} />
          : !library.isStale && total === 0
            ? (
              <div className="vs-empty">
                <h2 className="vs-h2">No words here</h2>
                <p className="vs-muted">{filter.has('collection') && active.length === 1 ? 'This collection is empty. Open any word and choose Collections to add it.' : search ? 'Try another spelling or fewer filters, or add the word yourself.' : 'No word fits all of these filters.'}</p>
                <div className="vs-row">
                  {active.length > 0 && <button type="button" className="vs-btn" onClick={() => go(new URLSearchParams())}>Show all words</button>}
                  {search && <button type="button" className="vs-btn is-primary" onClick={() => setDialog('own')}>Add “{search}”</button>}
                </div>
              </div>
            )
            : <WordList library={library} search={search} view={prefs.view} openId={id} selection={selection} actions={actions} keepPlace={navigationType === 'POP'} listRef={listRef} />}

        {selection && (
          <div className="vs-bulk">
            <strong>{plural(picked.length, 'word')}</strong>
            <span className="vs-grow" />
            <button type="button" className="vs-btn is-primary" disabled={!picked.length || picked.length > 50} title={picked.length > 50 ? 'Up to 50 at a time' : undefined} onClick={practise}>Practise</button>
            <button type="button" className="vs-btn" disabled={!picked.length || picked.length > MAX_PICKED} onClick={() => study(picked).then(() => setSelection(null))}>Add to My Words</button>
            <button type="button" className="vs-btn" disabled={!picked.length} onClick={() => setDialog({ ids: picked })}>Add to collection</button>
            <button type="button" className="vs-btn" disabled={!picked.length} onClick={listen}>Listen</button>
          </div>
        )}
      </div>

      {id && (
        <WordPanel
          id={id} listed={index >= 0 ? itemAt(index) : null} position={index} total={total} search={search}
          onPrevious={previous && (() => openWord(previous.id))} onNext={next && (() => openWord(next.id))} onClose={closeWord} onOpenWord={openWord} actions={actions}
          onLoaded={onLoaded} onListChanged={() => library.reload()}
        />
      )}

      {dialog?.ids && <CollectionDialog title={`Add ${plural(dialog.ids.length, 'word')}${dialog.all && total > dialog.ids.length ? ` (the first of ${total.toLocaleString('en')})` : ''}`} wordIds={dialog.ids} onClose={() => { setDialog(null); setSelection(null); }} />}
      {dialog === 'own' && <OwnWordDialog text={total === 0 ? search : ''} onClose={() => setDialog(null)} onOpen={(w) => { setDialog(null); openWord(w.id); }} onSaved={(w) => { setDialog(null); notify(`${w.displayWord} is in My Words`); refresh(); library.reload(); openWord(w.id); }} />}
      {dialog === 'keys' && <Dialog title="Keyboard shortcuts" onClose={() => setDialog(null)}><table className="vs-table"><tbody>{KEYS.map(([k, what]) => <tr key={k}><td><kbd>{k}</kbd></td><td>{what}</td></tr>)}</tbody></table></Dialog>}
    </div>
  );
}
