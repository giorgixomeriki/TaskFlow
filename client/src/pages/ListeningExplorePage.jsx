import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Cards } from '../components/listening/Cards';
import { CATEGORIES, KINDS, LENGTHS, LEVELS, findResources } from '../components/listening/listening';
import { useListening } from '../components/listening/useListening';
import Icon, { IconButton } from '../components/vocab/Icon';
import { plural } from '../components/vocab/words';

const PAGE = 24;
const FILTERS = ['level', 'category', 'kind', 'length', 'accent', 'state', 'subtitles'];
const STATES = { new: 'Not started', started: 'Started', done: 'Completed' };
const SORTS = { short: 'Shortest first', long: 'Longest first', easy: 'Easiest first', hard: 'Hardest first' };

const Filter = ({ label, value, options, onChange }) => <select aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">{label}</option>{options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>;

/** A list that grows by a page at a time. */
export function More({ list, reasons }) {
  const [shown, setShown] = useState(PAGE);
  return (
    <>
      <Cards list={list.slice(0, shown)} reasons={reasons} />
      {list.length > shown && <div className="ls-more"><button type="button" className="vs-btn is-large" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, list.length - shown)} more</button></div>}
    </>
  );
}

export default function ListeningExplorePage() {
  const { resources, itemOf, level } = useListening();
  const [params, setParams] = useSearchParams();
  const input = useRef(null);
  const filters = Object.fromEntries(params);
  const set = (key, value) => setParams((old) => { const next = new URLSearchParams(old); if (value) next.set(key, value); else next.delete(key); return next; }, { replace: true });
  const found = findResources(resources, filters, itemOf, level);
  const isFiltered = ['q', ...FILTERS].some((k) => filters[k]);
  const key = ['q', 'sort', ...FILTERS].map((k) => filters[k]).join('|');
  useEffect(() => {
    const onKey = (e) => { if (e.key === '/' && !e.target.closest('input, textarea, select, dialog') && !document.querySelector('.gs-over')) { e.preventDefault(); input.current.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <h1 className="vs-title">Explore</h1>
        <div className="vs-search">
          <Icon name="search" />
          <input ref={input} type="text" aria-label="Search titles, topics and channels" placeholder="Search titles, topics and channels" autoComplete="off" spellCheck="false" enterKeyHint="search" maxLength={80} value={filters.q ?? ''} onChange={(e) => set('q', e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') set('q', ''); }} />
          {filters.q ? <IconButton icon="close" label="Clear search" onClick={() => { set('q', ''); input.current.focus(); }} /> : <kbd aria-hidden="true">/</kbd>}
        </div>
        <div className="gs-filters">
          <Filter label="Any level" value={filters.level} options={LEVELS.map((l) => [l, l])} onChange={(v) => set('level', v)} />
          <Filter label="Any subject" value={filters.category} options={Object.entries(CATEGORIES)} onChange={(v) => set('category', v)} />
          <Filter label="Any kind" value={filters.kind} options={Object.entries(KINDS)} onChange={(v) => set('kind', v)} />
          <Filter label="Any length" value={filters.length} options={Object.entries(LENGTHS).map(([k, [name]]) => [k, name])} onChange={(v) => set('length', v)} />
          <Filter label="Any accent" value={filters.accent} options={['American', 'British', 'Australian'].map((a) => [a, a])} onChange={(v) => set('accent', v)} />
          <Filter label="Any progress" value={filters.state} options={Object.entries(STATES)} onChange={(v) => set('state', v)} />
          <Filter label="Best for my level" value={filters.sort} options={Object.entries(SORTS)} onChange={(v) => set('sort', v)} />
          <button type="button" className={`vs-chip${filters.subtitles ? ' is-on' : ''}`} aria-pressed={!!filters.subtitles} onClick={() => set('subtitles', filters.subtitles ? '' : '1')}>Checked subtitles or text</button>
          {isFiltered && <button type="button" className="vs-btn is-plain" onClick={() => setParams({}, { replace: true })}>Clear</button>}
        </div>
        <p className="vs-muted" role="status">{isFiltered ? `${plural(found.length, 'result')} of ${resources.length}` : `${resources.filter((r) => !r.isLesson).length} videos and ${resources.filter((r) => r.isLesson).length} lessons with exercises`}</p>
        {found.length ? <More key={key} list={found} /> : <div className="vs-empty"><p>Nothing fits. Try another word or fewer filters.</p></div>}
      </div>
    </div>
  );
}
