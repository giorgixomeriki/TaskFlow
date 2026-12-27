import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Cards, useOpenLink } from '../components/listening/Cards';
import { DictationLine } from '../components/listening/Exercises';
import { findResources } from '../components/listening/listening';
import { Speed, useListenRate } from '../components/listening/Steps';
import useListenClock from '../components/listening/useListenClock';
import { useListening } from '../components/listening/useListening';
import useNarrator from '../components/listening/useNarrator';
import Icon from '../components/vocab/Icon';
import { usePrefs } from '../components/vocab/usePrefs';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { plural } from '../components/vocab/words';
import { getListeningLesson } from '../services/englishListeningService';

const MODES = {
  questions: ['Understanding', 'Main ideas, details and what is implied, with a result', 'headphones'],
  gaps: ['Missing words', 'Catch the small words that are easy to miss', 'edit'],
  dictation: ['Dictation', 'Write whole sentences', 'sound'],
  shadow: ['Shadowing', 'Speak along and hear yourself', 'play'],
};
const MAX_ROUND = 10;

function Sentence({ entry, lesson, number, onDone, isLast }) {
  const { record } = useListening();
  const [prefs] = usePrefs();
  const narrator = useNarrator(lesson, { rate: useListenRate(), accent: prefs.accent });
  useListenClock(entry.key, narrator.isPlaying);
  const { index, line, activity } = entry;
  // A sentence whose gaps were missed is asked for as a whole: it isn't in the lesson's dictation, so its gaps are filled from what was written.
  const onNext = (graded) => {
    const gap = activity === 'Gaps' ? lesson.gaps[index] : null;
    const answers = gap ? [{ index, text: gap.words.map((w) => (graded.isCorrect || ` ${graded.text.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, ' ')} `.includes(` ${w.toLowerCase()} `) ? w : '')).join('|') }] : [{ index, text: graded.text }];
    record({ key: entry.key, activity, answers });
    onDone(graded.isCorrect);
  };
  return (
    <div className="vs-stack">
      <div className="vs-row"><p className="vs-grow vs-muted">From “{entry.title}”</p><Speed /></div>
      <DictationLine lesson={lesson} index={line} narrator={narrator} number={number} onNext={onNext} nextLabel={isLast ? 'See the result' : 'Next sentence'} />
    </div>
  );
}

function Round({ entries, onClose }) {
  const [at, setAt] = useState(0);
  const [right, setRight] = useState(0);
  if (at === entries.length) return <div className="vs-stack"><h1 className="vs-title">{right} of {entries.length} right</h1><p>{right === entries.length ? 'All of these are off your list.' : 'The ones you missed stay on your list for another day.'}</p><div><button type="button" className="vs-btn is-primary is-large" onClick={onClose}>Done</button></div></div>;
  return (
    <div className="vs-stack">
      <div className="vs-row"><h1 className="vs-h2 vs-grow">Sentences you missed</h1><button type="button" className="vs-btn is-plain" onClick={onClose}>Stop</button></div>
      <div className="vs-bar"><i style={{ width: `${(100 * at) / entries.length}%` }} /></div>
      <Sentence key={at} entry={entries[at].entry} lesson={entries[at].lesson} number={`${at + 1} of ${entries.length}`} isLast={at + 1 === entries.length} onDone={(isRight) => { setRight(right + (isRight ? 1 : 0)); setAt(at + 1); }} />
    </div>
  );
}

function Missed() {
  const { studio, renew } = useListening();
  const { notify } = useStudio();
  const open = useOpenLink();
  const [round, setRound] = useState(null);
  const [busy, setBusy] = useState(false);
  const { missedLines, missedQuestions } = studio;
  const start = useCallback(async () => {
    setBusy(true);
    try {
      const chosen = missedLines.slice(0, MAX_ROUND);
      const lessons = new Map(await Promise.all([...new Set(chosen.map((m) => m.key))].map(async (key) => [key, (await getListeningLesson(key.slice(2))).lesson])));
      setRound(chosen.map((entry) => ({ entry, lesson: lessons.get(entry.key) })));
    } catch { notify('The sentences could not be loaded. Please try again.'); }
    setBusy(false);
  }, [missedLines, notify]);
  if (round) return <section className="vs-card"><Round entries={round} onClose={() => { setRound(null); renew(); }} /></section>;
  if (!missedLines.length && !missedQuestions.length) return <section className="vs-card vs-stack"><h2 className="vs-h2">Your mistakes</h2><p className="vs-muted">Nothing to try again. What you miss in dictations, missing words and questions is collected here.</p></section>;
  const questions = Object.values(missedQuestions.reduce((all, q) => ({ ...all, [q.key]: { key: q.key, title: q.title, n: (all[q.key]?.n ?? 0) + 1 } }), {}));
  return (
    <section className="vs-card vs-stack">
      <h2 className="vs-h2">Your mistakes</h2>
      {missedLines.length > 0 && <div className="vs-row"><p className="vs-grow">{plural(missedLines.length, 'sentence')} you didn’t catch the last time.</p><button type="button" className="vs-btn is-primary" disabled={busy} onClick={start}><Icon name="play" />{busy ? 'Loading…' : `Try ${missedLines.length > MAX_ROUND ? MAX_ROUND : missedLines.length === 1 ? 'it' : 'them'} again`}</button></div>}
      {questions.length > 0 && <ul className="vs-plan-list">{questions.map((q) => <li key={q.key} className="vs-plan-row"><span className="vs-grow"><b lang="en">{q.title}</b> <span className="vs-muted">{plural(q.n, 'question')} missed</span></span><Link className="vs-btn" to={open(q.key, 'questions')}>Answer again</Link></li>)}</ul>}
    </section>
  );
}

export default function ListeningPracticePage() {
  const { resources, itemOf, level } = useListening();
  const [params, setParams] = useSearchParams();
  const mode = MODES[params.get('mode')] ? params.get('mode') : 'questions';
  const lessons = findResources(resources, { kind: 'Lesson' }, itemOf, level);
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <h1 className="vs-title">Practice</h1>
        <Missed />
        <section className="vs-stack">
          <h2 className="vs-h2">Practise one thing</h2>
          <div className="vs-choices">{Object.entries(MODES).map(([key, [name, about]]) => <button key={key} type="button" className={`vs-option${mode === key ? ' is-on' : ''}`} aria-pressed={mode === key} onClick={() => setParams({ mode: key }, { replace: true })}>{name}<small>{about}</small></button>)}</div>
          <p className="vs-muted">Choose a lesson. It opens at this exercise.</p>
          <Cards list={lessons} step={mode} />
        </section>
      </div>
    </div>
  );
}
