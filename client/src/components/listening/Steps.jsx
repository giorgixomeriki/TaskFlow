import { useEffect, useRef, useState } from 'react';
import Icon from '../vocab/Icon';
import { usePrefs } from '../vocab/usePrefs';
import { useStudio } from '../vocab/VocabularyStudio';
import { NOTE_LENGTH } from './Marks';
import Recorder from './Recorder';
import { runs, keepRun } from './stores';
import { useListening } from './useListening';

const RATES = [0.6, 0.75, 0.9, 1, 1.25, 1.5];

export function Speed() {
  const [prefs, setPrefs] = usePrefs();
  return <label className="ls-speed"><span className="vs-muted">Speed</span><select aria-label="Speed" value={prefs.listenRate} onChange={(e) => setPrefs({ listenRate: Number(e.target.value) })}>{RATES.map((r) => <option key={r} value={r}>{r}×</option>)}</select></label>;
}
export const useListenRate = () => usePrefs()[0].listenRate;

/** Where one is in a lesson. Every step can be opened at any time: the order is advice. */
export function StepNav({ steps, step, done, onGo }) {
  const ref = useRef(null);
  useEffect(() => { const on = ref.current.querySelector('[aria-current]'); if (on) ref.current.scrollLeft = on.offsetLeft - (ref.current.clientWidth - on.offsetWidth) / 2; }, [step]);
  return (
    <nav className="ls-steps" aria-label="Steps" ref={ref}>
      {steps.map(([key, name], i) => <button key={key} type="button" className={`${key === step ? 'is-on' : ''}${done.includes(key) ? ' is-done' : ''}`} aria-current={key === step ? 'step' : undefined} onClick={() => onGo(key)}><span>{done.includes(key) ? <Icon name="check" /> : i + 1}</span>{name}</button>)}
    </nav>
  );
}

/** The step one is on and what is done, kept on this device until the end. */
export function useRun(key, steps, firstStep) {
  const run = runs.use()[key] ?? {};
  const names = steps.map(([name]) => name);
  const [step, setStep] = useState(names.includes(firstStep) ? firstStep : names.includes(run.step) ? run.step : names[0]);
  const done = run.done ?? [];
  const update = (change) => keepRun(key, { ...runs.get()[key], ...change });
  const go = (next) => { setStep(next); update({ step: next }); };
  /** Ticks off the step and goes to the next one. */
  const finish = () => { const next = names[names.indexOf(step) + 1]; update({ done: [...new Set([...(runs.get()[key]?.done ?? []), step])], ...(next && { step: next }) }); if (next) setStep(next); };
  return { run, step, done, go, finish, update, clear: () => keepRun(key, null) };
}

/** Saying it in one's own words. Nobody grades this: it is compared with the original. */
export function Retell({ resource, prompts, text, onText, onDone, children }) {
  const { itemOf, mark } = useListening();
  const { notify } = useStudio();
  const [isShown, setIsShown] = useState(false);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const keep = () => {
    const note = [itemOf(resource.key).note, `My retelling: ${text.trim()}`].filter(Boolean).join('\n\n');
    if (note.length > NOTE_LENGTH) { notify('Your notes are full. Shorten them first.'); return; }
    mark(resource.key, { Note: note });
    notify('Added to your notes');
  };
  return (
    <section className="vs-stack">
      <h2 className="vs-h2">Tell it in your own words</h2>
      <p>Say it aloud first, as if to a friend, then write a few sentences.</p>
      <ul className="gs-points">{prompts.map((p) => <li key={p}>{p}</li>)}</ul>
      <Recorder />
      <textarea className="vs-input" rows={5} lang="en" aria-label="Your version" maxLength={2000} value={text} onChange={(e) => onText(e.target.value)} />
      <div className="gs-actions">
        <button type="button" className="vs-btn is-primary is-large" onClick={onDone}>I’ve told it</button>
        {children && <button type="button" className="vs-btn" aria-expanded={isShown} onClick={() => setIsShown(!isShown)}>{isShown ? 'Hide the original' : 'Compare with the original'}</button>}
        {words > 0 && <button type="button" className="vs-btn is-plain" onClick={keep}>Keep in my notes</button>}
        <span className="vs-muted">{words > 0 && `${words} ${words === 1 ? 'word' : 'words'}`}</span>
      </div>
      {isShown && <div className="vs-verdict">{children}</div>}
    </section>
  );
}
