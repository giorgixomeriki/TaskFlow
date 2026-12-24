import { useEffect, useMemo, useRef, useState } from 'react';
import useSpeech from '../../hooks/useSpeech';
import ReadingTextView from '../ReadingTextView';
import ListeningTextView from '../ListeningTextView';
import SpeakingPromptView from '../SpeakingPromptView';
import WritingPromptView from '../WritingPromptView';

/*
 * Every exercise gets { item, busy, submit }. `submit(answer)` sends the
 * learner's answer to the server, which does the grading; nothing here knows
 * the right answer. An exercise is only mounted while its step is unanswered.
 */

const TEXT_INPUT = { autoComplete: 'off', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false };

function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function SpeakButton({ text, label = 'Listen' }) {
  const { supported, speaking, speak, stop } = useSpeech();
  if (!supported) return null;
  return (
    <button type="button" className="en-ghost" onClick={() => (speaking ? stop() : speak(text))}>
      <span aria-hidden="true">{speaking ? '■' : '▶'}</span> {speaking ? 'Stop' : label}
    </button>
  );
}

function Lesson({ item, busy, submit }) {
  const { lesson } = item;
  return (
    <div className="en-stack">
      <h2 className="en-question">{lesson.title}</h2>
      <ul className="en-points">{lesson.points.map((p) => <li key={p}>{p}</li>)}</ul>
      <div className="en-examples">{lesson.examples.map((e) => <p key={e}>{e}</p>)}</div>
      <div className="en-watch">
        <p className="en-label">Watch out</p>
        <p><span className="en-bad">✗ {lesson.watchOut.wrong}</span></p>
        <p><span className="en-good">✓ {lesson.watchOut.right}</span></p>
        <p className="en-muted">{lesson.watchOut.why}</p>
      </div>
      <p className="en-muted" lang="ka">{lesson.georgian}</p>
      <button type="button" className="btn-gradient en-main" disabled={busy} onClick={() => submit(null)}>Got it, let’s practise</button>
    </div>
  );
}

function WordCard({ item, busy, submit }) {
  const { word } = item;
  return (
    <div className="en-stack">
      <div className="en-row en-between">
        <div>
          <h2 className="en-word">{word.word}</h2>
          <p className="en-muted">{word.partOfSpeech.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()} · {word.level}{word.ipa ? ` · ${word.ipa}` : ''}</p>
        </div>
        <SpeakButton text={word.word} />
      </div>
      <p>{word.definition}</p>
      <p className="en-georgian" lang="ka">{word.georgian}</p>
      {word.example && (
        <div className="en-examples">
          <p>{word.example}</p>
          {word.exampleGeorgian && <p className="en-muted" lang="ka">{word.exampleGeorgian}</p>}
        </div>
      )}
      {word.memoryTip && <p className="en-muted">Tip: {word.memoryTip}</p>}
      <button type="button" className="btn-gradient en-main" disabled={busy} onClick={() => submit(null)}>Learn this word</button>
      <button type="button" className="en-ghost" disabled={busy} onClick={() => submit('known')}>I already know it</button>
    </div>
  );
}

