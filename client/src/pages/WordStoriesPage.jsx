import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import QuickPlay from '../components/vocab/QuickPlay';
import { ownStory } from '../components/vocab/learnStores';
import { plainStory, storyParts, storyQuestions } from '../components/vocab/sessions';
import useWordContent from '../components/vocab/useWordContent';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { plain, plural, shortGeorgian, shuffle } from '../components/vocab/words';
import { getWordStories, pickPracticeWords } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const LIST = `${HOME}/explore/stories`;
const FRAMES = [
  'Last week something strange happened. … At first I thought … In the end …',
  'My friend asked me for help. … The problem was … So we …',
  'It was my first day at a new job. … Somebody told me … By the evening …',
  'We planned a quiet weekend. … Then … I will never forget …',
];

/** The learner tells it in their own words. Nothing is graded: they compare. */
function Retell({ story, onClose }) {
  const [text, setText] = useState('');
  const [shown, setShown] = useState(false);
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <h1 className="vs-title">Tell the story yourself</h1>
        <p>Say it aloud first, then write a few sentences. Include:</p>
        <ul style={{ paddingLeft: 20 }}>{story.retell.map((r) => <li key={r}>{r}</li>)}</ul>
        <textarea className="vs-input" rows={6} lang="en" aria-label="Your version" value={text} onChange={(e) => setText(e.target.value)} />
        {shown && <div className="vs-verdict"><strong>The original</strong>{story.text.map((p) => <p key={p} lang="en">{plainStory(p)}</p>)}<p className="vs-muted">Your version can be different and still good. Compare the tenses and the words you avoided.</p></div>}
        <div className="vs-row">
          {!shown && <button type="button" className="vs-btn is-primary is-large" disabled={!text.trim()} onClick={() => setShown(true)}>Compare with the original</button>}
          <button type="button" className={`vs-btn is-large${shown ? ' is-primary' : ' is-plain'}`} onClick={onClose}>{shown ? 'Done' : 'Skip'}</button>
        </div>
      </div>
    </div>
  );
}

function Story({ story, items, onAdd }) {
  const navigate = useNavigate();
  const { say, speech } = useStudio();
  const [step, setStep] = useState('read');
  const [target, setTarget] = useState(null);
  const item = target && items[target];
  const words = story.targets.map((t) => items[t]).filter(Boolean);
  if (step === 'play') return <QuickPlay name={story.title} make={() => storyQuestions(story, items)} onClose={() => setStep('retell')} doneLabel="Now tell it yourself" />;
  if (step === 'retell') return <Retell story={story} onClose={() => setStep('read')} />;
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <Link to={LIST} className="vs-muted vs-under">All stories</Link>
        <div className="vs-row">
          <h1 className="vs-title vs-grow">{story.title}</h1>
          <button type="button" className="vs-btn" onClick={() => (speech.speaking ? speech.stop() : say(story.text.map((p) => ({ text: plainStory(p) }))))}>{speech.speaking ? 'Stop' : 'Listen'}</button>
        </div>
        <div className="vs-card vs-story" lang="en">
          {story.text.map((p) => (
            <p key={p}>{storyParts(p).map((part, i) => (part.target
              ? <button key={i} type="button" className={target === part.target ? 'is-on' : ''} onClick={() => { setTarget(part.target); if (!speech.speaking) say(part.text); }}>{part.text}</button>
              : <span key={i}>{part.text}</span>))}</p>
          ))}
        </div>
        {target ? (
          <div className="vs-wordbar" role="status">
            <div className="vs-row">
              <div className="vs-grow"><b lang="en">{target}</b> <span lang="ka">{item ? shortGeorgian(item.georgian) : ''}</span>{item?.definition && <p className="vs-muted" lang="en">{item.definition}</p>}</div>
              {item && (item.state === 'Unseen' ? <button type="button" className="vs-btn" onClick={() => onAdd([item])}>Add to My Words</button> : <span className="vs-muted">In My Words</span>)}
            </div>
          </div>
        ) : <p className="vs-muted">Tap an underlined word for its meaning and sound.</p>}
        <div className="vs-row">
          <button type="button" className="vs-btn is-primary is-large" onClick={() => { speech.stop(); setStep('play'); }}>I’ve read it: questions</button>
          {words.length > 0 && <button type="button" className="vs-btn is-large" onClick={() => navigate(`${HOME}/today?start=1`, { state: { wordIds: words.map((w) => w.id) } })}>Study its words</button>}
        </div>
      </div>
    </div>
  );
}

