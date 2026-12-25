import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import Highlight from '../components/vocab/Highlight';
import { IconButton } from '../components/vocab/Icon';
import QuickPlay from '../components/vocab/QuickPlay';
import { compareQuestions } from '../components/vocab/sessions';
import useWordContent from '../components/vocab/useWordContent';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { TYPES, shortGeorgian, shuffle } from '../components/vocab/words';
import { getComparisons } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const LIST = `${HOME}/explore/compare`;
const listed = (words, last) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} ${last} ${words.at(-1)}` : words[0]);
const nameOf = (c) => listed(c.words.map((w) => w.text), 'or');

function Comparison({ comparison, itemOf, onAdd }) {
  const navigate = useNavigate();
  const { say } = useStudio();
  const [playing, setPlaying] = useState(false);
  const items = comparison.words.map(itemOf).filter(Boolean);
  const unseen = items.filter((i) => i.state === 'Unseen');
  if (playing) return <QuickPlay name={nameOf(comparison)} make={() => compareQuestions(comparison)} onClose={() => setPlaying(false)} doneLabel="Back to the explanation" />;
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <Link to={LIST} className="vs-muted vs-under">All comparisons</Link>
        <h1 className="vs-title" lang="en">{nameOf(comparison)}</h1>
        <div className="vs-compare">
          {comparison.words.map((w) => (
            <section key={w.text} className="vs-card vs-stack">
              <div className="vs-row"><h2 className="vs-h2 vs-grow" lang="en">{w.text} <span className="vs-muted">{TYPES[w.type].toLowerCase()}</span></h2><IconButton icon="sound" label={`Listen to ${w.text}`} onClick={() => say([{ text: w.text }, ...w.examples.map((text) => ({ text }))])} /></div>
              {itemOf(w) && <p lang="ka">{shortGeorgian(itemOf(w).georgian)}</p>}
              <p>{w.use}</p>
              {w.examples.map((e) => <p key={e} className="vs-muted" lang="en"><Highlight text={e} search={w.text} /></p>)}
            </section>
          ))}
        </div>
        <p>{comparison.rule}</p>
        <div><p lang="ka">{comparison.georgian}</p><p className="vs-muted">This Georgian explanation hasn’t been checked by a native speaker yet.</p></div>
        <div className="vs-row">
          <button type="button" className="vs-btn is-primary is-large" onClick={() => setPlaying(true)}>Try {comparison.questions.length} sentences</button>
          {unseen.length > 0 && <button type="button" className="vs-btn is-large" onClick={() => onAdd(unseen)}>Add {unseen.length > 2 ? `all ${unseen.length}` : listed(unseen.map((i) => i.displayWord), 'and')} to My Words</button>}
          {items.length > 0 && <button type="button" className="vs-btn is-plain is-large" onClick={() => navigate(`${HOME}/${items[0].id}`)}>Open {items[0].displayWord}</button>}
        </div>
      </div>
    </div>
  );
}

export default function WordComparisonsPage() {
  const { key } = useParams();
  const { data, error, reload, add } = useWordContent(getComparisons);
  const [playing, setPlaying] = useState(false);
  if (error) return <div className="vs-page"><LoadError message="The comparisons could not be loaded. The server may still be waking up." onRetry={reload} /></div>;
  if (!data) return <div className="vs-page"><LoadingSpinner /></div>;
  const comparison = data.content.find((c) => c.key === key);
  if (comparison) return <Comparison key={key} comparison={comparison} itemOf={(w) => data.items[`${w.text}|${w.type}`]} onAdd={add} />;
  if (playing) return <QuickPlay name="Easy to confuse" make={() => shuffle(data.content.flatMap(compareQuestions)).slice(0, 12)} onClose={() => setPlaying(false)} doneLabel="Back to the list" />;
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <Link to={`${HOME}/explore`} className="vs-muted vs-under">Explore</Link>
        <div className="vs-row"><h1 className="vs-title vs-grow">Easy to confuse</h1><button type="button" className="vs-btn is-primary" onClick={() => setPlaying(true)}>12 mixed questions</button></div>
        <div className="vs-choices">{data.content.map((c) => <Link key={c.key} to={`${LIST}/${c.key}`} className="vs-option"><b lang="en">{nameOf(c)}</b></Link>)}</div>
      </div>
    </div>
  );
}
