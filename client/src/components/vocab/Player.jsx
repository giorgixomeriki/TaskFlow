import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ErrorBox from '../ErrorBox';
import { answerWord, markPlanStudied, studyWords } from '../../services/vocabularyStudioService';
import { ACTIVITIES, withoutWord } from './exercises';
import Highlight from './Highlight';
import Icon, { IconButton } from './Icon';
import { pictureOf } from './pictures';
import useKeys from './useKeys';
import useMenu from './useMenu';
import useSwipe from './useSwipe';
import { missedWords } from './learnStores';
import { isLibraryId, updateMissed } from './sessions';
import { usePrefs } from './usePrefs';
import { useStudio } from './VocabularyStudio';
import { messageOf, plain, plural, shortGeorgian, whenText } from './words';

const SPRINT_SECONDS = 60;
const AUTO_NEXT_MS = 550;
const MAX_REPEATS = 2;
const BEST_KEY = 'vocab-sprint-best';
const RATES = [['Again', 'Forgot'], ['Hard', 'Hard'], ['Good', 'Good'], ['Easy', 'Easy']];
const QUICK_RATES = [['Again', 'Forgot'], ['Hard', 'Not sure'], ['Good', 'Knew it']];
const ARROWS = { ArrowLeft: 'Again', ArrowDown: 'Hard', ArrowRight: 'Good' };

function Prompt({ question }) {
  const { say } = useStudio();
  const { ask, prompt, promptLang, georgian, definition, listenOnly } = question;
  return (
    <>
      <p className="vs-muted">{ask}</p>
      {prompt && <div className="vs-row"><p className={`vs-prompt vs-grow${prompt.length > 45 ? ' is-long' : ''}`} lang={promptLang}>{prompt}</p>{question.say && <IconButton icon="sound" label="Listen" onClick={() => say(question.say)} />}</div>}
      {listenOnly && <div className="vs-row"><button type="button" className="vs-btn is-large" onClick={() => say(question.say)}>Listen again</button><button type="button" className="vs-btn is-plain" onClick={() => say(question.say, 0.6)}>Slowly</button></div>}
      {georgian && <p lang="ka">{georgian}</p>}
      {definition && <p className="vs-muted" lang="en">{definition}</p>}
    </>
  );
}

function Picture({ item }) {
  const [{ pictures }] = usePrefs();
  const picture = pictures && pictureOf(item);
  return picture ? <span className="vs-picture" aria-hidden="true">{picture}</span> : null;
}

/** What the learner wrote to remember the word by. */
function OwnNote({ item }) {
  const [{ hideNotes }] = usePrefs();
  const note = item.progress?.personalNote;
  return note && !hideNotes ? <p className="vs-note">{note}</p> : null;
}

function Intro({ question, onDone }) {
  const { say } = useStudio();
  const { item, examples, memoryTip } = question.word;
  const play = useCallback(() => say(question.autoPlay ? [{ text: item.displayWord }, { text: item.displayWord }, ...examples.slice(0, 1).map((e) => ({ text: e.englishText }))] : item.displayWord), [say, question, item, examples]);
  useEffect(() => { play(); }, [question]); // eslint-disable-line react-hooks/exhaustive-deps
  useKeys((key) => (key === 'Enter' || key === 'ArrowRight' ? onDone(null) ?? true : key === 'p' ? play() ?? true : undefined));
  return (
    <>
      <div className="vs-card vs-question">
        <div className="vs-row"><p className="vs-prompt vs-grow" lang="en">{item.displayWord}</p><Picture item={item} /><IconButton icon="sound" label="Listen" onClick={play} /></div>
        {item.ipa && <p className="vs-muted">{item.ipa}</p>}
        <p style={{ fontSize: '1.15rem' }} lang="ka">{shortGeorgian(item.georgian)}</p>
        <p className="vs-muted" lang="en">{item.definition}</p>
        {examples.slice(0, question.examples ?? 2).map((e) => (
          <div key={e.englishText} className="vs-row">
            <div className="vs-grow"><p lang="en"><Highlight text={e.englishText} search={item.displayWord} /></p><p className="vs-muted" lang="ka">{e.georgianTranslation}</p></div>
            <IconButton icon="sound" label="Say this sentence" onClick={() => say(e.englishText)} />
          </div>
        ))}
        {memoryTip && <p className="vs-muted">{memoryTip}</p>}
        <OwnNote item={item} />
      </div>
      {question.autoPlay && <p className="vs-muted">Say it aloud after the voice, then play it again and compare.</p>}
      <button type="button" className="vs-btn is-primary is-large" onClick={() => onDone(null)}>Next</button>
    </>
  );
}

