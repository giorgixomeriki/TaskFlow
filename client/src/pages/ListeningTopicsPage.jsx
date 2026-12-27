import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CATEGORIES, PROFESSIONAL, findResources, forGrammar } from '../components/listening/listening';
import { Cards } from '../components/listening/Cards';
import { useListening } from '../components/listening/useListening';
import { CATEGORIES as GRAMMAR_CATEGORIES } from '../components/grammar/grammar';
import Icon from '../components/vocab/Icon';
import { topicName } from '../components/vocab/words';
import { getGrammarStudio } from '../services/englishGrammarService';
import { More } from './ListeningExplorePage';

const VIEWS = { subjects: 'Everyday and work', grammar: 'Grammar', words: 'Vocabulary' };
const Tile = ({ to, name, note }) => <Link to={to} className="vs-option"><b>{name}</b><small>{note}</small></Link>;

/** Everything about one topic, with a way to its lesson or its words. */
function One({ title, about, back, children }) {
  return <div className="vs-stack"><Link to={back} className="vs-muted vs-under">All topics</Link><div className="vs-row"><h1 className="vs-title vs-grow">{title}</h1>{about}</div>{children}</div>;
}

export default function ListeningTopicsPage() {
  const { resources, itemOf, level } = useListening();
  const [params] = useSearchParams();
  const [topics, setTopics] = useState(null);
  const view = VIEWS[params.get('view')] ? params.get('view') : 'subjects';
  const topic = params.get('topic');
  useEffect(() => { if (view === 'grammar') getGrammarStudio().then((s) => setTopics(s.topics)).catch(() => setTopics([])); }, [view]);
  const link = (v, t) => `?view=${v}${t ? `&topic=${encodeURIComponent(t)}` : ''}`;
  const count = (list) => `${list.length} to hear`;
  const words = [...new Set(resources.flatMap((r) => r.vocabulary))].map((slug) => [slug, resources.filter((r) => r.vocabulary.includes(slug))]).sort((a, b) => b[1].length - a[1].length);
  const nameOf = (slug) => topics?.find((t) => t.slug === slug)?.title ?? topicName(slug);

  if (topic && view === 'subjects' && CATEGORIES[topic]) return <div className="vs-page is-wide"><One title={CATEGORIES[topic]} back={link(view)}><More key={topic} list={findResources(resources, { category: topic }, itemOf, level)} /></One></div>;
  if (topic && view === 'words') {
    return (
      <div className="vs-page is-wide">
        <One title={topicName(topic)} back={link(view)} about={<><Link className="vs-btn" to={`/english/vocabulary?topic=${topic}`}>Its words</Link><Link className="vs-btn" to={`/english/vocabulary/practice?topic=${topic}`}>Practise its words</Link></>}>
          <More key={topic} list={findResources(resources, { topic }, itemOf, level)} />
        </One>
      </div>
    );
  }
  if (topic && view === 'grammar') {
    const { explain, hear, practise } = forGrammar(resources, topic, level);
    return (
      <div className="vs-page is-wide">
        <One title={nameOf(topic)} back={link(view)} about={<Link className="vs-btn" to={`/english/grammar/topics/${topic}`}>Open the grammar lesson</Link>}>
          {[['Explained', explain], ['Heard in use', hear], ['With exercises', practise]].map(([name, list]) => list.length > 0 && <section key={name} className="vs-stack"><h2 className="vs-h2">{name}</h2><Cards list={list} /></section>)}
        </One>
      </div>
    );
  }
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <div className="vs-row"><h1 className="vs-title vs-grow">By topic</h1><div className="vs-segments" role="group" aria-label="Kind of topic">{Object.entries(VIEWS).map(([key, name]) => <Link key={key} to={link(key)} replace className={`ls-seg${view === key ? ' is-on' : ''}`} aria-current={view === key ? 'true' : undefined}>{name}</Link>)}</div></div>
        {view === 'subjects' && [['Everyday English', Object.keys(CATEGORIES).filter((c) => !PROFESSIONAL.includes(c))], ['English for work', PROFESSIONAL]].map(([name, keys]) => (
          <section key={name} className="vs-stack"><h2 className="vs-h2">{name}</h2><div className="vs-choices">{keys.map((c) => <Tile key={c} to={link(view, c)} name={CATEGORIES[c]} note={count(resources.filter((r) => r.category === c))} />)}</div></section>
        ))}
        {view === 'words' && <><p className="vs-muted">The same topics as in the Vocabulary Studio.</p><div className="vs-choices">{words.map(([slug, list]) => <Tile key={slug} to={link(view, slug)} name={topicName(slug)} note={count(list)} />)}</div></>}
        {view === 'grammar' && (topics === null ? <p className="vs-muted">Loading the topics…</p> : topics.length === 0 ? <p>The grammar topics could not be loaded.</p> : Object.entries(GRAMMAR_CATEGORIES).map(([key, name]) => {
          const own = topics.filter((t) => t.category === key);
          return own.length > 0 && <details key={key} className="gs-group" open={own.some((t) => t.level === level)}><summary><h2 className="vs-h2">{name}</h2><span className="vs-muted">{own.length} topics</span></summary><div className="vs-choices ls-topics">{own.map((t) => <Tile key={t.slug} to={link(view, t.slug)} name={t.title} note={`${t.level}, ${count(resources.filter((r) => r.grammar.includes(t.slug)))}`} />)}</div></details>;
        }))}
        {view === 'grammar' && <p className="vs-muted ls-hint"><Icon name="headphones" />Every grammar lesson also has these under Watch and listen.</p>}
      </div>
    </div>
  );
}
