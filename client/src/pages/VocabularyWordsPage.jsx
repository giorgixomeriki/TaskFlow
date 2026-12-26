import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import { CollectionDialog, Dialog, OwnWordDialog } from '../components/vocab/Dialogs';
import Icon, { IconButton } from '../components/vocab/Icon';
import Rail from '../components/vocab/Rail';
import SearchBox from '../components/vocab/SearchBox';
import useLibrary from '../components/vocab/useLibrary';
import { isFresh, running } from '../components/vocab/learnStores';
import PlanDialog from '../components/vocab/PlanDialog';
import { onDay } from '../components/vocab/plan';
import useMenu from '../components/vocab/useMenu';
import { usePrefs } from '../components/vocab/usePrefs';
import { useStudio } from '../components/vocab/VocabularyStudio';
import WordList from '../components/vocab/WordList';
import { preview } from '../components/vocab/outbox';
import WordPanel from '../components/vocab/WordPanel';
import { FIELDS, FLAGS, SORTS, STAGE_NAMES, STATES, STATUSES, STATUS_KEYS, STATUS_ORDER, TYPES, messageOf, plural, shortGeorgian, topicName } from '../components/vocab/words';
import { FILTER_KEYS, MAX_COLLECTION, changeCollectionWords, filterParams, getLibraryIds } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const CONFIRM_FROM = 200;
const MAX_PRACTICE = 50;
const KEYS = [['/', 'Search'], ['↑ ↓', 'Previous or next word in the list'], ['← →', 'Previous or next word when one is open'], ['Enter', 'Open the first word'], ['P', 'Say the word'], ['1 to 5', 'Known, familiar, learning, difficult, unknown'], ['0', 'Not assessed'], ['A', 'Add to or remove from My Words'], ['S', 'Save'], ['D', 'Mark as difficult'], ['U', 'Undo the last change'], ['Esc', 'Close the word']];

function Today() {
  const navigate = useNavigate();
  const { overview } = useStudio();
  const [prefs] = usePrefs();
  const started = running.use();
  if (!overview) return null;
  const { due, difficult, notAssessed, plan } = overview;
  const isPlanned = plan.studied < plan.planned;
  const day = isFresh(started.day) ? started.day : null;
  const start = (query) => navigate(`${HOME}/practice?${query}&start=1`);
  return (
    <div className="vs-today">
      {isPlanned && <button type="button" className="is-main" onClick={() => navigate(`${HOME}/planner`)}><strong>Today’s words</strong><span>{plan.studied} of {plan.planned} studied</span></button>}
      <button type="button" className={isPlanned ? '' : 'is-main'} onClick={() => navigate(`${HOME}/today?start=1`)}><strong>{day ? 'Continue today’s session' : 'Start today’s session'}</strong><span>{day ? `${day.progress?.at ?? 0} of ${day.progress?.queue.length ?? day.questions.length} done` : `${prefs.minutes} minutes, chosen for you`}</span></button>
      <button type="button" disabled={due === 0} onClick={() => start('mode=Review&size=20')}><strong>{due === 0 ? 'No reviews due' : `Review ${plural(due, 'word')}`}</strong><span>{due === 0 ? 'You’re up to date' : 'Before you forget them'}</span></button>
      {notAssessed > 0 && <button type="button" onClick={() => navigate(`${HOME}/sort`)}><strong>Quick sort</strong><span>{plural(notAssessed, 'word')} not assessed</span></button>}
      {difficult > 0 && <button type="button" onClick={() => start('mode=Difficult&size=10&activity=battle')}><strong>{plural(difficult, 'difficult word')}</strong><span>Take them on</span></button>}
    </div>
  );
}

