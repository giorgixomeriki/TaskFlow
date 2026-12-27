import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import StartPractice from '../components/learn/StartPractice';
import Explanation from '../components/grammar/Explanation';
import { CATEGORIES, DIFFICULTIES, EVIDENCE, HOME, STATUSES, byCategory, byLevel, filterTopics, opinionNote, plainText } from '../components/grammar/grammar';
import { useGrammar } from '../components/grammar/GrammarStudio';
import PlanTopic from '../components/grammar/PlanTopic';
import { topicSheet } from '../components/grammar/sheets';
import TopicDownload from '../components/grammar/TopicDownload';
import WatchListen from '../components/listening/WatchListen';
import Icon, { IconButton } from '../components/vocab/Icon';
import { StatusButtons, StatusSelect } from '../components/vocab/Status';
import { plural } from '../components/vocab/words';
import { shortDay } from '../components/vocab/plan';
import { saveSheetPdf } from '../offline/exports';
import { getGrammarGuide } from '../services/englishGrammarService';

const LIST = `${HOME}/topics`;
export const Evidence = ({ status }) => <span className={`gs-state is-${status}`}>{EVIDENCE[status]}</span>;

function Row({ topic, titles, isNext, number, search }) {
  const { setStatus } = useGrammar();
  const { progress } = topic;
  return (
    <li className={`gs-topic${isNext ? ' is-next' : ''}`}>
      {number && <span className={`gs-number is-${progress.status}`}>{progress.status === 'Strong' ? <Icon name="check" /> : topic.order}</span>}
      <Link to={{ pathname: `${LIST}/${topic.slug}`, search }}>
        <b>{topic.title}</b>
        <span className="vs-ka" lang="ka">{topic.titleKa}</span>
        {(isNext || topic.missing.length > 0) && <span className="vs-muted">{isNext ? 'Your next step' : `Better after ${topic.missing.map((m) => titles[m]).join(' and ')}`}</span>}
        <span className="vs-meta"><span className="vs-level">{topic.level}</span>{topic.isReviewDue && <span className="vs-warn">Review</span>}<Evidence status={progress.status} /></span>
      </Link>
      <StatusSelect word={{ status: topic.self, displayWord: topic.title }} onChange={(s) => setStatus(topic.slug, s)} />
    </li>
  );
}

const Filter = ({ label, value, options, onChange }) => (
  <select aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">{label}</option>{options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>
);

/** A hundred rows are too many to scroll through, so only the part that matters now starts open. */
function Group({ name, topics, isOpen, children }) {
  const practised = topics.filter((t) => t.progress.status !== 'NotStarted').length;
  return (
    <details className="gs-group" open={isOpen}>
      <summary><h2 className="vs-h2">{name}</h2><span className="vs-muted">{plural(topics.length, 'topic')}{practised > 0 && `, ${practised} practised`}</span></summary>
      <ul className="gs-topics">{children}</ul>
    </details>
  );
}

