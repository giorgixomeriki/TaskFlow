import { useState } from 'react';
import { useStudio } from './VocabularyStudio';
import { FIELDS, FLAGS, LEVELS, MULTI_WORD, STATES, TYPES, topicName } from './words';

/** Ready-made filters. Each replaces the whole filter, so one click always leads to the same place. */
const VIEWS = [
  ['All words', '', (o) => o.libraryWords],
  ['My Words', 'flag=InMyWords', (o) => o.myWords],
  ['Due for review', 'flag=Due&sort=NextReview', (o) => o.due],
  ['Difficult', 'flag=Difficult&sort=MostForgotten', (o) => o.difficult],
  ['Saved', 'flag=Saved', (o) => o.collections.find((c) => c.kind === 'Saved')?.words ?? 0],
  ['Mastered', 'state=Mastered'],
  ['Phrasal verbs', 'type=PhrasalVerb'],
  ['Idioms', 'type=Idiom'],
  ['Collocations', 'type=Collocation'],
];

const SHOWN_TOPICS = 8;

function Choice({ label, count, on, onClick }) {
  return (
    <button type="button" className={`vs-choice${on ? ' is-on' : ''}`} aria-pressed={on} onClick={onClick} disabled={!on && count === 0}>
      <span>{label}</span>{count !== undefined && <span className="vs-count">{count.toLocaleString('en')}</span>}
    </button>
  );
}

export default function Rail({ params, facets, isShown, onView, onToggle }) {
  const { overview } = useStudio();
  const [allTopics, setAllTopics] = useState(false);
  const [allTypes, setAllTypes] = useState(false);

  const current = new URLSearchParams(params);
  if (current.get('sort') === 'Alphabetical') current.delete('sort');
  const currentKey = current.toString();
  const has = (key, value) => params.getAll(key).includes(value);
  const countOf = (group, value) => (facets ? facets[group][value] ?? 0 : undefined);

  const topics = Object.entries(facets?.topics ?? {}).sort((a, b) => b[1] - a[1]).map(([slug]) => slug);
  const chosenTopics = params.getAll('topic').filter((t) => !topics.slice(0, SHOWN_TOPICS).includes(t));
  const types = Object.keys(TYPES).filter((t) => allTypes || has('type', t) || ['Noun', 'Verb', 'Adjective', 'Adverb', ...MULTI_WORD].includes(t));
  const custom = overview?.collections.filter((c) => c.kind === 'Custom') ?? [];

  return (
    <aside className={`vs-rail${isShown ? ' is-shown' : ''}`} aria-label="Views and filters">
      <section>
        <h3>Go to</h3>
        {VIEWS.map(([label, query, count]) => <Choice key={label} label={label} count={overview && count ? count(overview) : undefined} on={currentKey === query} onClick={() => onView(query)} />)}
      </section>
      {custom.length > 0 && (
        <section>
          <h3>My collections</h3>
          {custom.map((c) => <Choice key={c.id} label={c.name} count={c.words} on={has('collection', c.id)} onClick={() => onView(has('collection', c.id) ? '' : `collection=${c.id}`)} />)}
        </section>
      )}
      <section>
        <h3>Level</h3>
        <div className="vs-levels">
          {LEVELS.map((l) => (
            <button key={l} type="button" className={has('level', l) ? 'is-on' : ''} aria-pressed={has('level', l)} onClick={() => onToggle('level', l)}>{l}<span className="vs-count">{countOf('levels', l)?.toLocaleString('en') ?? '\u00a0'}</span></button>
          ))}
        </div>
      </section>
      <section>
        <h3>Progress</h3>
        {Object.entries(STATES).map(([s, label]) => <Choice key={s} label={label} count={countOf('states', s)} on={has('state', s)} onClick={() => onToggle('state', s)} />)}
        {['Studied', 'Forgotten', 'RecentlyAdded', 'Own'].map((f) => <Choice key={f} label={FLAGS[f]} count={countOf('flags', f)} on={has('flag', f)} onClick={() => onToggle('flag', f)} />)}
      </section>
      <section>
        <h3>Kind of word</h3>
        {types.map((t) => <Choice key={t} label={TYPES[t]} count={countOf('types', t)} on={has('type', t)} onClick={() => onToggle('type', t)} />)}
        {!allTypes && <button type="button" className="vs-btn is-plain" onClick={() => setAllTypes(true)}>More kinds</button>}
      </section>
      <section>
        <h3>Topic</h3>
        {Object.entries(FIELDS).map(([f, label]) => <Choice key={f} label={label} count={countOf('fields', f)} on={has('field', f)} onClick={() => onToggle('field', f, true)} />)}
        {[...chosenTopics, ...(allTopics ? topics.filter((t) => !chosenTopics.includes(t)) : topics.slice(0, SHOWN_TOPICS))].map((t) => (
          <Choice key={t} label={topicName(t)} count={countOf('topics', t)} on={has('topic', t)} onClick={() => onToggle('topic', t)} />
        ))}
        {topics.length > SHOWN_TOPICS && <button type="button" className="vs-btn is-plain" onClick={() => setAllTopics(!allTopics)}>{allTopics ? 'Fewer topics' : `All ${topics.length} topics`}</button>}
      </section>
    </aside>
  );
}