function SelectionBar({ count, total, onScreen, isWhole, collection, busy, onPickScreen, onPickAll, onClear, onApply, onPlan, planFor, onCollect, onUncollect, onPractise, onListen }) {
  const menu = useMenu();
  const pick = (run) => () => { menu.current.removeAttribute('open'); run(); };
  const none = count === 0 || busy;
  return (
    <div className="vs-bulk">
      <div className="vs-row">
        <strong role="status">{plural(count, 'word')} selected</strong>
        {onScreen > 0 && <button type="button" className="vs-btn is-plain" onClick={onPickScreen}>Select the {onScreen} on screen</button>}
        {!isWhole && <button type="button" className="vs-btn is-plain" disabled={busy} onClick={onPickAll}>Select all {total.toLocaleString('en')}<span className="vs-wide">&nbsp;results</span></button>}
        {count > 0 && <button type="button" className="vs-btn is-plain" onClick={onClear}>Clear</button>}
      </div>
      <div className="vs-row">
        {planFor && <button type="button" className="vs-btn is-primary" disabled={none} onClick={onPlan}>Plan for {planFor}</button>}
        <select aria-label="Mark selected words as" value="" disabled={none} onChange={(e) => onApply({ status: e.target.value }, STATUSES[e.target.value].toLowerCase())}>
          <option value="" disabled>Mark as…</option>
          {[...STATUS_ORDER, 'NotAssessed'].map((s) => <option key={s} value={s}>{STATUSES[s]}</option>)}
        </select>
        <button type="button" className={`vs-btn${planFor ? ' vs-wide' : ' is-primary'}`} disabled={none} onClick={() => onApply({ inMyWords: true }, 'in My Words')}>Add to My Words</button>
        {!planFor && <button type="button" className="vs-btn" disabled={none} onClick={onPlan}>Plan</button>}
        <button type="button" className="vs-btn vs-wide" disabled={none} onClick={() => onApply({ inMyWords: false }, 'not in My Words')}>Remove from My Words</button>
        <details className="vs-menu is-up" ref={menu}>
          <summary className="vs-btn">More</summary>
          <div>
            <button type="button" className="vs-choice vs-narrow" disabled={none} onClick={pick(() => onApply({ inMyWords: false }, 'not in My Words'))}>Remove from My Words</button>
            <button type="button" className="vs-choice" disabled={none || count > MAX_COLLECTION} onClick={pick(onCollect)}>Add to collection</button>
            {collection && <button type="button" className="vs-choice" disabled={none || count > MAX_COLLECTION} onClick={pick(onUncollect)}>Remove from {collection.name}</button>}
            <button type="button" className="vs-choice" disabled={none} onClick={pick(() => onApply({ isPaused: true }, 'paused, if in My Words'))}>Pause reviews</button>
            <button type="button" className="vs-choice" disabled={none} onClick={pick(() => onApply({ isPaused: false }, 'back in review, if in My Words'))}>Resume reviews</button>
            <button type="button" className="vs-choice" disabled={none || count > MAX_PRACTICE} onClick={pick(onPractise)}>Practise{count > MAX_PRACTICE ? ` (up to ${MAX_PRACTICE})` : ''}</button>
            <button type="button" className="vs-choice" disabled={none} onClick={pick(onListen)}>Listen</button>
          </div>
        </details>
      </div>
    </div>
  );
}

function ViewMenu() {
  const [prefs, set] = usePrefs();
  const { speech } = useStudio();
  const ref = useMenu();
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
  search: () => `“${value}”`, level: () => value, type: () => TYPES[value], topic: () => topicName(value), state: () => STATES[value], flag: () => FLAGS[value], field: () => FIELDS[value], status: () => STATUSES[value], stage: () => STAGE_NAMES[value],
  collection: () => collections?.find((c) => c.id === value)?.name ?? 'Collection',
}[key]() ?? value);

