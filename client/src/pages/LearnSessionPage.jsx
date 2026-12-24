import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import ErrorBox from '../components/ErrorBox';
import { Dialogue, EXERCISES, SpeakButton } from '../components/learn/exercises';
import { answerLearnItem, completeLearnSession, getLearnSession, messageFrom } from '../services/englishLearnService';

const CAN_REVEAL = ['Choice', 'Fill', 'Order', 'Correct', 'Spot', 'Translate', 'Dictation'];
const NO_FEEDBACK = ['Lesson', 'WordCard', 'Module'];
const MAX_RESPONSE_MS = 10 * 60 * 1000;

const nextOpen = (items) => items.find((i) => !i.feedback)?.id ?? null;

function Feedback({ item, onContinue }) {
  const { feedback } = item;
  const buttonRef = useRef(null);
  useEffect(() => { buttonRef.current?.focus(); }, []);

  const tone = feedback.isCorrect === null ? 'neutral' : feedback.isCorrect ? 'good' : 'bad';
  const title = item.type === 'Write'
    ? 'Compare it with this example'
    : item.type === 'Match'
      ? (feedback.isCorrect ? 'All matched at the first try' : 'All matched, with a few second tries')
      : feedback.isCorrect
        ? 'Correct'
        : feedback.isSpellingSlip ? 'Almost: check the spelling' : 'Not quite';

  return (
    <div className="en-stack">
      {item.dialogue ? <Dialogue item={item} /> : item.text && <p className="en-question" lang={item.type === 'Translate' ? 'ka' : 'en'}>{item.text}</p>}
      <div className={`en-feedback is-${tone}`} role="status">
        <p className="en-feedback-title">{title}</p>
        {feedback.answer && !feedback.isCorrect && <p><span className="en-label">You wrote</span><br />{feedback.answer}</p>}
        {item.type !== 'Match' && feedback.correctAnswer && (
          <p><span className="en-label">{feedback.isCorrect === null ? 'Example' : 'Answer'}</span><br /><strong>{feedback.correctAnswer}</strong></p>
        )}
        {feedback.choiceNote && <p>{feedback.choiceNote}</p>}
        {feedback.explanation && <p>{feedback.explanation}</p>}
        {item.type === 'Write' && feedback.checklist && (
          <fieldset className="en-checklist">
            <legend className="en-label">Check your text</legend>
            {feedback.checklist.map((c) => <label key={c}><input type="checkbox" /> {c}</label>)}
          </fieldset>
        )}
        {feedback.isCorrect === false && !item.isRetry && item.type !== 'Match' && (
          <p className="en-muted">Saved to your mistakes. You’ll get another go at the end.</p>
        )}
      </div>
      <div className="en-row">
        <button type="button" ref={buttonRef} className="btn-gradient en-main" onClick={onContinue}>Continue</button>
        {item.type !== 'Match' && feedback.correctAnswer && <SpeakButton text={feedback.correctAnswer} label="Hear it" />}
      </div>
    </div>
  );
}

const SKILL_LABELS = { Recognition: 'Recognising (multiple choice)', Recall: 'Recalling (typing it yourself)', Production: 'Making whole sentences' };

function Summary({ summary }) {
  const navigate = useNavigate();
  const { stepsDone, stepsTotal, firstTryCorrect, firstTryTotal, skills, newWords, wordsReviewed, mistakes, streakDays } = summary;
  return (
    <div className="en-page en-stack">
      <h1 className="en-title">{stepsDone === stepsTotal ? 'Mission complete' : 'Session saved'}</h1>
      <p className="en-muted">
        {stepsDone} of {stepsTotal} steps done{streakDays > 1 ? ` · ${streakDays} days in a row` : ''}
      </p>

      {firstTryTotal > 0 && (
        <section className="en-card">
          <h2 className="en-h2">Right on the first try: {firstTryCorrect} of {firstTryTotal}</h2>
          {skills.map((s) => (
            <div key={s.skill} className="en-row en-between en-line"><span>{SKILL_LABELS[s.skill] ?? s.skill}</span><span>{s.correct} of {s.total}</span></div>
          ))}
          <p className="en-muted">This describes today’s practice only. It isn’t a level or a test score.</p>
        </section>
      )}

      {newWords.length > 0 && (
        <section className="en-card">
          <h2 className="en-h2">New words in your deck</h2>
          <p>{newWords.join(', ')}</p>
          <p className="en-muted">They’ll come back for review shortly before you’d forget them.</p>
        </section>
      )}
      {wordsReviewed > 0 && <p className="en-muted">You recalled or matched vocabulary in {wordsReviewed} {wordsReviewed === 1 ? 'exercise' : 'exercises'}.</p>}

      {mistakes.length > 0 && (
        <section className="en-card">
          <h2 className="en-h2">Worth another look</h2>
          {mistakes.map((m, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <div key={i} className="en-mistake">
              <p className="en-muted">{m.prompt}</p>
              {m.yourAnswer && <p className="en-bad">✗ {m.yourAnswer}</p>}
              <p className="en-good">✓ {m.correctAnswer}</p>
              {m.explanation && <p className="en-muted">{m.explanation}</p>}
            </div>
          ))}
          <p className="en-muted">These return tomorrow, so you can check whether they stuck.</p>
        </section>
      )}

      <div className="en-row">
        <button type="button" className="btn-gradient en-main" onClick={() => navigate('/english')}>Done</button>
        {mistakes.length > 0 && <button type="button" className="en-ghost" onClick={() => navigate('/english/mistakes')}>Open my mistakes</button>}
      </div>
    </div>
  );
}

