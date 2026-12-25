import { useEffect, useMemo, useRef, useState } from 'react';
import useSpeech from '../../hooks/useSpeech';
import ReadingTextView from '../ReadingTextView';
import ListeningTextView from '../ListeningTextView';
import SpeakingPromptView from '../SpeakingPromptView';
import WritingPromptView from '../WritingPromptView';

/*
 * Every exercise gets { item, busy, submit }. `submit(answer, { confidence })`
 * sends the learner's answer to the server, which does the grading; nothing
 * here knows the right answer. An exercise is only mounted while its step is unanswered.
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

/** Both buttons check the answer. Which one is pressed tells knowledge from guessing; Enter means "sure". */
function CheckButtons({ disabled, onCheck }) {
  return (
    <div className="en-row en-check">
      <button type="button" className="btn-gradient en-main" disabled={disabled} onClick={() => onCheck({ confidence: 'Sure' })}>Check: I’m sure</button>
      <button type="button" className="en-outline" disabled={disabled} onClick={() => onCheck({ confidence: 'Unsure' })}>Check: not sure</button>
    </div>
  );
}

function Lesson({ item, busy, submit }) {
  const { lesson } = item;
  return (
    <div className="en-stack">
      <h2 className="en-question">{lesson.title}</h2>
      <ul className="en-points">{lesson.points.map((p) => <li key={p}>{p}</li>)}</ul>
      <div className="en-examples">{lesson.examples.map((e) => <p key={e}>{e}</p>)}</div>
      {lesson.exceptions?.length > 0 && (
        <div>
          <p className="en-label">Exceptions</p>
          <ul className="en-points">{lesson.exceptions.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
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
  const [picked, setPicked] = useState(null);
  useEffect(() => {
    const onKey = (e) => {
      if (busy || e.metaKey || e.ctrlKey || e.altKey) return;
      const option = item.options[Number(e.key) - 1];
      if (option) {
        setPicked(option);
      } else if (e.key === 'Enter' && picked && (e.target === document.body || e.target.closest?.('.en-options'))) {
        e.preventDefault(); // otherwise Enter would press the focused option again
        submit(picked, { confidence: 'Sure' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, busy, submit, picked]);

  return (
    <div className="en-stack">
      {item.passage && <p className="en-passage" lang="en">{item.passage}</p>}
      {item.speak && <Player text={item.speak} />}
      {item.dialogue ? (
        <Dialogue item={item} />
      ) : (
        <h2 className="en-question">{item.text}</h2>
      )}
      {item.dialogue && <p className="en-label">What do you say?</p>}
      <div className="en-options">
        {item.options.map((option, i) => (
          <button type="button" key={option} className={`en-option${picked === option ? ' is-picked' : ''}`} aria-pressed={picked === option} disabled={busy} onClick={() => setPicked(option)}>
            <kbd aria-hidden="true">{i + 1}</kbd><span>{option}</span>
          </button>
        ))}
      </div>
      <CheckButtons disabled={busy || !picked} onCheck={(how) => submit(picked, how)} />
      {item.speak && <button type="button" className="en-ghost" disabled={busy} onClick={() => submit(null, { skip: true })}>I can’t listen now</button>}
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

/** A listening question: play it as often as needed. */
function Player({ text }) {
  const { supported, speaking, speak } = useSpeech();
  if (!supported) return <p className="en-muted">This browser can’t read text aloud, so you can skip this one.</p>;
  return (
    <div className="en-row">
      <button type="button" className="btn-gradient" onClick={() => speak(text)}>{speaking ? 'Playing…' : '▶ Play'}</button>
      <button type="button" className="en-ghost" onClick={() => speak(text, { rate: 0.65 })}>Slower</button>
    </div>
  );
}

function Fill({ item, busy, submit }) {
  const [value, setValue] = useState('');
  const parts = item.text.split('___');
  const check = (how) => { if (value.trim() && !busy) submit(value.trim(), how); };
  return (
    <form className="en-stack" onSubmit={(e) => { e.preventDefault(); check({ confidence: 'Sure' }); }}>
      {item.dialogue && <Dialogue item={item} />}
      <p className="en-label">{item.dialogue ? 'Complete your reply' : 'Complete the sentence'}</p>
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
      <CheckButtons disabled={busy || !value.trim()} onCheck={check} />
    </form>
  );
}

/** A short text with several gaps. The answers travel as one string, "first / second / third". */
function Cloze({ item, busy, submit }) {
  const parts = item.text.split('___');
  const [values, setValues] = useState(() => parts.slice(1).map(() => ''));
  const ready = values.every((v) => v.trim());
  const check = (how) => { if (ready && !busy) submit(values.map((v) => v.trim()).join(' / '), how); };
  return (
    <form className="en-stack" onSubmit={(e) => { e.preventDefault(); check({ confidence: 'Sure' }); }}>
      <p className="en-label">Fill in every gap</p>
      {item.instruction && <p className="en-muted">{item.instruction}</p>}
      <p className="en-question en-gapped">
        {parts.map((part, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <span key={i}>
            {part}
            {i < values.length && (
              <input
                className="en-gap is-short" value={values[i]} aria-label={`Gap ${i + 1} of ${values.length}`} autoFocus={i === 0} {...TEXT_INPUT}
                onChange={(e) => setValues(values.map((v, n) => (n === i ? e.target.value : v)))}
              />
            )}
          </span>
        ))}
      </p>
      <CheckButtons disabled={busy || !ready} onCheck={check} />
    </form>
  );
}

const TYPED_LABELS = { Correct: 'Correct the sentence', Translate: 'Say it in English', Transform: 'Say it another way' };

function Typed({ item, busy, submit }) {
  // A correction starts from the wrong sentence: fixing it is the task, retyping it isn't.
  const [value, setValue] = useState(item.type === 'Correct' ? item.text : '');
  const unchanged = item.type === 'Correct' && value.trim() === item.text;
  const ready = value.trim() && !unchanged;
  const check = (how) => { if (ready && !busy) submit(value.trim(), how); };
  return (
    <form className="en-stack" onSubmit={(e) => { e.preventDefault(); check({ confidence: 'Sure' }); }}>
      <p className="en-label">{TYPED_LABELS[item.type]}</p>
      <p className="en-question" lang={item.type === 'Translate' ? 'ka' : 'en'}>{item.text}</p>
      {item.instruction && <p>{item.instruction}</p>}
      {item.hint && <p className="en-muted">{item.hint}</p>}
      <textarea
        className="input-base en-input" rows={2} value={value} onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); check({ confidence: 'Sure' }); } }}
        aria-label="Your answer" autoFocus {...TEXT_INPUT}
      />
      <CheckButtons disabled={busy || !ready} onCheck={check} />
    </form>
  );
}

function Order({ item, busy, submit }) {
  const [placed, setPlaced] = useState([]);
  return (
    <div className="en-stack">
      {item.dialogue && <Dialogue item={item} />}
      <p className="en-label">{item.dialogue ? 'Build your reply' : 'Build the sentence'}</p>
      {item.text && <h2 className="en-question">{item.text}</h2>}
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
      <CheckButtons disabled={busy || !placed.length} onCheck={(how) => submit(placed.map((i) => item.tokens[i]).join(' '), how)} />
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

/** One phrase at a time goes into a group. A wrong tap shows the right group and is remembered. */
function Sort({ item, busy, submit }) {
  const groups = useMemo(() => [...new Set(item.pairs.map((p) => p[1]))].sort(), [item]);
  const [position, setPosition] = useState(0);
  const [missed, setMissed] = useState([]);
  const [message, setMessage] = useState(null);
  const current = item.pairs[position];

  const choose = (group) => {
    const [phrase, right] = current;
    const wrong = group === right ? missed : [...missed, phrase];
    setMissed(wrong);
    setMessage({ ok: group === right, text: `${group === right ? '✓' : '✗'} ${phrase}: ${right}` });
    setPosition(position + 1);
    if (position + 1 === item.pairs.length) submit(JSON.stringify(wrong));
  };

  return (
    <div className="en-stack">
      <h2 className="en-question">{item.text}</h2>
      {current ? (
        <>
          <p className="en-muted">{position + 1} of {item.pairs.length}</p>
          <p className="en-sort-card">{current[0]}</p>
          <div className="en-row en-sort">
            {groups.map((g) => <button type="button" key={g} className="en-outline" disabled={busy} onClick={() => choose(g)}>{g}</button>)}
          </div>
        </>
      ) : !busy && <button type="button" className="btn-gradient en-main" onClick={() => submit(JSON.stringify(missed))}>Continue</button>}
      <p className={message?.ok ? 'en-good' : 'en-bad'} aria-live="polite">{message?.text}</p>
    </div>
  );
}

const readPath = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? []; } catch { return []; }
};

/** A branching story. The choices so far are kept on this device, so leaving half-way doesn't lose the place. */
function Story({ item, busy, submit }) {
  const { story } = item;
  const key = `english-story:${item.id}`;
  const [path, setPath] = useState(() => readPath(key));
  const latest = useRef(null);
  const sceneOf = (id) => story.scenes.find((s) => s.id === id);

  const steps = [];
  let scene = sceneOf(story.start);
  for (const index of path) {
    const choice = scene.choices[index];
    steps.push({ scene, choice });
    scene = sceneOf(choice.next);
  }
  const replies = useMemo(() => shuffled((scene.choices ?? []).map((c, index) => ({ ...c, index }))), [scene]);
  const natural = steps.filter((s) => !s.choice.slip).length;

  const go = (next) => {
    setPath(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private browsing: the place just isn't kept */ }
  };
  useEffect(() => { if (path.length) latest.current?.scrollIntoView({ block: 'start' }); }, [path]);

  const lines = (list) => list.map((l) => (
    <div key={l.line} className={`en-bubble${l.speaker === 'You' ? ' is-me' : ''}`}><span className="en-speaker">{l.speaker}</span>{l.line}</div>
  ));

  return (
    <div className="en-stack">
      <p className="en-muted">{story.setting}</p>
      <div className="en-dialogue">
        {steps.map((s, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <div key={i} className="en-dialogue" ref={i === steps.length - 1 ? latest : null}>
            {lines(s.scene.lines)}
            <div className="en-bubble is-me"><span className="en-speaker">You</span>{s.choice.text}</div>
            <p className={`en-story-note ${s.choice.slip ? 'en-bad' : 'en-muted'}`}>{s.choice.note}</p>
          </div>
        ))}
        {lines(scene.lines)}
        <div><SpeakButton text={scene.lines.map((l) => ({ text: l.line, speaker: l.speaker }))} label="Hear it" /></div>
      </div>
      {scene.ending ? (
        <div className="en-feedback is-neutral" role="status">
          <p className="en-feedback-title">The end</p>
          <p>{scene.ending}</p>
          <p className="en-muted">{natural} of {steps.length} replies were natural English. This story has {story.scenes.filter((s) => s.ending).length} endings.</p>
          <div className="en-row">
            <button type="button" className="btn-gradient en-main" disabled={busy} onClick={() => submit(path.join(','))}>Now from memory</button>
            <button type="button" className="en-ghost" disabled={busy} onClick={() => go([])}>Try another way</button>
          </div>
        </div>
      ) : (
        <>
          <p className="en-label">What do you say?</p>
          <div className="en-options">
            {replies.map((r) => (
              <button type="button" key={r.index} className="en-option" disabled={busy} onClick={() => go([...path, r.index])}><span>{r.text}</span></button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Spot({ item, busy, submit }) {
  const [picked, setPicked] = useState(null);
  const tokens = item.text.split(' ');
  return (
    <div className="en-stack">
      <p className="en-label">Find the mistake</p>
      <p className="en-muted">One word is wrong. Tap it.</p>
      <p className="en-spot">
        {tokens.map((token, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <button type="button" key={i} className={picked === i ? 'is-picked' : undefined} aria-pressed={picked === i} disabled={busy} onClick={() => setPicked(i)}>{token}</button>
        ))}
      </p>
      <CheckButtons disabled={busy || picked === null} onCheck={(how) => submit(tokens[picked].replace(/^[^\w']+|[^\w']+$/g, ''), how)} />
    </div>
  );
}

function Dictation({ item, busy, submit }) {
  const { supported, speaking, speak } = useSpeech();
  const [value, setValue] = useState('');
  const inputRef = useRef(null);
  const play = (rate) => { speak(item.speak, { rate }); inputRef.current?.focus(); };
  const check = (how) => { if (value.trim() && !busy) submit(value.trim(), how); };
  return (
    <form className="en-stack" onSubmit={(e) => { e.preventDefault(); check({ confidence: 'Sure' }); }}>
      <p className="en-label">Listen and write</p>
      {supported ? (
        <>
          <div className="en-row">
            <button type="button" className="btn-gradient" onClick={() => play(0.95)}>{speaking ? 'Playing…' : '▶ Play'}</button>
            <button type="button" className="en-ghost" onClick={() => play(0.65)}>Slower</button>
          </div>
          <textarea ref={inputRef} className="input-base en-input" rows={2} value={value} onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); check({ confidence: 'Sure' }); } }}
            aria-label="What you heard" {...TEXT_INPUT}
          />
          <CheckButtons disabled={busy || !value.trim()} onCheck={check} />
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
  Lesson, WordCard, Choice, Fill, Order, Match, Spot, Dictation, Write, Module, Sort, Cloze, Story, Correct: Typed, Translate: Typed, Transform: Typed,
};