export default function VocabularyWordsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const [params, setParams] = useSearchParams();
  const { overview, refresh, notify, say, change, undoLast, watchWords, changePlan, planFor, setPlanFor } = useStudio();
  const [prefs] = usePrefs();
  const [railShown, setRailShown] = useState(false);
  const [selection, setSelection] = useState(() => (planFor ? new Set() : null)); // a Set while choosing several words
  const [dialog, setDialog] = useState(null);
  const [wholeResult, setWholeResult] = useState(null); // the filter whose every result is selected
  const [busy, setBusy] = useState(false);
  const lastPicked = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);

  const filterKey = filterParams(params).toString();
  const filter = useMemo(() => new URLSearchParams(filterKey), [filterKey]);
  const library = useLibrary(filterKey, id);
  const { total, itemAt, indexOf, patch, renew, recount } = library;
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
  /** The rows that can be seen completely. */
  const rowsOnScreen = useCallback(() => {
    const list = listRef.current;
    const height = list?.querySelector('.vs-item')?.offsetHeight;
    return height ? [Math.ceil(list.scrollTop / height), Math.min(total, Math.floor((list.scrollTop + list.clientHeight) / height))] : [0, 0];
  }, [total]);
  // Changes show in place: a word that no longer fits the filter stays until the list is opened again, so nothing jumps and undo is easy.
  useEffect(() => watchWords(({ changes, items, isLarge, settled }) => {
    if (changes) patch(new Map(changes.map((c) => [c.id, c])), preview);
    if (items) patch(new Map(Object.entries(items)), (item, saved) => ({ ...saved, id: item.id, match: item.match }));
    if (isLarge) renew(rowsOnScreen()[0]);
    if (settled) recount();
  }), [watchWords, patch, renew, recount, rowsOnScreen]);

  const save = useCallback((word, isSaved) => change([word], { isSaved }), [change]);
  const setStatus = useCallback((word, status) => { if (status !== word.status) change([word], { status }, `${word.displayWord}: ${STATUSES[status].toLowerCase()}`); }, [change]);
  const setPaused = useCallback((word, isPaused) => change([word], { isPaused }, isPaused ? `Reviews of ${word.displayWord} are paused` : `${word.displayWord} is back in review`), [change]);
  const toggleMine = useCallback((word) => {
    const inMyWords = word.state === 'Unseen';
    change([word], { inMyWords }, inMyWords ? `${word.displayWord} is in My Words` : `${word.displayWord} removed. Its history is kept.`);
  }, [change]);

  const pick = useCallback((wordId, isRange) => {
    const from = isRange && lastPicked.current ? indexOf(lastPicked.current) : -1;
    const to = indexOf(wordId);
    lastPicked.current = wordId;
    setWholeResult(null);
    setSelection((old) => {
      const next = new Set(old);
      if (from >= 0 && to >= 0) for (let i = Math.min(from, to); i <= Math.max(from, to); i += 1) { const w = itemAt(i); if (w) next.add(w.id); }
      else if (next.has(wordId)) next.delete(wordId); else next.add(wordId);
      return next;
    });
  }, [indexOf, itemAt]);
  const actions = useMemo(() => ({ open: (w) => openWord(w.id), save, setStatus, setPaused, toggleMine, pick }), [openWord, save, setStatus, setPaused, toggleMine, pick]);

  const onLoaded = useCallback((wordId, item) => patch(new Map([[wordId, item]]), (_, loaded) => ({ ...loaded, id: wordId })), [patch]);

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
        : e.key === 'Escape' && (id || selection) ? () => (id ? closeWord() : stopSelecting())
        : e.key === '?' ? () => setDialog('keys')
        : e.key.toLowerCase() === 'u' ? undoLast
        : word && STATUS_KEYS[e.key] ? () => setStatus(word, STATUS_KEYS[e.key])
        : word && { p: () => say(word.displayWord), s: () => save(word, !word.isSaved), d: () => setStatus(word, word.status === 'Difficult' ? 'NotAssessed' : 'Difficult'), a: () => toggleMine(word) }[e.key.toLowerCase()];
      if (run) { e.preventDefault(); run(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, id, next, previous, itemAt, openWord, closeWord, save, setStatus, toggleMine, undoLast, say, selection]);

  // ---- Whole results ----
  const picked = selection ? [...selection] : [];
  const isWhole = selection !== null && wholeResult === filterKey;
  const stopSelecting = () => { setSelection(null); setWholeResult(null); setPlanFor(null); };
  // Words chosen one by one can come from several searches. "All results" belongs to one, so another filter ends it.
  useEffect(() => { if (wholeResult !== null && wholeResult !== filterKey) { setSelection(new Set()); setWholeResult(null); } }, [wholeResult, filterKey]);
  const [visibleRows, setVisibleRows] = useState(0);
  useEffect(() => {
    if (!selection) return undefined;
    const count = () => { const [from, to] = rowsOnScreen(); setVisibleRows(Math.max(0, to - from)); };
    count();
    const observer = new ResizeObserver(count);
    if (listRef.current) observer.observe(listRef.current);
    return () => observer.disconnect();
  }, [selection === null, rowsOnScreen, prefs.view]); // eslint-disable-line react-hooks/exhaustive-deps
  const pickScreen = () => {
    const [from, to] = rowsOnScreen();
    const words = Array.from({ length: to - from }, (_, i) => itemAt(from + i)?.id).filter(Boolean);
    setSelection((old) => new Set([...old, ...words]));
  };
  const pickAll = async () => {
    setBusy(true);
    try { setSelection(new Set(await getLibraryIds(filter))); setWholeResult(filterKey); } catch (err) { notify(messageOf(err, 'The words could not be loaded. Please try again.')); } finally { setBusy(false); }
  };
  const apply = (edit, outcome) => {
    const run = () => {
      const loaded = new Map(Object.values(library.pages).flat().map((w) => [w.id, w]));
      change(picked.map((wordId) => loaded.get(wordId) ?? wordId), edit, `${plural(picked.length, 'word')}: ${outcome}`);
      setDialog(null);
      stopSelecting();
    };
    if (picked.length < CONFIRM_FROM) run(); else setDialog({ confirm: `${plural(picked.length, 'word')} will be ${outcome}.`, run });
  };
  const collection = overview?.collections.find((c) => c.id === filter.get('collection') && c.kind === 'Custom');
  const uncollect = async () => {
    const put = async (remove) => { await changeCollectionWords(collection.id, picked, remove); refresh(); library.reload(); };
    try {
      await put(true);
      stopSelecting();
      notify(`${plural(picked.length, 'word')} removed from ${collection.name}`, { label: 'Undo', run: () => put(false).then(() => notify('Undone')).catch(() => notify('That couldn’t be undone. Please try again.')) });
    } catch (err) { notify(messageOf(err, 'That wasn’t saved. Please try again.')); }
  };
  const practise = () => (selection
    ? navigate(`${HOME}/practice?mode=Selected`, { state: { wordIds: picked } })
    : navigate(`${HOME}/practice?${filter}`));
  const collectResult = async () => {
    try { setDialog({ ids: await getLibraryIds(filter, MAX_COLLECTION), all: true }); } catch (err) { notify(messageOf(err, 'The words could not be loaded. Please try again.')); }
  };
  /** Picking for a day that was open in the planner ends there again. */
  const plan = async () => {
    if (!planFor) { setDialog({ plan: picked.map((wordId) => ({ id: wordId })) }); return; }
    setBusy(true);
    const done = await changePlan(picked.map((wordId) => ({ id: wordId, to: planFor })), (n) => `${plural(n, 'word')} planned for ${onDay(planFor, overview.plan.date)}`);
    setBusy(false);
    if (done !== null) navigate(`${HOME}/planner/${planFor}`);
  };
  const listen = () => navigate(`${HOME}/listen`, { state: { wordIds: picked.slice(0, MAX_PRACTICE) } });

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
            {!isHome && total > 0 && !selection && <button type="button" className="vs-btn" onClick={() => navigate(`${HOME}/today?${filter}`)}><Icon name="play" />Study these</button>}
            {!isHome && total > 0 && !selection && <button type="button" className="vs-btn is-plain vs-wide" onClick={practise}>Other practice</button>}
            {!isHome && total > 0 && !selection && <button type="button" className="vs-btn" onClick={() => navigate(`${HOME}/sort?${filter}`)}>Quick sort</button>}
            {!isHome && total > 0 && !selection && <button type="button" className="vs-btn is-plain vs-wide" onClick={collectResult}>Add to collection</button>}
            <button type="button" className={`vs-btn${selection ? ' is-on' : ' is-plain'}`} onClick={() => (selection ? stopSelecting() : setSelection(new Set()))}>{selection ? 'Stop selecting' : 'Select'}</button>
            <button type="button" className={`vs-btn is-plain${selection ? ' vs-wide' : ''}`} onClick={() => setDialog('own')}><Icon name="plus" />Add word</button>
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
          <SelectionBar
            count={picked.length} total={total} onScreen={visibleRows} isWhole={isWhole} collection={collection} busy={busy}
            onPickScreen={pickScreen} onPickAll={pickAll} onClear={() => { setSelection(new Set()); setWholeResult(null); }} onApply={apply} onPlan={plan} planFor={planFor && onDay(planFor, overview?.plan.date)}
            onCollect={() => setDialog({ ids: picked })} onUncollect={uncollect} onPractise={practise} onListen={listen}
          />
        )}
      </div>

      {id && (
        <WordPanel
          id={id} listed={index >= 0 ? itemAt(index) : null} position={index} total={total} search={search}
          onPrevious={previous && (() => openWord(previous.id))} onNext={next && (() => openWord(next.id))} onClose={closeWord} onOpenWord={openWord} actions={actions}
          onLoaded={onLoaded} onListChanged={() => library.reload()}
        />
      )}

      {dialog?.ids && <CollectionDialog title={`Add ${plural(dialog.ids.length, 'word')}${dialog.all && total > dialog.ids.length ? ` (the first of ${total.toLocaleString('en')})` : ''}`} wordIds={dialog.ids} onClose={() => { setDialog(null); stopSelecting(); }} />}
      {dialog?.plan && <PlanDialog words={dialog.plan} title={`Plan ${plural(dialog.plan.length, 'word')}`} onDone={stopSelecting} onClose={() => setDialog(null)} />}
      {dialog?.confirm && (
        <Dialog title="Change all of these?" onClose={() => setDialog(null)}>
          <div className="vs-form"><p>{dialog.confirm} You can undo it straight afterwards.</p><button type="button" className="vs-btn is-primary is-large" onClick={dialog.run}>Change {plural(picked.length, 'word')}</button></div>
        </Dialog>
      )}
      {dialog === 'own' && <OwnWordDialog text={total === 0 ? search : ''} onClose={() => setDialog(null)} onOpen={(w) => { setDialog(null); openWord(w.id); }} onSaved={(w) => { setDialog(null); notify(`${w.displayWord} is in My Words`); refresh(); library.reload(); openWord(w.id); }} />}
      {dialog === 'keys' && <Dialog title="Keyboard shortcuts" onClose={() => setDialog(null)}><table className="vs-table"><tbody>{KEYS.map(([k, what]) => <tr key={k}><td><kbd>{k}</kbd></td><td>{what}</td></tr>)}</tbody></table></Dialog>}
    </div>
  );
}