function Choice({ item, busy, submit }) {
  useEffect(() => {
    const onKey = (e) => {
      const option = item.options[Number(e.key) - 1];
      if (option && !busy && !e.metaKey && !e.ctrlKey && !e.altKey) submit(option);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, busy, submit]);

  return (
    <div className="en-stack">
      {item.dialogue ? (
        <Dialogue item={item} />
      ) : (
        <h2 className="en-question">{item.text}</h2>
      )}
      {item.dialogue && <p className="en-label">What do you say?</p>}
      <div className="en-options">
        {item.options.map((option, i) => (
          <button type="button" key={option} className="en-option" disabled={busy} onClick={() => submit(option)}>
            <kbd aria-hidden="true">{i + 1}</kbd><span>{option}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Dialogue({ item }) {
  const last = item.dialogue[item.dialogue.length - 1];
  return (
    <div className="en-dialogue">
      {item.setting && <p className="en-muted">{item.setting}</p>}
      {item.dialogue.map((line, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <div key={i} className={`en-bubble${line.speaker === 'You' ? ' is-me' : ''}`}>
          <span className="en-speaker">{line.speaker}</span>{line.line}
        </div>
      ))}
      <div><SpeakButton text={last.line} label="Hear the last line" /></div>
    </div>
  );
}

function Fill({ item, busy, submit }) {
  const [value, setValue] = useState('');
  const parts = item.text.split('___');
  return (
    <form className="en-stack" onSubmit={(e) => { e.preventDefault(); if (value.trim()) submit(value.trim()); }}>
      <p className="en-label">Complete the sentence</p>
      <p className="en-question en-gapped">
        {parts.map((part, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <span key={i}>
            {part}
            {i === 0 && parts.length > 1 && (
              <input className="en-gap" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Missing words" autoFocus {...TEXT_INPUT} />
            )}
            {i > 0 && i < parts.length - 1 && <span className="en-gap-copy">{value || '…'}</span>}
          </span>
        ))}
      </p>
      {item.hint && <p className="en-muted">{item.hint}</p>}
      <button type="submit" className="btn-gradient en-main" disabled={busy || !value.trim()}>Check</button>
    </form>
  );
}

const TYPED_LABELS = { Correct: 'Correct the sentence', Translate: 'Say it in English' };

function Typed({ item, busy, submit }) {
  // A correction starts from the wrong sentence: fixing it is the task, retyping it isn't.
  const [value, setValue] = useState(item.type === 'Correct' ? item.text : '');
  const unchanged = item.type === 'Correct' && value.trim() === item.text;
  const ready = value.trim() && !unchanged;
  return (
    <form className="en-stack" onSubmit={(e) => { e.preventDefault(); if (ready) submit(value.trim()); }}>
      <p className="en-label">{TYPED_LABELS[item.type]}</p>
      <p className="en-question" lang={item.type === 'Translate' ? 'ka' : 'en'}>{item.text}</p>
      {item.hint && <p className="en-muted">{item.hint}</p>}
      <textarea
        className="input-base en-input" rows={2} value={value} onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (ready && !busy) submit(value.trim()); } }}
        aria-label="Your answer" autoFocus {...TEXT_INPUT}
      />
      <button type="submit" className="btn-gradient en-main" disabled={busy || !ready}>Check</button>
    </form>
  );
}

function Order({ item, busy, submit }) {
  const [placed, setPlaced] = useState([]);
  return (
    <div className="en-stack">
      <p className="en-label">Build the sentence</p>
      <h2 className="en-question">{item.text}</h2>
      <div className="en-tray" aria-label="Your sentence" aria-live="polite">
        {placed.length === 0 && <span className="en-muted">Tap the words in order</span>}
        {placed.map((index) => (
          <button type="button" key={index} className="en-tile is-placed" disabled={busy} onClick={() => setPlaced(placed.filter((i) => i !== index))}>
            {item.tokens[index]}
          </button>
        ))}
      </div>
      <div className="en-tiles" aria-label="Available words">
        {item.tokens.map((token, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <button type="button" key={index} className="en-tile" disabled={busy || placed.includes(index)} onClick={() => setPlaced([...placed, index])}>
            {token}
          </button>
        ))}
      </div>
      <button type="button" className="btn-gradient en-main" disabled={busy || !placed.length} onClick={() => submit(placed.map((i) => item.tokens[i]).join(' '))}>
        Check
      </button>
    </div>
  );
}

function Match({ item, busy, submit }) {
  const left = useMemo(() => shuffled(item.pairs.map((p) => p[0])), [item]);
  const right = useMemo(() => shuffled(item.pairs.map((_, i) => i)), [item]);
  const [picked, setPicked] = useState({ word: null, meaning: null });
  const [matched, setMatched] = useState([]);
  const [missed, setMissed] = useState([]);
  const [message, setMessage] = useState('Tap a word, then its pair.');

  // Several words can share a pair's text (e.g. two that take "in"), so compare texts, not positions.
  const pairOf = (word) => item.pairs.find((p) => p[0] === word)[1];

  const choose = (next) => {
    if (next.word === null || next.meaning === null) {
      setPicked(next);
      return;
    }
    setPicked({ word: null, meaning: null });
    if (pairOf(next.word) === item.pairs[next.meaning][1]) {
      const done = [...matched, next];
      setMatched(done);
      setMessage(`Yes: ${next.word} – ${pairOf(next.word)}`);
      if (done.length === item.pairs.length) submit(JSON.stringify(missed));
    } else {
      setMissed([...new Set([...missed, next.word])]);
      setMessage(`Not a pair: ${next.word} – ${item.pairs[next.meaning][1]}. Try again.`);
    }
  };

  const tile = (key, text, isPicked, isMatched, onClick) => (
    <button type="button" key={key} className={`en-tile${isPicked ? ' is-picked' : ''}${isMatched ? ' is-matched' : ''}`} aria-pressed={isPicked} disabled={busy || isMatched} onClick={onClick}>
      {text}
    </button>
  );

  return (
    <div className="en-stack">
      <h2 className="en-question">{item.text}</h2>
      <p className="en-muted" aria-live="polite">{message}</p>
      <div className="en-match">
        <div>{left.map((word) => tile(word, word, picked.word === word, matched.some((m) => m.word === word), () => choose({ ...picked, word })))}</div>
        <div>{right.map((i) => tile(i, item.pairs[i][1], picked.meaning === i, matched.some((m) => m.meaning === i), () => choose({ ...picked, meaning: i })))}</div>
      </div>
      {matched.length === item.pairs.length && !busy && (
        <button type="button" className="btn-gradient en-main" onClick={() => submit(JSON.stringify(missed))}>Continue</button>
      )}
    </div>
  );
}

function Spot({ item, busy, submit }) {
  return (
    <div className="en-stack">
      <p className="en-label">Find the mistake</p>
      <p className="en-muted">One word is wrong. Tap it.</p>
      <p className="en-spot">
        {item.text.split(' ').map((token, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <button type="button" key={i} disabled={busy} onClick={() => submit(token.replace(/^[^\w']+|[^\w']+$/g, ''))}>{token}</button>
        ))}
      </p>
    </div>
  );
}

function Dictation({ item, busy, submit }) {
  const { supported, speaking, speak } = useSpeech();
  const [value, setValue] = useState('');
  const inputRef = useRef(null);
  const play = (rate) => { speak(item.speak, { rate }); inputRef.current?.focus(); };
  return (
    <form className="en-stack" onSubmit={(e) => { e.preventDefault(); if (value.trim()) submit(value.trim()); }}>
      <p className="en-label">Listen and write</p>
      {supported ? (
        <>
          <div className="en-row">
            <button type="button" className="btn-gradient" onClick={() => play(0.95)}>{speaking ? 'Playing…' : '▶ Play'}</button>
            <button type="button" className="en-ghost" onClick={() => play(0.65)}>Slower</button>
          </div>
          <textarea ref={inputRef} className="input-base en-input" rows={2} value={value} onChange={(e) => setValue(e.target.value)} aria-label="What you heard" {...TEXT_INPUT} />
          <button type="submit" className="btn-gradient en-main" disabled={busy || !value.trim()}>Check</button>
        </>
      ) : (
        <p className="en-muted">This browser can’t read text aloud, so you can skip this one.</p>
      )}
      <button type="button" className="en-ghost" disabled={busy} onClick={() => submit(null, { skip: true })}>I can’t listen now</button>
    </form>
  );
}

function Write({ item, busy, submit }) {
  const [value, setValue] = useState('');
  return (
    <div className="en-stack">
      <p className="en-label">Your own words</p>
      <h2 className="en-question">{item.text}</h2>
      {item.checklist && <ul className="en-points">{item.checklist.map((c) => <li key={c}>{c}</li>)}</ul>}
      <textarea className="input-base en-input" rows={5} maxLength={4000} value={value} onChange={(e) => setValue(e.target.value)} aria-label="Your text" />
      <button type="button" className="btn-gradient en-main" disabled={busy || !value.trim()} onClick={() => submit(value.trim())}>Compare with an example</button>
      <button type="button" className="en-ghost" disabled={busy} onClick={() => submit(null, { skip: true })}>Skip</button>
    </div>
  );
}

const MODULE_VIEWS = { Reading: ReadingTextView, Listening: ListeningTextView, Speaking: SpeakingPromptView, Writing: WritingPromptView };

function Module({ item, busy, submit }) {
  const View = MODULE_VIEWS[item.module.kind];
  return (
    <div className="en-stack">
      <View slug={item.module.slug} onComplete={() => submit(null)} />
      <button type="button" className="en-ghost" disabled={busy} onClick={() => submit(null, { skip: true })}>Skip this activity</button>
    </div>
  );
}

export const EXERCISES = {
  Lesson, WordCard, Choice, Fill, Order, Match, Spot, Dictation, Write, Module, Correct: Typed, Translate: Typed,
};