/** A frame and five of the learner's own words. The text stays on this device. */
function OwnStory() {
  const { notify } = useStudio();
  const saved = ownStory.use();
  const [draft, setDraft] = useState(saved);
  useEffect(() => { setDraft(ownStory.get()); }, [saved === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const begin = async () => {
    const pick = (flags, size) => pickPracticeWords({ mode: 'Random', size, filter: { flags } });
    try {
      const hard = await pick(['Difficult'], 3);
      const mine = await pick(['InMyWords'], 8);
      const words = [...new Map([...hard.words, ...mine.words].map((w) => [w.item.id, { word: w.item.displayWord, georgian: shortGeorgian(w.item.georgian) }])).values()].slice(0, 5);
      if (words.length < 3) { notify('Add at least three words to My Words first.'); return; }
      const next = { words, frame: shuffle(FRAMES)[0], text: '' };
      ownStory.set(next);
      setDraft(next);
    } catch { notify('Your words could not be loaded. Please try again.'); }
  };
  if (!draft) return <div className="vs-row"><p className="vs-grow">Get a beginning and five of your own words, difficult ones first, and write the story yourself.</p><button type="button" className="vs-btn" onClick={begin}>Write my own story</button></div>;
  const text = ` ${plain(draft.text)}`;
  const isUsed = (word) => text.includes(` ${plain(word).split(' ')[0].slice(0, Math.max(3, plain(word).split(' ')[0].length - 1))}`);
  const write = (value) => { const next = { ...draft, text: value }; setDraft(next); ownStory.set(next); };
  return (
    <div className="vs-stack">
      <p className="vs-muted" lang="en">{draft.frame}</p>
      <div className="vs-row">{draft.words.map((w) => <span key={w.word} className={`vs-chip${isUsed(w.word) ? ' is-on' : ''}`} title={w.georgian}><span lang="en">{w.word}</span>{isUsed(w.word) ? ' ✓' : ''}</span>)}</div>
      <textarea className="vs-input" rows={6} lang="en" aria-label="My story" value={draft.text} onChange={(e) => write(e.target.value)} />
      <div className="vs-row"><span className="vs-muted vs-grow">Kept on this device. Nothing checks the grammar.</span><button type="button" className="vs-btn is-plain" onClick={() => { ownStory.set(null); setDraft(null); }}>Delete it</button></div>
    </div>
  );
}

export default function WordStoriesPage() {
  const { key } = useParams();
  const { data, error, reload, add } = useWordContent(getWordStories);
  // Stories with more of the learner's words, and above all the difficult and due ones, come first.
  const stories = useMemo(() => data?.content.map((s) => {
    const items = s.targets.map((t) => data.items[t]).filter(Boolean);
    const mine = items.filter((i) => i.state !== 'Unseen');
    return { ...s, mine: mine.length, weight: mine.length + 2 * items.filter((i) => i.isDue || i.isDifficult).length };
  }).sort((a, b) => b.weight - a.weight), [data]);
  if (error) return <div className="vs-page"><LoadError message="The stories could not be loaded. The server may still be waking up." onRetry={reload} /></div>;
  if (!data) return <div className="vs-page"><LoadingSpinner /></div>;
  const story = stories.find((s) => s.key === key);
  if (story) return <Story key={key} story={story} items={data.items} onAdd={add} />;
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <Link to={`${HOME}/explore`} className="vs-muted vs-under">Explore</Link>
        <h1 className="vs-title">Short stories</h1>
        <div className="vs-grid">
          {stories.map((s) => <Link key={s.key} to={`${LIST}/${s.key}`} className="vs-card vs-tile vs-stage"><h3>{s.title}</h3><span className="vs-muted">{s.level}{s.isProfessional ? ', at work' : ''}. {plural(s.targets.length, 'word')} to notice{s.mine > 0 ? `, ${s.mine} in My Words` : ''}</span></Link>)}
        </div>
        <section className="vs-card vs-stack"><h2 className="vs-h2">Your own story</h2><OwnStory /></section>
        <p className="vs-muted">Longer stories where you choose what happens are under <Link to="/english/stories" className="vs-under">Stories</Link>.</p>
      </div>
    </div>
  );
}
