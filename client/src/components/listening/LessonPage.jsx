import { useEffect, useState } from 'react';
import Icon, { IconButton } from '../vocab/Icon';
import { usePrefs } from '../vocab/usePrefs';
import { useStudio } from '../vocab/VocabularyStudio';
import { plural } from '../vocab/words';
import { DictationLine, Gaps, Questions, scoreText } from './Exercises';
import { paragraphs, percent } from './listening';
import { Bookmarks, MarkRow, Note, Opinion } from './Marks';
import Recorder from './Recorder';
import { Retell, Speed, StepNav, useListenRate, useRun } from './Steps';
import useListenClock, { useStepTime } from './useListenClock';
import { useListening } from './useListening';
import useNarrator from './useNarrator';
import Words from './Words';

const STEPS = [['words', 'Words'], ['listen', 'Listen'], ['questions', 'Questions'], ['text', 'Text'], ['gaps', 'Gaps'], ['dictation', 'Dictation'], ['shadow', 'Shadow'], ['retell', 'Retell'], ['finish', 'Finish']];

function PlayerBar({ narrator, lesson, isLarge }) {
  const { line, isPlaying, isRecording, isLost, isSupported, play, toggle } = narrator;
  const last = lesson.lines.length - 1;
  if (!isSupported) return <p className="vs-warn" role="alert">This browser can’t read aloud. Open the text in step 4, or use another browser.</p>;
  return (
    <div className={`vs-card ls-player${isLarge ? ' is-large' : ''}`}>
      <div className="ls-buttons">
        <IconButton icon="replay" label="Back one sentence" onClick={() => play(Math.max(0, line - 1))} />
        <button type="button" className="ls-main" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={toggle}><Icon name={isPlaying ? 'pause' : 'play'} /></button>
        <IconButton icon="next" label="Next sentence" onClick={() => play(Math.min(last, line + 1))} />
      </div>
      <input type="range" min={0} max={last} value={line} aria-label="Place in the text" aria-valuetext={`Sentence ${line + 1} of ${last + 1}`} onChange={(e) => play(Number(e.target.value))} />
      <Speed />
      {isLarge && <p className="vs-muted">{isRecording ? `Recording: ${lesson.source}` : isLost ? 'The recording can’t be reached, so your device’s own voice reads the text.' : 'Your device’s own voice reads this. It isn’t a recording of a person.'}</p>}
    </div>
  );
}

