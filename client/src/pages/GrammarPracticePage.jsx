import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import StartPractice from '../components/learn/StartPractice';
import { HOME, slugsOf } from '../components/grammar/grammar';
import { useGrammar } from '../components/grammar/GrammarStudio';
import { shortDay, weekOf } from '../components/vocab/plan';
import { plural } from '../components/vocab/words';
import { getGrammarPlan } from '../services/englishGrammarService';
import { getMistakes } from '../services/englishLearnService';
import { Continue } from './GrammarOverviewPage';

const SHOWN = 20;

function Mistakes({ topics, hasActive }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState('');
  const [all, setAll] = useState(false);
  const load = useCallback(() => { setFailed(false); getMistakes().then(setData).catch(() => setFailed(true)); }, []);
  useEffect(() => { load(); }, [load]);
  if (failed) return <LoadError message="Your mistakes could not be loaded." onRetry={load} />;
  if (!data) return <LoadingSpinner />;
  const titles = Object.fromEntries(topics.map((t) => [t.slug, t.title]));
  const open = data.mistakes.filter((m) => !m.isMastered && titles[m.topicSlug]);
  const fixed = data.mistakes.filter((m) => m.isMastered && titles[m.topicSlug]).length;
  const inTopic = open.filter((m) => !topic || m.topicSlug === topic);
  const slugs = [...new Set(open.map((m) => m.topicSlug))];
  return (
    <section className="gs-start">
      <div><h2 className="vs-h2">My mistakes</h2><p className="vs-muted">{open.length ? `${plural(open.length, 'grammar mistake')} to fix${fixed ? `, ${fixed} fixed` : ''}. Each comes back until you get it right after a real break, twice.` : fixed ? `All ${fixed} are fixed.` : 'Nothing here yet. What you get wrong is collected here with its explanation.'}</p></div>
      {open.length > 0 && (
        <>
          <div className="gs-filters">
            <select aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">All topics</option>{slugs.map((s) => <option key={s} value={s}>{titles[s]} ({open.filter((m) => m.topicSlug === s).length})</option>)}</select>
            <StartPractice options={{ mode: 'Weakness', minutes: 15, topicSlugs: topic ? [topic] : slugs }} label="Practise only these" hasActive={hasActive} className="vs-btn is-primary" />
          </div>
          <ul className="gs-lines">
            {inTopic.slice(0, all ? undefined : SHOWN).map((m) => (
              <li key={m.id}>
                <p className="vs-muted"><Link className="vs-under" to={`${HOME}/topics/${m.topicSlug}`}>{titles[m.topicSlug]}</Link>{m.occurrences > 1 && `, missed ${m.occurrences} times`}, {m.isDue ? 'due now' : `comes back ${shortDay(m.nextReviewAt.slice(0, 10))}`}</p>
                <p>{m.prompt}</p>{m.yourAnswer && <p className="vs-bad">✗ {m.yourAnswer}</p>}<p className="vs-good">✓ {m.correctAnswer}</p>{m.explanation && <p className="vs-muted">{m.explanation}</p>}
              </li>
            ))}
          </ul>
          {!all && inTopic.length > SHOWN && <button type="button" className="vs-btn" onClick={() => setAll(true)}>Show all {inTopic.length}</button>}
        </>
      )}
    </section>
  );
}

export default function GrammarPracticePage() {
  const { studio } = useGrammar();
  const [week, setWeek] = useState([]);
  const hasActive = !!studio.activeSession;
  useEffect(() => { getGrammarPlan(weekOf(studio.today)[0], studio.today).then((p) => setWeek([...new Set(p.days.flatMap(slugsOf))])).catch(() => {}); }, [studio.today]); // only the weekly exam needs it
  const kinds = [
    ['Mixed practice', 'Eight questions from different topics. You don’t know which rule comes next.', { mode: 'Challenge', minutes: 5 }, true],
    ['Quick check', 'One question from each of 15 topics, without hints.', { mode: 'Check', minutes: 15 }, true],
    ['Weekly exam', week.length ? `New sentences from ${plural(week.length, 'topic')} you practised this week.` : 'Opens once you have practised a topic this week.', { mode: 'Check', minutes: 15, topicSlugs: week }, week.length > 0],
  ];
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <h1 className="vs-title">Practice</h1>
        {studio.activeSession && <div><Continue active={studio.activeSession} /></div>}
        <ul className="gs-lines">{kinds.map(([name, about, options, isOpen]) => <li key={name} className="vs-row"><div className="vs-grow"><strong>{name}</strong><p className="vs-muted">{about}</p></div><StartPractice options={options} label="Start" hasActive={hasActive} disabled={!isOpen} className="vs-btn" /></li>)}</ul>
        <p className="vs-muted">To practise one topic, open it in <Link className="vs-under" to={`${HOME}/topics`}>Topics</Link>. To train a pair, open it in <Link className="vs-under" to={`${HOME}/compare`}>Compare</Link>.</p>
        <Mistakes topics={studio.topics} hasActive={hasActive} />
      </div>
    </div>
  );
}