const FRONTS = { en: 'English', ka: 'Georgian', definition: 'Definition' };
const PARTS = { translation: 'Translation', definition: 'Definition', example: 'Example' };

function CardOptions({ hasOwnFront }) {
  const [prefs, set] = usePrefs();
  const menu = useMenu();
  const toggle = (part) => set({ cardHides: prefs.cardHides.includes(part) ? prefs.cardHides.filter((p) => p !== part) : [...prefs.cardHides, part] });
  return (
    <details className="vs-menu vs-card-menu" ref={menu}>
      <summary className="vs-icon" aria-label="Card options" title="Card options"><Icon name="settings" /></summary>
      <div>
        {!hasOwnFront && <label>Front of the card<select value={prefs.cardFront} onChange={(e) => set({ cardFront: e.target.value })}>{Object.entries(FRONTS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>}
        <span className="vs-muted">On the back, hide until I tap:</span>
        {Object.entries(PARTS).map(([part, name]) => <label key={part}>{name}<input type="checkbox" checked={prefs.cardHides.includes(part)} onChange={() => toggle(part)} /></label>)}
        <label>Pictures for things<input type="checkbox" checked={prefs.pictures} onChange={(e) => set({ pictures: e.target.checked })} /></label>
      </div>
    </details>
  );
}

/** Turned with a tap, rated with a swipe, a button or a key. */
function Card({ question, submit, onDone }) {
  const { say } = useStudio();
  const [prefs] = usePrefs();
  const [turned, setTurned] = useState(false);
  const [shown, setShown] = useState([]);
  const [busy, setBusy] = useState(false);
  const { item, examples } = question.word;
  const front = question.front ?? (prefs.cardFront === 'definition' && !item.definition ? 'ka' : prefs.cardFront);
  const rates = question.isQuick ? QUICK_RATES : RATES;
  const turn = () => { if (turned) return; setTurned(true); say(item.displayWord); };
  const rate = async (rating) => {
    if (busy) return;
    setBusy(true);
    const result = question.recall ? await submit({ rating }) : {};
    setBusy(false);
    if (result) onDone(rating !== 'Again', result, rating === 'Hard'); else swipe.reset();
  };
  const swipe = useSwipe({ onTap: turn, onSwipe: (side) => { if (turned) rate(side === 'left' ? 'Again' : 'Good'); else { turn(); swipe.reset(); } } });
  useKeys((key) => {
    if (key === 'p') { say(item.displayWord); return true; }
    if (!turned) return key === ' ' || key === 'Enter' ? turn() ?? true : undefined;
    const rating = ARROWS[key] ?? rates[key - 1]?.[0];
    return rating ? rate(rating) && true : undefined;
  });

  const part = (name, content) => content && (prefs.cardHides.includes(name) && !shown.includes(name)
    ? <button type="button" className="vs-btn vs-hidden-part" onClick={() => setShown([...shown, name])}>{PARTS[name]}</button> : content);
  const english = <p className="vs-prompt" lang="en">{item.displayWord}</p>;
  const georgian = (className) => <p className={className} lang="ka">{shortGeorgian(item.georgian)}</p>;
  const definition = (className) => item.definition && <p className={className} lang="en">{withoutWord(item.definition, turned ? '' : item.displayWord)}</p>;
  return (
    <>
      <div className={`vs-card vs-question vs-flash${turned ? ' is-turned' : ''}`} {...swipe.props}>
        <CardOptions hasOwnFront={!!question.front} />
        {turned && <><span className="vs-swipe is-left vs-bad" aria-hidden="true">Forgot</span><span className="vs-swipe is-right vs-good" aria-hidden="true">{rates[2][1]}</span></>}
        {front === 'en' ? english : front === 'ka' ? georgian('vs-prompt') : definition('vs-prompt is-long')}
        {turned && (
          <>
            {front !== 'en' && <div className="vs-row">{english}<IconButton icon="sound" label="Listen" onClick={() => say(item.displayWord)} /></div>}
            {front !== 'ka' && part('translation', georgian('vs-back'))}
            <Picture item={item} />
            {front !== 'definition' && part('definition', definition('vs-muted'))}
            {part('example', examples[0] && <p lang="en"><Highlight text={examples[0].englishText} search={item.displayWord} /></p>)}
            <OwnNote item={item} />
          </>
        )}
      </div>
      {turned
        ? <div className="vs-rates" style={{ gridTemplateColumns: `repeat(${rates.length}, 1fr)` }}>{rates.map(([rating, label], i) => <button key={rating} type="button" disabled={busy} onClick={() => rate(rating)}>{label}<small className="vs-wide">{i + 1}</small></button>)}</div>
        : <button type="button" className="vs-btn is-primary is-large" onClick={turn}>Show the answer</button>}
      <p className="vs-muted vs-hint"><span className="vs-touch">{turned ? 'Swipe right if you knew it, left if you forgot.' : 'Tap the card to turn it.'}</span><span className="vs-wide">{turned ? '← forgot, ↓ not sure, → knew it' : 'Space turns the card'}, P plays the word</span></p>
    </>
  );
}

function Choose({ question, onAnswer, done, quick, isExam }) {
  const { say } = useStudio();
  const [picked, setPicked] = useState(null);
  const pick = (option) => { if (picked || done) return; setPicked(option); if (!quick && !isExam && question.lang === 'en' && !question.isAboutText) say(question.word.item.displayWord); onAnswer(option === question.right); };
  useKeys((key) => (question.options[key - 1] && !picked ? pick(question.options[key - 1]) ?? true : undefined));
  return (
    <>
      <div className="vs-card vs-question"><Prompt question={question} /></div>
      <div className="vs-answers">
        {question.options.map((option) => (
          <button key={option} type="button" lang={question.lang} disabled={!!picked} onClick={() => pick(option)}
            className={picked ? (option === question.right ? 'is-right' : option === picked ? 'is-wrong' : 'is-done') : ''}>
            {option}{picked && option === question.right ? ' ✓' : picked === option ? ' ✗' : ''}
          </button>
        ))}
      </div>
      {!quick && !picked && <button type="button" className="vs-btn is-plain" style={{ alignSelf: 'flex-start' }} onClick={() => pick('?')}>I don’t know</button>}
    </>
  );
}

function Type({ question, submit, onAnswer, done, isExam }) {
  const { say } = useStudio();
  const [text, setText] = useState('');
  const [hint, setHint] = useState(0);
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  useEffect(() => { input.current?.focus({ preventScroll: true }); if (question.listenOnly || question.isSpoken) say(question.say); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const check = async (response) => {
    if (busy || done) return;
    setBusy(true);
    const right = plain(response) === plain(question.answer);
    const result = question.recall ? await submit({ response, hintUsed: hint > 0 }) : { isCorrect: right };
    setBusy(false);
    if (result) { if (!isExam) say(question.word.item.displayWord); onAnswer(result.isCorrect, result, hint > 0); }
  };
  return (
    <>
      <div className="vs-card vs-question"><Prompt question={question} /></div>
      <form className="vs-stack" onSubmit={(e) => { e.preventDefault(); if (text.trim()) check(text); }}>
        <input ref={input} className="vs-input" style={{ minHeight: 52, fontSize: '1.1rem' }} lang="en" aria-label="Your answer" value={text} onChange={(e) => setText(e.target.value)} readOnly={!!done} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck="false" maxLength={200} />
        {!done && (
          <div className="vs-row">
            <button type="submit" className="vs-btn is-primary is-large" disabled={busy || !text.trim()}>Check</button>
            {!isExam && hint < question.answer.length - 1 && <button type="button" className="vs-btn is-plain" onClick={() => { setHint(hint + 1); input.current?.focus(); }}>{hint ? 'One more letter' : 'Hint'}</button>}
            <button type="button" className="vs-btn is-plain" disabled={busy} onClick={() => check('')}>I don’t know</button>
            {hint > 0 && <span className="vs-muted" lang="en">Starts with “{question.answer.slice(0, hint)}”</span>}
          </div>
        )}
      </form>
    </>
  );
}

function Tiles({ question, onAnswer, done }) {
  const [chosen, setChosen] = useState([]);
  const isLetters = question.join === '';
  const built = chosen.map((i) => question.tiles[i]).join(question.join);
  const toggle = (i) => { if (!done) setChosen((old) => (old.includes(i) ? old.filter((x) => x !== i) : [...old, i])); };
  const check = () => { if (!done && chosen.length === question.tiles.length) onAnswer(plain(built) === plain(question.answer)); };
  useKeys((key) => {
    if (done) return undefined;
    if (key === 'Backspace') { setChosen((old) => old.slice(0, -1)); return true; }
    if (key === 'Enter' && chosen.length === question.tiles.length) { check(); return true; }
    const i = isLetters ? question.tiles.findIndex((t, n) => t.toLowerCase() === key.toLowerCase() && !chosen.includes(n)) : -1;
    if (i >= 0) { toggle(i); return true; }
    return undefined;
  });
  return (
    <>
      <div className="vs-card vs-question"><Prompt question={question} /></div>
      <div className="vs-tiles vs-tray" lang="en" aria-label="Your answer">{chosen.map((i) => <button key={i} type="button" disabled={!!done} onClick={() => toggle(i)}>{question.tiles[i]}</button>)}</div>
      <div className="vs-tiles" lang="en">{question.tiles.map((t, i) => !chosen.includes(i) && <button key={i} type="button" onClick={() => toggle(i)}>{t}</button>)}</div>
      {!done && <div className="vs-row"><button type="button" className="vs-btn is-primary is-large" disabled={chosen.length !== question.tiles.length} onClick={check}>Check</button><button type="button" className="vs-btn is-plain" onClick={() => onAnswer(false)}>Show me</button></div>}
    </>
  );
}

function Write({ question, onDone }) {
  const [text, setText] = useState('');
  const [shown, setShown] = useState(false);
  const { item, examples } = question.word;
  return (
    <>
      <div className="vs-card vs-question">
        <p className="vs-muted">{question.ask}</p>
        <p className="vs-prompt" lang="en">{item.displayWord}</p>
        <p lang="ka">{shortGeorgian(item.georgian)}</p>
      </div>
      <textarea className="vs-input" lang="en" rows={3} aria-label="Your sentence" placeholder="Something true about your own day works best" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
      {shown && <div className="vs-verdict"><strong>Compare with these</strong>{examples.slice(0, 3).map((e) => <p key={e.englishText} lang="en">{e.englishText}</p>)}<p className="vs-muted">Nothing checks your sentence automatically. Look at the word’s place and form.</p></div>}
      <div className="vs-row">
        {shown || examples.length === 0 ? <button type="button" className="vs-btn is-primary is-large" onClick={() => onDone(null)}>Continue</button> : <button type="button" className="vs-btn is-primary is-large" disabled={!text.trim()} onClick={() => setShown(true)}>Compare</button>}
        {!shown && <button type="button" className="vs-btn is-plain" onClick={() => onDone(null)}>Skip</button>}
      </div>
    </>
  );
}

function Match({ question, onDone, onWord }) {
  const [left, setLeft] = useState(null);
  const [right, setRight] = useState(null);
  const [found, setFound] = useState([]);
  const [wrong, setWrong] = useState(null);
  const missed = useRef(new Set());

  const check = (l, r) => {
    if (!l || !r) return;
    setLeft(null);
    setRight(null);
    if (l === r) {
      const now = [...found, l];
      setFound(now);
      onWord(l, !missed.current.has(l));
      if (now.length === question.words.length) setTimeout(() => onDone(null), AUTO_NEXT_MS);
    } else {
      missed.current.add(l);
      setWrong([l, r]);
      setTimeout(() => setWrong(null), AUTO_NEXT_MS);
    }
  };
  const column = (words, side, chosen, set, text, lang) => (
    <div className="vs-answers" style={{ alignContent: 'start' }}>
      {words.map(({ item }) => (
        <button key={item.id} type="button" lang={lang} disabled={found.includes(item.id)} aria-pressed={chosen === item.id}
          className={found.includes(item.id) ? 'is-right is-done' : wrong?.[side] === item.id ? 'is-wrong' : chosen === item.id ? 'is-picked' : ''}
          onClick={() => { set(item.id); if (side === 0) check(item.id, right); else check(left, item.id); }}>{text(item)}</button>
      ))}
    </div>
  );
  return (
    <>
      <p className="vs-muted">Choose a word, then its meaning.</p>
      <div className="vs-answers vs-match">
        {column(question.left, 0, left, setLeft, (i) => i.displayWord, 'en')}
        {column(question.right, 1, right, setRight, (i) => shortGeorgian(i.georgian), 'ka')}
      </div>
    </>
  );
}

const VIEWS = { intro: Intro, card: Card, choose: Choose, type: Type, tiles: Tiles, write: Write, match: Match };

function Verdict({ question, answer, onNext }) {
  const button = useRef(null);
  useEffect(() => { button.current?.focus(); button.current?.scrollIntoView({ block: 'nearest' }); }, []);
  const { isCorrect, result } = answer;
  const { item } = question.word;
  const next = result?.isScheduled ? result.progress?.nextReviewAt : null;
  return (
    <div className={`vs-verdict ${isCorrect ? 'is-good' : 'is-bad'}`} role="status">
      <strong className={isCorrect ? 'vs-good' : 'vs-bad'}>{isCorrect ? 'Right' : result?.isAlmost ? 'Almost: check the spelling' : 'Not this time'}</strong>
      {!isCorrect && <p>The answer is <b lang="en">{question.full ?? question.right ?? question.answer}</b>{question.join === ' ' && <span className="vs-muted">. Another order can also be right.</span>}</p>}
      {question.why && <p>{question.why}</p>}
      {!question.isAboutText && item.georgian && <p><b lang="en">{item.displayWord}</b> <span lang="ka">{shortGeorgian(item.georgian)}</span></p>}
      {!isCorrect && <OwnNote item={item} />}
      {next && <p className="vs-muted">Next review {whenText(next)}</p>}
      <button ref={button} type="button" className="vs-btn is-primary is-large" style={{ alignSelf: 'flex-start', marginTop: 6 }} onClick={onNext}>Continue</button>
    </div>
  );
}

/**
 * Plays a list of questions. Missed ones come back at the end.
 * @param {{
 *   activity?: string, name?: string, seconds?: number, header?: React.ReactNode,
 *   rules?: {once?: boolean, untilRight?: boolean, isExam?: boolean},
 *   saved?: object, onProgress?: (saved: object) => void,
 *   onFinish: (result: {right: Set<string>, missed: Set<string>, unsure: Set<string>, answered: number, correct: number, scheduled: number}) => void
 * }} props `rules`: once: missed questions don't come back; isExam: no help and no verdict before the end. `seconds` limits the whole session. With `onProgress` it can be left and continued from what was given there.
 */
export default function Player({ activity, name: title, seconds, rules = {}, header, questions, saved, onProgress, onFinish, onQuit }) {
  const { endless, untilRight, once, isExam, name } = { ...(ACTIVITIES[activity] ?? { name: title }), ...rules };
  const limit = endless ? SPRINT_SECONDS : seconds;
  const { speech, refresh, sendAnswer = answerWord, markStudied = markPlanStudied } = useStudio();
  const [queue, setQueue] = useState(() => saved?.queue.map((i) => questions[i]) ?? questions);
  const [at, setAt] = useState(saved?.at ?? 0);
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(saved?.secondsLeft ?? limit);
  const tally = useRef(null);
  tally.current ??= { answered: 0, correct: 0, scheduled: 0, firstMissed: 0, ...saved?.tally, results: new Map(saved?.tally.results), unsure: new Set(saved?.tally.unsure) };
  const repeats = useRef(new Map());
  const startedAt = useRef(Date.now());
  const finished = useRef(false);
  const question = queue[at];

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    speech.stop();
    const { results, ...rest } = tally.current;
    const ids = [...results];
    const result = { ...rest, right: new Set(ids.filter(([, ok]) => ok).map(([id]) => id)), missed: new Set(ids.filter(([, ok]) => !ok).map(([id]) => id)) };
    missedWords.set(updateMissed(missedWords.get(), result));
    // Matching and choosing aren't sent one by one, but the day's list counts them as studied.
    const studied = ids.map(([id]) => id).filter(isLibraryId);
    if (studied.length) markStudied(studied.slice(0, 200)).then(refresh).catch(() => {});
    onFinish(result);
  }, [onFinish, speech, refresh, markStudied]);

  useEffect(() => {
    if (!limit) return undefined;
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [limit]);
  useEffect(() => { if (secondsLeft <= 0 || !question) finish(); }, [secondsLeft, question, finish]);

  // An answered question isn't asked again after a reload.
  const isAnswered = !!answer;
  useEffect(() => {
    if (!onProgress || finished.current) return;
    const { results, unsure, ...rest } = tally.current;
    onProgress({ at: isAnswered ? at + 1 : at, queue: queue.map((q) => questions.indexOf(q)), secondsLeft, tally: { ...rest, results: [...results], unsure: [...unsure] } });
  }, [at, queue, isAnswered]); // eslint-disable-line react-hooks/exhaustive-deps

  /** A word missed once stays missed, however the repeat goes. */
  const count = (wordId, isCorrect) => {
    const t = tally.current;
    t.answered += 1;
    if (isCorrect) t.correct += 1;
    t.results.set(wordId, (t.results.get(wordId) ?? true) && isCorrect);
  };
  const next = useCallback((last = queue) => {
    setAnswer(null);
    setError('');
    startedAt.current = Date.now();
    if (at + 1 < last.length) setAt(at + 1); else if (endless) setAt(0); else finish();
  }, [at, queue, endless, finish]);

  const settle = (isCorrect, result, isUnsure) => {
    if (isUnsure) tally.current.unsure.add(question.word.item.id);
    if (isCorrect !== null) {
      count(question.word.item.id, isCorrect);
      if (result?.isScheduled) tally.current.scheduled += 1;
    }
    if (isCorrect !== false || endless || once) return queue;
    const times = repeats.current.get(question) ?? 0;
    if (times === 0 && at < questions.length) tally.current.firstMissed += 1;
    if (!untilRight && times >= MAX_REPEATS) return queue;
    repeats.current.set(question, times + 1);
    const longer = [...queue, question];
    setQueue(longer);
    return longer;
  };
  const onAnswer = (isCorrect, result, isUnsure) => {
    const last = settle(isCorrect, result, isUnsure);
    if (isExam) { next(last); return; }
    setAnswer({ isCorrect, result });
    if (endless) setTimeout(() => next(), AUTO_NEXT_MS);
  };
  const slipped = useRef(null);
  const onWord = (wordId, isCorrect) => {
    count(wordId, isCorrect);
    if (!isCorrect && slipped.current !== question) { slipped.current = question; tally.current.firstMissed += 1; }
  };
  const onDone = (isCorrect, result, isUnsure) => next(settle(isCorrect, result, isUnsure));

  const submit = async (body) => {
    setError('');
    try {
      return await sendAnswer(question.word.item.id, { exercise: question.recall, response: null, rating: null, hintUsed: false, ...body, responseTimeMilliseconds: Date.now() - startedAt.current });
    } catch (err) { setError(messageOf(err, 'Your answer wasn’t saved. Check the connection and try again.')); return null; }
  };

  const beaten = useMemo(() => {
    if (!untilRight) return null;
    const left = new Set(queue.slice(at + (answer?.isCorrect ? 1 : 0)).map((q) => q.word.item.id));
    const all = new Set(questions.map((q) => q.word.item.id));
    return [all.size - left.size, all.size];
  }, [untilRight, queue, at, answer, questions]);

  if (!question) return null;
  const View = VIEWS[question.kind];
  return (
    <div className="vs-play">
      <div>
        <div className="vs-row">
          <IconButton icon="close" label="Stop practising" onClick={tally.current.answered && !onProgress ? finish : onQuit} />
          <div className="vs-grow vs-bar" role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(endless ? (100 * secondsLeft) / SPRINT_SECONDS : (100 * at) / queue.length)}>
            <i style={{ width: `${endless ? (100 * secondsLeft) / SPRINT_SECONDS : (100 * at) / queue.length}%` }} />
          </div>
          <span className="vs-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>{endless ? `${Math.max(0, secondsLeft)} s, ${tally.current.correct} right` : beaten ? `${beaten[0]} of ${beaten[1]} beaten` : `${seconds ? `${Math.floor(secondsLeft / 60)}:${String(Math.max(0, secondsLeft % 60)).padStart(2, '0')}, ` : ''}${at + 1} of ${queue.length}`}</span>
        </div>
        {header}
        {question.stage && <p className="vs-stage-name">{question.stage}</p>}
        <View key={at + (question.word?.item.id ?? '') + repeats.current.size} question={question} submit={submit} onAnswer={onAnswer} onDone={onDone} onWord={onWord} done={answer} quick={endless} isExam={isExam} />
        {error && <ErrorBox message={error} />}
        {answer && !endless && <Verdict question={question} answer={answer} onNext={() => next()} />}
      </div>
    </div>
  );
}

/** What came out of it, and what to do next. */
export function Results({ activity, title, isCheck, isOffline, result, words, againLabel = 'Next words', setupLabel = 'Change activity', children, onAgain, onMissed, onSetup, onOpenWord }) {
  const { notify, refresh, change } = useStudio();
  const [relearning, setRelearning] = useState(false);
  const [added, setAdded] = useState(false);
  const [best] = useState(() => {
    if (activity !== 'sprint') return null;
    const before = Number(localStorage.getItem(BEST_KEY) ?? 0);
    if (result.correct > before) localStorage.setItem(BEST_KEY, result.correct);
    return before;
  });
  const missed = words.filter((w) => result.missed.has(w.item.id));
  const fresh = words.filter((w) => w.item.state === 'Unseen');
  const add = async () => {
    try { await studyWords(fresh.map((w) => w.item.id)); setAdded(true); refresh(); } catch (err) { notify(messageOf(err, 'The words weren’t added. Please try again.')); }
  };
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <h1 className="vs-title">{title ?? (activity === 'sprint' ? `${result.correct} right in a minute` : result.answered === 0 ? 'Done' : missed.length === 0 ? 'All right the first time' : `${result.right.size} of ${result.right.size + result.missed.size} words right the first time`)}</h1>
        {best !== null && <p className="vs-muted">{result.correct > best ? 'Your best so far.' : `Your best is ${best}.`}</p>}
        <p className="vs-muted">{isOffline ? 'Your answers are kept on this device. Review dates change once they have been sent.' : result.scheduled > 0 ? `${result.scheduled} ${result.scheduled === 1 ? 'word has' : 'words have'} a new review date.` : (ACTIVITIES[activity]?.recall ?? true) ? 'None of these words were due, so their review dates stay the same.' : 'This activity doesn’t change review dates.'}</p>
        {children}
        {missed.length > 0 && (
          <section className="vs-card">
            <h2 className="vs-h2">To look at again</h2>
            <table className="vs-table"><tbody>{missed.map(({ item }) => <tr key={item.id}><td lang="en">{onOpenWord ? <button type="button" className="vs-link" onClick={() => onOpenWord(item.id)}>{item.displayWord}</button> : <b>{item.displayWord}</b>}</td><td lang="ka">{shortGeorgian(item.georgian)}</td></tr>)}</tbody></table>
          </section>
        )}
        <div className="vs-row">
          {missed.length > 0 && <button type="button" className="vs-btn is-primary is-large" onClick={() => onMissed(missed.map((w) => w.item.id))}>Practise these again</button>}
          {isCheck && missed.length > 0 && !relearning && <button type="button" className="vs-btn is-large" onClick={() => { setRelearning(true); change(missed.map((w) => w.item), { status: 'Learning', inMyWords: true }, `${plural(missed.length, 'word')} to learn again`); }}>Learn {missed.length === 1 ? 'it' : `these ${missed.length}`} again</button>}
          {!isCheck && !isOffline && !title && fresh.length > 0 && !added && !['learn', 'day'].includes(activity) && fresh.length <= 100 && <button type="button" className="vs-btn is-large" onClick={add}>Add {fresh.length} new to My Words</button>}
          <button type="button" className={`vs-btn is-large${missed.length ? '' : ' is-primary'}`} onClick={onAgain}>{againLabel}</button>
          <button type="button" className="vs-btn is-plain is-large" onClick={onSetup}>{setupLabel}</button>
        </div>
        {added && <p role="status">Added. Their reviews start today.</p>}
      </div>
    </div>
  );
}
