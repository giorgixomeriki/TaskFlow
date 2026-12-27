import { useCallback, useRef, useState } from 'react';
import Icon from '../vocab/Icon';
import { facts } from './Cards';
import { clock, stateOf } from './listening';
import { Bookmarks, MarkRow, Note, Opinion } from './Marks';
import Recorder from './Recorder';
import { Retell, Speed, StepNav, useListenRate, useRun } from './Steps';
import useListenClock, { useStepTime } from './useListenClock';
import { useListening } from './useListening';
import Words from './Words';
import YouTube, { watchUrl } from './YouTube';

const STEPS = [['listen', 'Listen'], ['idea', 'Main idea'], ['subtitles', 'Subtitles'], ['dictation', 'Dictation'], ['shadow', 'Shadow'], ['retell', 'Retell'], ['finish', 'Words']];
const DONE_AT = 0.9;
const PIECES = [5, 10, 15];
const PROMPTS = {
  Explanation: ['Explain the rule in your own words.', 'Give two examples from your own life or work.', 'What is easy to get wrong?'],
  Conversation: ['Who was talking, where, and what did they want?', 'What did they say that you could use yourself?'],
  Talk: ['What is the speaker’s main point?', 'Which example or argument convinced you, and which didn’t?'],
  Podcast: ['What was it about?', 'What was new to you?', 'Do you agree with them? Say why.'],
  Story: ['What happened, in order?', 'How did it end, and what do you think of it?'],
  Shadowing: ['Say the three most useful sentences from memory.', 'Change one of them so that it is true for you.'],
};

/** A few seconds again and again: for writing down what one hears, and for speaking along. */
function Piece({ player, now, piece, setPiece }) {
  const start = () => { const from = Math.max(0, player.current.time()); setPiece({ ...piece, from }); player.current.play(); };
  return (
    <div className="vs-card vs-stack">
      <div className="gs-actions">
        {piece.from === null
          ? <button type="button" className="vs-btn is-primary" onClick={start}><Icon name="save" />Take the next {piece.length} seconds</button>
          : <button type="button" className="vs-btn is-primary" onClick={() => { player.current.seek(piece.from); player.current.play(); }}><Icon name="replay" />Play {clock(piece.from)} to {clock(piece.from + piece.length)} again</button>}
        <div className="vs-segments" role="group" aria-label="Length of the piece">{PIECES.map((s) => <button key={s} type="button" className={piece.length === s ? 'is-on' : ''} aria-pressed={piece.length === s} onClick={() => setPiece({ ...piece, length: s })}>{s} s</button>)}</div>
        {piece.from !== null && <button type="button" className="vs-btn is-plain" onClick={() => { player.current.seek(piece.from + piece.length); setPiece({ ...piece, from: piece.from + piece.length }); player.current.play(); }}>Next piece</button>}
        {piece.from !== null && <button type="button" className="vs-btn is-plain" onClick={() => setPiece({ ...piece, from: null })}>Choose another</button>}
      </div>
      <p className="vs-muted">{piece.from === null ? `Find a place you like in the video. You are at ${clock(now)}.` : 'The video stops at the end of the piece.'}</p>
    </div>
  );
}

