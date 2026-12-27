import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../vocab/Icon';
import { shuffle } from '../vocab/words';
import { compareWords, gapParts, gradeAnswers } from './listening';

const TEXT = { autoComplete: 'off', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false, lang: 'en' };
export const scoreText = (graded) => `${graded.filter((g) => g.isCorrect).length} of ${graded.length} right`;

/** All questions together, because only a whole set shows how much was understood. */
export function Questions({ lesson, chosen, onChoose, graded, onCheck, onAgain }) {
  const options = useMemo(() => lesson.questions.map((q) => shuffle(q.options)), [lesson]);
  const isReady = lesson.questions.every((_, i) => chosen[i]);
  return (
    <form className="vs-stack" onSubmit={(e) => { e.preventDefault(); onCheck(gradeAnswers(lesson, 'Questions', lesson.questions.map((_, index) => ({ index, text: chosen[index] })))); }}>
      {lesson.questions.map((q, i) => {
        const result = graded?.find((g) => g.index === i);
        return (
          <fieldset key={q.prompt} className="ls-question" disabled={!!graded}>
            <legend>{i + 1}. {q.prompt}</legend>
            {options[i].map((o) => (
              <label key={o} className={`ls-option${chosen[i] === o ? ' is-on' : ''}${graded ? (o === q.answer ? ' is-good' : chosen[i] === o ? ' is-bad' : '') : ''}`}>
                <input type="radio" name={`q${i}`} checked={chosen[i] === o} onChange={() => onChoose(i, o)} /><span>{o}</span>
                {graded && o === q.answer && <Icon name="check" />}{graded && o !== q.answer && chosen[i] === o && <Icon name="close" />}
              </label>
            ))}
            {result && <p className="vs-muted"><b className={result.isCorrect ? 'vs-good' : 'vs-bad'}>{result.isCorrect ? 'Right.' : 'Not quite.'}</b> {q.why}</p>}
          </fieldset>
        );
      })}
      {graded
        ? <div className="gs-actions"><strong role="status">{scoreText(graded)}</strong><button type="button" className="vs-btn" onClick={onAgain}>Answer again</button></div>
        : <div className="gs-actions"><button type="submit" className="vs-btn is-primary is-large" disabled={!isReady}>Check my answers</button>{!isReady && <span className="vs-muted">Choose an answer to every question. A guess is fine.</span>}</div>}
    </form>
  );
}

/** Lines with some words missing. A line can be heard as often as one likes. */
export function Gaps({ lesson, narrator, given, onGive, graded, onCheck, onAgain }) {
  return (
    <form className="vs-stack" onSubmit={(e) => { e.preventDefault(); onCheck(gradeAnswers(lesson, 'Gaps', lesson.gaps.map((g, index) => ({ index, text: g.words.map((_, w) => given[`${index}.${w}`]?.trim() ?? '').join('|') })))); }}>
      <ol className="ls-gaps">
        {lesson.gaps.map((g, i) => {
          const result = graded?.find((r) => r.index === i);
          return (
            <li key={g.line}>
              <button type="button" className="vs-icon" aria-label={`Play sentence ${i + 1}`} title="Play this sentence" onClick={() => narrator.play(g.line, g.line)}><Icon name={narrator.isPlaying && narrator.line === g.line ? 'sound' : 'play'} /></button>
              <p lang="en">
                {gapParts(lesson.lines[g.line].text, g.words).map((p, n) => (typeof p === 'string'
                  ? <span key={n}>{p}</span> // eslint-disable-line react/no-array-index-key
                  : <input key={n} {...TEXT} aria-label={`Sentence ${i + 1}, missing word ${p.gap + 1}`} disabled={!!graded} size={Math.max(6, p.word.length + 1)} maxLength={40} value={given[`${i}.${p.gap}`] ?? ''} onChange={(e) => onGive(`${i}.${p.gap}`, e.target.value)} />))} {/* eslint-disable-line react/no-array-index-key */}
                {result && (result.isCorrect ? <span className="vs-good ls-mine"><Icon name="check" />Right</span> : <span className="vs-bad">→ {g.words.join(', ')}</span>)}
              </p>
            </li>
          );
        })}
      </ol>
      {graded
        ? <div className="gs-actions"><strong role="status">{scoreText(graded)}</strong><button type="button" className="vs-btn" onClick={onAgain}>Try again</button></div>
        : <div className="gs-actions"><button type="submit" className="vs-btn is-primary is-large">Check</button></div>}
    </form>
  );
}

/** One line to write down. The words that were missed are shown in their place. */
export function DictationLine({ lesson, index, narrator, number, onNext, nextLabel = 'Next sentence' }) {
  const [text, setText] = useState('');
  const [graded, setGraded] = useState(null);
  const input = useRef(null);
  const next = useRef(null);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { if (graded) next.current?.focus(); }, [graded]);
  const { text: line } = lesson.lines[index];
  const check = (e) => { e.preventDefault(); setGraded(gradeAnswers(lesson, 'Dictation', [{ index, text: text.trim() }])[0]); };
  return (
    <form className="vs-stack" onSubmit={check}>
      <div className="vs-row">
        <button type="button" className="vs-btn is-large" onClick={() => (narrator.isPlaying ? narrator.pause() : narrator.play(index, index))}><Icon name={narrator.isPlaying ? 'pause' : 'play'} />{narrator.isPlaying ? 'Stop' : 'Play the sentence'}</button>
        <span className="vs-muted">{number}</span>
      </div>
      <textarea ref={input} className="vs-input" rows={2} {...TEXT} aria-label="What you hear" placeholder="Write what you hear" maxLength={500} readOnly={!!graded} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !graded) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } }} />
      {graded && (
        <div className={`vs-verdict ${graded.isCorrect ? 'is-good' : 'is-bad'}`} role="status">
          <strong>{graded.isCorrect ? 'Right' : text.trim() ? 'Not quite. The words you missed are underlined.' : 'This is what you heard.'}</strong>
          <p lang="en">{graded.isCorrect ? line : compareWords(text, line).map((w, i) => <span key={i}>{i > 0 && ' '}{w.isHeard ? w.word : <u>{w.word}</u>}</span>)}</p> {/* eslint-disable-line react/no-array-index-key */}
        </div>
      )}
      <div className="gs-actions">
        {graded ? <button ref={next} type="button" className="vs-btn is-primary is-large" onClick={() => onNext(graded)}>{nextLabel}</button> : <button type="submit" className="vs-btn is-primary is-large">{text.trim() ? 'Check' : 'Show me'}</button>}
      </div>
    </form>
  );
}