/** The whole text. The sentence being spoken is marked; a tap on a word looks it up. */
function Transcript({ lesson, narrator, onWord }) {
  return (
    <div className="ls-text" lang="en">
      {paragraphs(lesson.lines).map((p) => (
        <p key={p.lines[0].index}>
          {p.speaker && <b>{p.speaker}: </b>}
          {p.lines.map((l) => (
            <span key={l.index} className={narrator.line === l.index ? 'is-on' : ''}>
              <button type="button" className="ls-from" aria-label={`Play from: ${l.text.slice(0, 40)}`} onClick={() => narrator.play(l.index)}><Icon name="play" /></button>
              {onWord ? l.text.split(/(\s+)/).map((w, i) => (/\p{L}/u.test(w) ? <span key={i} className="ls-word" role="button" tabIndex={-1} onClick={() => onWord(w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$|[’']s$/gu, ''))}>{w}</span> : w)) : l.text}{' '} {/* eslint-disable-line react/no-array-index-key, jsx-a11y/click-events-have-key-events */}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}

function Shadow({ lesson, narrator, onDone }) {
  const [at, setAt] = useState(0);
  const [isShown, setIsShown] = useState(true);
  const last = lesson.lines.length - 1;
  const go = (next) => { setAt(next); narrator.play(next, next); };
  return (
    <section className="vs-stack">
      <div className="vs-row"><h2 className="vs-h2 vs-grow">Speak like the speaker</h2><Speed /></div>
      <p>Play a sentence and say it right after, or together with it. Copy the rhythm and the stress, not only the words.</p>
      <div className="vs-card vs-stack">
        <span className="vs-muted">Sentence {at + 1} of {last + 1}</span>
        <p className="ls-say" lang="en">{isShown ? lesson.lines[at].text : '…'}</p>
        <div className="gs-actions">
          <IconButton icon="previous" label="Previous sentence" disabled={at === 0} onClick={() => go(at - 1)} />
          <button type="button" className="vs-btn is-primary" onClick={() => narrator.play(at, at)}><Icon name="replay" />Play it</button>
          <IconButton icon="next" label="Next sentence" disabled={at === last} onClick={() => go(at + 1)} />
          <button type="button" className="vs-btn is-plain" onClick={() => setIsShown(!isShown)}>{isShown ? 'Hide the text' : 'Show the text'}</button>
        </div>
      </div>
      <Recorder />
      <div className="gs-actions"><button type="button" className="vs-btn is-primary is-large" onClick={onDone}>Done</button><span className="vs-muted">Eight to ten sentences are enough.</span></div>
    </section>
  );
}

/**
 * @param {{resource: object, lesson: object, words: object[], audio?: ArrayBuffer, firstStep?: string, onClose: () => void, next?: React.ReactNode}} props audio: the downloaded recording
 */
export default function LessonPage({ resource, lesson, words, audio, firstStep, onClose, next }) {
  const { studio, itemOf, record, isOffline } = useListening();
  const { say } = useStudio();
  const [prefs] = usePrefs();
  const rate = useListenRate();
  const narrator = useNarrator(lesson, { audio, rate, accent: prefs.accent });
  const { key } = resource;
  const { run, step, done, go, finish, update, clear } = useRun(key, STEPS, firstStep);
  const [asked, setAsked] = useState(null);
  const item = itemOf(key);
  const played = useListenClock(key, narrator.isPlaying, () => (item.completedAt ? undefined : { Position: String(Math.max(1, narrator.seconds())) }));
  const spent = useStepTime(step, played);
  const graded = run.graded ?? {};
  const score = studio?.scores.find((s) => s.key === key);
  useEffect(() => { narrator.pause(); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const check = (activity, results) => {
    narrator.pause();
    update({ graded: { ...graded, [activity]: results } });
    record({ key, activity, seconds: spent(), answers: results.map(({ index, text }) => ({ index, text: text ?? '' })), changes: activity === 'Questions' ? { Completed: new Date().toISOString(), Position: null } : undefined });
  };
  const again = (activity, field) => update({ graded: { ...graded, [activity]: undefined }, [field]: {} });
  const nextStep = (label) => <div className="gs-actions"><button type="button" className="vs-btn is-primary is-large" onClick={finish}>{label}</button></div>;
  const heard = run.dictation ?? [];

  const content = {
    words: () => (
      <section className="vs-stack">
        <p className="ls-intro">{lesson.intro}</p>
        <h2 className="vs-h2">Words you will hear</h2>
        {isOffline
          ? <ul className="ls-found">{words.map((w) => <li key={w.text}><IconButton icon="sound" label={`Listen to ${w.text}`} onClick={() => say(w.text)} /><span className="vs-grow"><b lang="en">{w.text}</b><span className="vs-muted" lang="en">{w.meaning}</span></span></li>)}</ul>
          : <Words resourceKey={key} title={lesson.title} words={words} />}
        {nextStep('Listen without the text')}
      </section>
    ),
    listen: () => (
      <section className="vs-stack">
        <PlayerBar narrator={narrator} lesson={lesson} isLarge />
        <p>Listen once to the end, without stopping. Don’t try to catch every word: find out who is speaking, what about, and what happens.</p>
        {nextStep('Answer the questions')}
      </section>
    ),
    questions: () => (
      <section className="vs-stack">
        <PlayerBar narrator={narrator} lesson={lesson} />
        <Questions lesson={lesson} chosen={run.chosen ?? {}} onChoose={(i, o) => update({ chosen: { ...run.chosen, [i]: o } })} graded={graded.Questions} onCheck={(r) => check('Questions', r)} onAgain={() => again('Questions', 'chosen')} />
        {graded.Questions && nextStep('Listen again with the text')}
      </section>
    ),
    text: () => (
      <section className="vs-stack">
        <PlayerBar narrator={narrator} lesson={lesson} />
        <p className="vs-muted">{isOffline ? 'Listen again and read along.' : 'Listen again and read along. Tap a word you don’t know to look it up.'}</p>
        <Transcript lesson={lesson} narrator={narrator} onWord={isOffline ? null : (text) => text && setAsked({ text, at: Date.now() })} />
        {asked && <Words resourceKey={key} title={lesson.title} asked={asked} />}
        {lesson.audio && <Bookmarks resource={resource} timeOf={narrator.seconds} onGo={(s) => narrator.play(Math.max(0, lesson.lines.findLastIndex((l) => l.start <= s)))} />}
        {nextStep('Fill in the missing words')}
      </section>
    ),
    gaps: () => (
      <section className="vs-stack">
        <div className="vs-row"><p className="vs-grow">Play each sentence and write the missing words.</p><Speed /></div>
        <Gaps lesson={lesson} narrator={narrator} given={run.given ?? {}} onGive={(k, v) => update({ given: { ...run.given, [k]: v } })} graded={graded.Gaps} onCheck={(r) => check('Gaps', r)} onAgain={() => again('Gaps', 'given')} />
        {graded.Gaps && nextStep('Write whole sentences')}
      </section>
    ),
    dictation: () => (
      <section className="vs-stack">
        <div className="vs-row"><h2 className="vs-h2 vs-grow">Dictation</h2><Speed /></div>
        {graded.Dictation
          ? <><strong role="status">{scoreText(graded.Dictation)}</strong><ul className="gs-lines" lang="en">{graded.Dictation.map((g) => <li key={g.index}><p>{lesson.lines[g.index].text}</p>{!g.isCorrect && g.text && <p className="vs-bad">You wrote: {g.text}</p>}</li>)}</ul><div className="gs-actions"><button type="button" className="vs-btn is-primary is-large" onClick={finish}>Practise speaking</button><button type="button" className="vs-btn" onClick={() => update({ dictation: [], graded: { ...graded, Dictation: undefined } })}>Try again</button></div></>
          : (
            <DictationLine
              key={heard.length} lesson={lesson} index={lesson.dictation[heard.length]} narrator={narrator} number={`${heard.length + 1} of ${lesson.dictation.length}`} nextLabel={heard.length + 1 === lesson.dictation.length ? 'See the result' : 'Next sentence'}
              onNext={(g) => { const all = [...heard, g]; if (all.length === lesson.dictation.length) check('Dictation', all); update({ dictation: all }); }}
            />
          )}
      </section>
    ),
    shadow: () => <><Shadow lesson={lesson} narrator={narrator} onDone={() => { narrator.pause(); record({ key, activity: 'Shadow', seconds: spent() }); finish(); }} /></>,
    retell: () => (
      <Retell resource={resource} prompts={lesson.retell} text={run.retell ?? ''} onText={(retell) => update({ retell })} onDone={() => { record({ key, activity: 'Retell', seconds: spent() }); finish(); }}>
        {paragraphs(lesson.lines).map((p) => <p key={p.lines[0].index} lang="en">{p.speaker && <b>{p.speaker}: </b>}{p.lines.map((l) => l.text).join(' ')}</p>)}
      </Retell>
    ),
    finish: () => (
      <section className="vs-stack">
        <h2 className="vs-h2">What your answers show</h2>
        <dl className="ls-results">
          {[['Questions', 'Understanding', 'questions'], ['Gaps', 'Missing words', 'gaps'], ['Dictation', 'Dictation', 'dictation']].map(([activity, name, at]) => <div key={activity}><dt>{name}</dt><dd>{graded[activity] ? <>{percent(graded[activity].filter((g) => g.isCorrect).length, graded[activity].length)}% <span className="vs-muted">{scoreText(graded[activity])}</span></> : <button type="button" className="vs-btn" onClick={() => go(at)}>Not done yet</button>}</dd></div>)}
        </dl>
        {Object.values(graded).some((g) => g?.some((x) => !x.isCorrect)) && <p className="vs-muted">What you missed waits for you on the Practice page.</p>}
        <h2 className="vs-h2">What you think</h2>
        <Opinion resource={resource} />
        {!isOffline && <><h2 className="vs-h2">Words to keep</h2><Words resourceKey={key} title={lesson.title} words={words} /></>}
        <Note resource={resource} />
        <div className="gs-actions"><button type="button" className="vs-btn is-primary is-large" onClick={() => { clear(); onClose(); }}>Finish</button><button type="button" className="vs-btn" onClick={() => { clear(); go('listen'); }}>Do it again</button></div>
        {next}
      </section>
    ),
  }[step];

  return (
    <article className="vs-stack">
      <div className="ls-head">
        <h1 className="vs-title" lang="en">{lesson.title}</h1>
        <p className="vs-muted">{lesson.level}, {plural(lesson.lines.length, 'sentence')}, about {lesson.minutes} minutes{score && `. Your best result: ${score.bestPercent}%`}</p>
      </div>
      <StepNav steps={STEPS} step={step} done={done} onGo={go} />
      <div key={step} className="ls-step">{content()}</div>
      <MarkRow resource={resource} />
      {lesson.url && <p className="vs-muted">Text and recording: <a className="vs-under" href={lesson.url} target="_blank" rel="noreferrer">{lesson.source}</a>, a public-domain service of the United States. The exercises are TaskFlow’s own.</p>}
    </article>
  );
}
