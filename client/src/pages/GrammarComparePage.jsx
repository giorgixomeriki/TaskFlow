import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import StartPractice from '../components/learn/StartPractice';
import { ComparisonExplanation } from '../components/grammar/Explanation';
import { HOME, LEVELS } from '../components/grammar/grammar';
import { useGrammar } from '../components/grammar/GrammarStudio';
import { getGrammarComparisons } from '../services/englishGrammarService';

const LIST = `${HOME}/compare`;
let loaded = null; // the same for everybody, and it only changes with a new version

function Comparison({ comparison }) {
  const { studio, say } = useGrammar();
  const { slug } = comparison;
  const topics = [...new Set(comparison.sides.map((s) => s.topic))].map((s) => studio.topics.find((t) => t.slug === s));
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <Link to={LIST} className="vs-muted vs-under">All comparisons</Link>
        <div><h1 className="vs-title">{comparison.title}</h1><p className="vs-ka" lang="ka">{comparison.titleKa}</p></div>
        <ComparisonExplanation comparison={comparison} say={say} />
        <div className="gs-actions"><StartPractice options={{ mode: 'Compare', minutes: 10, topicSlug: slug }} label={`Practise ${comparison.questions} mixed sentences`} hasActive={!!studio.activeSession} className="vs-btn is-primary is-large" /></div>
        <p>Full topics: {topics.map((t, i) => <span key={t.slug}>{i > 0 && ', '}<Link className="vs-under" to={`${HOME}/topics/${t.slug}`}>{t.title}</Link></span>)}</p>
      </div>
    </div>
  );
}

/** The list stays below an open comparison, so it is where it was on the way back. */
export default function GrammarComparePage() {
  const { slug } = useParams();
  const [list, setList] = useState(loaded);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => { setFailed(false); getGrammarComparisons().then((l) => { loaded = l; setList(l); }).catch(() => setFailed(true)); }, []);
  useEffect(() => { if (!loaded) load(); }, [load]);
  if (!list) return <div className="vs-page">{failed ? <LoadError message="The comparisons could not be loaded." onRetry={load} /> : <LoadingSpinner />}</div>;

  const comparison = list.find((c) => c.slug === slug);
  return (
    <>
    <div className="vs-page is-wide" inert={comparison ? '' : undefined}>
      <div className="vs-stack">
        <div><h1 className="vs-title">Easy to confuse</h1><p className="vs-muted">Side by side, then mixed exercises where you have to decide.</p></div>
        {Object.keys(LEVELS).filter((level) => list.some((c) => c.level === level)).map((level) => (
          <section key={level}><h2 className="vs-h2">{level} {LEVELS[level]}</h2>
            <div className="vs-choices gs-gap">{list.filter((c) => c.level === level).map((c) => <Link key={c.slug} to={`${LIST}/${c.slug}`} className="vs-option"><b>{c.title}</b><small lang="ka">{c.titleKa}</small></Link>)}</div>
          </section>
        ))}
      </div>
    </div>
    {comparison && <div className="gs-over"><Comparison key={slug} comparison={comparison} /></div>}
    </>
  );
}