function Player() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [currentId, setCurrentId] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [unsaved, setUnsaved] = useState(null); // the last answer, if saving it failed
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const shownAt = useRef(Date.now());
  const topRef = useRef(null);

  const finish = useCallback(async () => {
    setLoadError('');
    try {
      setSummary(await completeLearnSession(id));
    } catch (err) {
      setLoadError(messageFrom(err, 'Your answers are saved, but the summary could not be loaded.'));
    }
  }, [id]);

  const load = useCallback(async () => {
    setLoadError('');
    setUnsaved(null);
    try {
      const data = await getLearnSession(id);
      const open = data.isEnded ? null : nextOpen(data.items);
      setSession(data);
      setCurrentId(open);
      if (!open) await finish();
    } catch (err) {
      setLoadError(messageFrom(err, 'Your session could not be loaded. Everything you answered is saved.'));
    }
  }, [id, finish]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    shownAt.current = Date.now();
    topRef.current?.scrollIntoView({ block: 'start' });
  }, [currentId]);

  const moveOn = useCallback((items) => {
    const open = nextOpen(items);
    setCurrentId(open);
    if (!open) finish();
  }, [finish]);

  const submit = useCallback(async (answer, { skip = false } = {}) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setUnsaved(null);
    try {
      const result = await answerLearnItem(id, currentId, {
        answer, skip, responseTimeMilliseconds: Math.min(Date.now() - shownAt.current, MAX_RESPONSE_MS),
      });
      const items = session.items.map((i) => (i.id === currentId ? { ...i, feedback: result.feedback } : i));
      if (result.retryItem && !items.some((i) => i.id === result.retryItem.id)) items.push(result.retryItem);
      setSession({ ...session, items });
      const item = items.find((i) => i.id === currentId);
      if (skip || NO_FEEDBACK.includes(item.type)) moveOn(items);
    } catch (err) {
      if (err.response?.status === 409) await load(); // answered in another tab
      else setUnsaved({ answer, skip });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [id, currentId, session, load, moveOn]);

  if (loadError) return <LoadError message={loadError} onRetry={load} />;
  if (summary) return <Summary summary={summary} />;
  const item = session?.items.find((i) => i.id === currentId);
  if (!item) return <LoadingSpinner />;

  const Exercise = EXERCISES[item.type];
  const done = session.items.filter((i) => i.feedback).length;
  const section = session.sections.find((s) => s.title === item.section);

  return (
    <div className={`en-page${item.type === 'Module' ? ' is-wide' : ''}`} ref={topRef}>
      <div className="en-row en-between">
        <button type="button" className="en-ghost" onClick={() => navigate('/english')}>← Save and leave</button>
        <button type="button" className="en-ghost" disabled={busy} onClick={finish}>Finish now</button>
      </div>
      <div className="en-progress" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={session.items.length} aria-valuenow={done}>
        <div style={{ width: `${(done / session.items.length) * 100}%` }} />
      </div>
      <div className="en-section">
        <strong>{item.section}</strong>
        <span className="en-muted">{item.isRetry ? 'One more go at what you missed.' : section?.reason}</span>
      </div>

      <div className={item.type === 'Module' ? '' : 'en-card en-exercise'} key={item.id}>
        {item.feedback
          ? <Feedback item={item} onContinue={() => moveOn(session.items)} />
          : <Exercise item={item} busy={busy} submit={submit} />}
      </div>

      {unsaved && (
        <div className="en-stack" role="alert">
          <ErrorBox message="Your answer wasn’t saved. Check your connection and try again; nothing is lost." />
          <button type="button" className="btn-gradient" disabled={busy} onClick={() => submit(unsaved.answer, unsaved)}>Send my answer again</button>
        </div>
      )}
      {!item.feedback && CAN_REVEAL.includes(item.type) && (
        <button type="button" className="en-ghost en-reveal" disabled={busy} onClick={() => submit(null)}>I don’t know, show me</button>
      )}
    </div>
  );
}

export default function LearnSessionPage() {
  return <EnglishConnectGate><Player /></EnglishConnectGate>;
}