/** The path and the list are the same topics; the filters live in the address, so the back button keeps them. */
function TopicList({ isCovered }) {
  const { studio } = useGrammar();
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(params);
  const input = useRef(null);
  const set = (key, value) => setParams((old) => { const next = new URLSearchParams(old); if (value) next.set(key, value); else next.delete(key); return next; }, { replace: true });
  const view = filters.view === 'categories' ? 'categories' : 'path';
  const { topics } = studio;
  const found = filterTopics(topics, filters);
  const titles = Object.fromEntries(topics.map((t) => [t.slug, t.title]));
  // Decided once: marking a topic as known can move the next step to another level, and the open part must not close meanwhile.
  const [here] = useState(() => topics.find((t) => t.slug === studio.next?.slug)?.level ?? topics[0].level);
  const isFiltered = ['q', 'level', 'category', 'status', 'difficulty', 'review'].some((k) => filters[k]);
  const row = (t, number) => <Row key={t.slug} topic={t} titles={titles} number={number} isNext={!isFiltered && t.slug === studio.next?.slug} search={params.toString()} />;
  useEffect(() => {
    if (isCovered) return undefined;
    const onKey = (e) => { if (e.key === '/' && !e.target.closest('input, textarea, select, dialog')) { e.preventDefault(); input.current.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCovered]);
  return (
    <div className="vs-page" inert={isCovered ? '' : undefined}>
      <div className="vs-stack">
        <div className="vs-row"><h1 className="vs-title vs-grow">Topics</h1>
          <div className="vs-segments" role="group" aria-label="Order">{[['path', 'Learning path'], ['categories', 'By category']].map(([key, name]) => <button key={key} type="button" className={view === key ? 'is-on' : ''} aria-pressed={view === key} onClick={() => set('view', key === 'path' ? '' : key)}>{name}</button>)}</div>
        </div>
        <div className="vs-search">
          <Icon name="search" />
          <input ref={input} type="text" aria-label="Search topics in English or Georgian" placeholder="Search in English or ქართულად" autoComplete="off" autoCapitalize="none" spellCheck="false" enterKeyHint="search" maxLength={80} value={filters.q ?? ''} onChange={(e) => set('q', e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') set('q', ''); }} />
          {filters.q ? <IconButton icon="close" label="Clear search" onClick={() => { set('q', ''); input.current.focus(); }} /> : <kbd aria-hidden="true">/</kbd>}
        </div>
        <div className="gs-filters">
          <Filter label="Any level" value={filters.level} options={[...new Set(topics.map((t) => t.level))].sort().map((l) => [l, l])} onChange={(v) => set('level', v)} />
          <Filter label="Any category" value={filters.category} options={Object.entries(CATEGORIES).filter(([key]) => topics.some((t) => t.category === key))} onChange={(v) => set('category', v)} />
          <Filter label="Any difficulty" value={filters.difficulty} options={Object.entries(DIFFICULTIES)} onChange={(v) => set('difficulty', v)} />
          <select aria-label="Any knowledge" value={filters.status ?? ''} onChange={(e) => set('status', e.target.value)}>
            <option value="">Any knowledge</option>
            <optgroup label="What I say">{Object.entries(STATUSES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</optgroup>
            <optgroup label="What my answers show">{Object.entries(EVIDENCE).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</optgroup>
          </select>
          <button type="button" className={`vs-chip${filters.review ? ' is-on' : ''}`} aria-pressed={!!filters.review} onClick={() => set('review', filters.review ? '' : '1')}>Needs review</button>
          {isFiltered && <button type="button" className="vs-btn is-plain" onClick={() => setParams(view === 'path' ? {} : { view }, { replace: true })}>Clear</button>}
        </div>
        <p className="vs-muted" role="status">{isFiltered ? `${plural(found.length, 'topic')} of ${topics.length}` : view === 'path' ? 'In the order they build on each other. You can open any of them at any time.' : plural(topics.length, 'topic')}</p>
        {found.length === 0 && <div className="vs-empty"><p>No topic fits. Try another word or fewer filters.</p></div>}
        {filters.q
          ? <ul className="gs-topics">{found.map((t) => row(t, true))}</ul>
          : <div key={params.toString()}>{(view === 'path' ? byLevel : byCategory)(found).map((g) => <Group key={g.key} name={g.name} topics={g.topics} isOpen={isFiltered || (view === 'path' && g.key === here)}>{g.topics.map((t) => row(t, view === 'path'))}</Group>)}</div>}
      </div>
    </div>
  );
}

function Standing({ topic }) {
  const { progress } = topic;
  const note = opinionNote(topic);
  return (
    <section className="vs-card vs-stack">
      <div className="vs-row"><h2 className="vs-h2 vs-grow">Your answers</h2><Evidence status={progress.status} /></div>
      <p>{progress.recentTotal ? `${progress.recentCorrect} of your last ${progress.recentTotal} answers were right on the first try.` : 'No answers yet. Reading a topic doesn’t count as knowing it.'}
        {progress.checksHeld > 0 && ` It lasted in ${plural(progress.checksHeld, 'later check')}.`}{progress.nextCheckOn && ` Next check: ${shortDay(progress.nextCheckOn)}.`}</p>
      {note && <p className="vs-warn">{note}</p>}
    </section>
  );
}

function Topic({ slug, onClose }) {
  const { studio, notify, say, setStatus } = useGrammar();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const load = useCallback(() => { setFailed(false); getGrammarGuide(slug).then(setData).catch(() => setFailed(true)); }, [slug]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const topic = studio.topics.find((t) => t.slug === slug);
  const titles = Object.fromEntries(studio.topics.map((t) => [t.slug, t.title]));
  const hasActive = !!studio.activeSession;
  const start = (mode, label, options, isMain) => <StartPractice options={{ mode, minutes: 20, ...options }} label={label} hasActive={hasActive} className={`vs-btn is-large${isMain ? ' is-primary' : ''}`} />;
  const links = (slugs) => slugs.map((s, i) => <span key={s}>{i > 0 && ', '}<Link className="vs-under" to={`${LIST}/${s}`}>{titles[s]}</Link></span>);
  const save = async () => { setSaving(true); try { await saveSheetPdf(`grammar-${slug}`, topicSheet(data, plainText)); } catch { notify('The PDF couldn’t be made. Check the connection and try again.'); } setSaving(false); };

  if (!topic) return <div className="vs-page"><div className="vs-empty"><h1 className="vs-h2">There is no such topic</h1><Link to={LIST} className="vs-btn is-primary">All topics</Link></div></div>;
  return (
    <div className="vs-page">
      <article className="vs-stack">
        <div className="vs-row"><button type="button" className="vs-btn is-plain" onClick={onClose}><Icon name="previous" />All topics</button><span className="vs-grow" /><span className="vs-muted">{topic.level}, {CATEGORIES[topic.category]}, {DIFFICULTIES[topic.difficulty].toLowerCase()}</span></div>
        <div><h1 className="vs-title">{topic.title}</h1><p className="vs-ka" lang="ka">{topic.titleKa}</p></div>
        {topic.missing.length > 0 && <p className="vs-note">This builds on {links(topic.missing)}, which you haven’t practised yet.</p>}
        <div className="gs-actions">
          {start('Topic', 'Practise', { topicSlug: slug }, true)}
          {start('Check', 'Check myself', { topicSlugs: [slug], minutes: 10 })}
          <button type="button" className="vs-btn is-large" onClick={() => setPlanning(true)}>Plan</button>
        </div>
        {failed ? <LoadError message="The explanation could not be loaded." onRetry={load} /> : !data ? <LoadingSpinner /> : (
          <>
            <Explanation lesson={data.lesson} guide={data.guide} say={say} />
            <WatchListen slug={slug} title={topic.title} level={studio.level.low ?? studio.profileLevel ?? topic.level} />
            {data.comparisons.length > 0 && <section><h2 className="vs-h2">Easy to confuse</h2><div className="vs-choices gs-gap">{data.comparisons.map((c) => <Link key={c.slug} to={`${HOME}/compare/${c.slug}`} className="vs-option"><b>{c.title}</b></Link>)}</div></section>}
            <Standing topic={topic} />
            {data.mistakes.length > 0 && (
              <section className="gs-start">
                <div><h2 className="vs-h2">Your mistakes in this topic</h2><ul className="gs-lines">{data.mistakes.slice(0, 5).map((m) => <li key={m.id}><p className="vs-muted">{m.prompt}</p>{m.yourAnswer && <p className="vs-bad">✗ {m.yourAnswer}</p>}<p className="vs-good">✓ {m.correctAnswer}</p>{m.explanation && <p className="vs-muted">{m.explanation}</p>}</li>)}</ul></div>
                <StartPractice options={{ mode: 'Weakness', minutes: 10, topicSlugs: [slug] }} label="Repeat only the difficult ones" hasActive={hasActive} className="vs-btn" />
              </section>
            )}
            <section className="vs-stack"><h2 className="vs-h2">How well do you think you know it?</h2><StatusButtons status={topic.self} onChange={(s) => setStatus(slug, s)} /><p className="vs-muted">Your opinion helps to choose what comes next. Only your answers show mastery.</p></section>
            {data.guide.similar.length > 0 && <p>Related: {links(data.guide.similar)}</p>}
            <div className="gs-actions"><TopicDownload slug={slug} notify={notify} /><button type="button" className="vs-btn" disabled={saving} onClick={save}><Icon name="download" />{saving ? 'Making…' : 'Save as PDF'}</button>{topic.progress.lessons.map((l) => <Link key={l} to={`${HOME}/lessons/${l}`} className="vs-btn is-plain">Earlier lesson</Link>)}</div>
          </>
        )}
      </article>
      {planning && <PlanTopic topic={topic} today={studio.today} onDone={notify} onClose={() => setPlanning(false)} />}
    </div>
  );
}

export default function GrammarTopicsPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const search = params.toString();
  const close = useCallback(() => navigate({ pathname: LIST, search }), [navigate, search]);
  return (
    <>
      <TopicList isCovered={!!slug} />
      {slug && <div className="gs-over"><Topic key={slug} slug={slug} onClose={close} /></div>}
    </>
  );
}