export default function VideoPage({ resource, firstStep, next }) {
  const { itemOf, mark, record } = useListening();
  const { key } = resource;
  const item = itemOf(key);
  const rate = useListenRate();
  const { run, step, done, go, finish, update } = useRun(key, STEPS, firstStep);
  const player = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [now, setNow] = useState(item.positionSeconds);
  const [piece, setPiece] = useState({ from: null, length: 10 });
  const [start] = useState(() => (item.positionSeconds < resource.seconds * DONE_AT ? item.positionSeconds : 0));
  const isDone = stateOf(item) === 'done';
  const place = useRef(null);
  place.current = { isDone, piece, step };
  const played = useListenClock(key, isPlaying, () => { const at = Math.floor(player.current?.time() ?? 0); return place.current.isDone || at < 5 ? undefined : { Position: String(at) }; });
  const spent = useStepTime(step, played);

  const complete = useCallback(() => mark(key, { Completed: new Date().toISOString(), Position: null }), [mark, key]);
  const onTime = useCallback((seconds, duration) => {
    setNow(seconds);
    const { piece: p, step: s, isDone: d } = place.current;
    if (['dictation', 'shadow'].includes(s) && p.from !== null && seconds >= p.from + p.length) { player.current.pause(); player.current.seek(p.from); return; }
    // Skipping to the end isn't watching: half of it must really have been played.
    if (!d && duration > 0 && seconds >= duration * DONE_AT && played.current >= duration * 0.5 / 1.5) { place.current.isDone = true; complete(); }
  }, [complete, played]);
  const nextStep = (label, before) => <div className="gs-actions"><button type="button" className="vs-btn is-primary is-large" onClick={() => { before?.(); finish(); }}>{label}</button></div>;
  const pieces = <Piece player={player} now={now} piece={piece} setPiece={setPiece} />;

  const content = {
    listen: () => <><h2 className="vs-h2">First without subtitles</h2><p>Watch it through once. If subtitles appear, switch them off with the CC button in the video. Not understanding everything is normal: aim for the main points.</p>{nextStep('I’ve listened')}</>,
    idea: () => (
      <>
        <h2 className="vs-h2">What was it about?</h2>
        <textarea className="vs-input" rows={3} lang="en" aria-label="The main idea" placeholder="One or two sentences, in English" maxLength={1000} value={run.idea ?? ''} onChange={(e) => update({ idea: e.target.value })} />
        <Opinion resource={resource} withDifficulty={false} />
        <p className="vs-muted">This is your own impression. Lessons with exercises measure what you understood; for videos there are no made-up questions.</p>
        {nextStep('Watch again with subtitles')}
      </>
    ),
    subtitles: () => <><h2 className="vs-h2">Now with English subtitles</h2><p>{resource.subtitles ? 'The publisher wrote English subtitles for this video, and they are switched on.' : 'This video has only YouTube’s automatic subtitles, if any. They contain mistakes, so trust your ears.'} Stop where you misheard something.</p><Bookmarks resource={resource} timeOf={() => player.current.time()} onGo={(s) => { player.current.seek(s); player.current.play(); }} />{nextStep('Write down a piece')}</>,
    dictation: () => (
      <>
        <h2 className="vs-h2">Write down a short piece</h2>
        {pieces}
        <textarea className="vs-input" rows={3} lang="en" spellCheck={false} autoCapitalize="off" aria-label="What you hear" placeholder="Write what you hear, then compare with the subtitles" maxLength={2000} value={run.dictation ?? ''} onChange={(e) => update({ dictation: e.target.value })} />
        <label className="vs-check"><input type="checkbox" checked={!!run.compares} onChange={(e) => update({ compares: e.target.checked })} />Show the subtitles to compare</label>
        {nextStep('I’ve compared it', () => { update({ compares: false }); record({ key, activity: 'Dictation', seconds: spent() }); })}
      </>
    ),
    shadow: () => <><h2 className="vs-h2">Speak along</h2><p>Take a piece, listen twice, then speak together with it. Copy the rhythm, the stress and where the voice goes up and down.</p>{pieces}<Recorder />{nextStep('Done', () => record({ key, activity: 'Shadow', seconds: spent() }))}</>,
    retell: () => <Retell resource={resource} prompts={PROMPTS[resource.kind]} text={run.retell ?? ''} onText={(retell) => update({ retell })} onDone={() => { record({ key, activity: 'Retell', seconds: spent() }); finish(); }} />,
    finish: () => <><h2 className="vs-h2">New words and expressions</h2><Words resourceKey={key} title={resource.title} /><Opinion resource={resource} /><Note resource={resource} />{next}</>,
  }[step];

  return (
    <article className="vs-stack ls-watch">
      <div className="ls-head"><h1 className="vs-title" lang="en">{resource.title}</h1><p className="vs-muted">{resource.by}. {resource.level}, {facts(resource)}, {clock(resource.seconds)}</p></div>
      <YouTube ref={player} id={resource.id} title={resource.title} start={start} rate={rate} subtitles={step === 'subtitles' || (step === 'dictation' && !!run.compares)} onPlaying={setIsPlaying} onTime={onTime} onEnd={() => { if (!place.current.isDone && played.current >= resource.seconds * 0.3) complete(); }} />
      <div className="vs-row ls-under-video">
        <button type="button" className="vs-btn" onClick={() => { player.current.seek(player.current.time() - 5); player.current.play(); }}><Icon name="replay" />5 seconds back</button>
        <Speed />
        <a className="vs-btn is-plain" href={watchUrl(resource.id)} target="_blank" rel="noreferrer"><Icon name="external" />YouTube</a>
      </div>
      <StepNav steps={STEPS} step={step} done={done} onGo={go} />
      <div key={step} className="vs-stack ls-step">{content()}</div>
      <MarkRow resource={resource}><button type="button" className={`vs-btn${isDone ? ' is-on' : ''}`} aria-pressed={isDone} aria-label={isDone ? 'Completed' : 'Mark as completed'} onClick={() => (isDone ? mark(key, { Completed: null }) : complete())}><Icon name="check" />{isDone ? 'Completed' : 'Complete'}</button></MarkRow>
      <p className="vs-muted">The video belongs to {resource.by} and plays from YouTube, so it needs an internet connection.</p>
    </article>
  );
}
