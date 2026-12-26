import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import ErrorBox from '../components/ErrorBox';
import { Dialogue, EXERCISES, SpeakButton } from '../components/learn/exercises';
import {
  answerLearnItem, completeLearnSession, disputeLearnItem, getLearnHint, getLearnSession, messageFrom,
} from '../services/englishLearnService';

const CAN_REVEAL = ['Choice', 'Fill', 'Order', 'Correct', 'Spot', 'Translate', 'Transform', 'Dictation', 'Cloze'];
const OPEN_ENDED = ['Translate', 'Transform', 'Correct', 'Order']; // more than one good answer is possible
const NO_FEEDBACK = ['Lesson', 'WordCard', 'Module', 'Story'];
const GAMES = ['Match', 'Sort']; // played to the end, so there is no single answer to show
const MAX_RESPONSE_MS = 10 * 60 * 1000;

const nextOpen = (items) => items.find((i) => !i.feedback)?.id ?? null;

function Diff({ parts }) {
  return (
    <p>
      {parts.map((p, i) => {
        const Tag = { Extra: 'del', Missing: 'ins' }[p.kind] ?? 'span';
        // eslint-disable-next-line react/no-array-index-key
        return <span key={i}><Tag className={`en-diff is-${p.kind.toLowerCase()}`}>{p.text}</Tag> </span>;
      })}
    </p>
  );
}

/** What the learner's own judgement adds to right or wrong. */
function confidenceNote({ isCorrect, confidence, hintUsed }) {
  if (isCorrect && hintUsed) return 'You used a hint, so this one will come back without it.';
  if (isCorrect && confidence === 'Unsure') return 'You weren’t sure, so it counts as practice, not as known yet.';
  if (isCorrect === false && confidence === 'Sure') return 'You were sure about this one. Those are the most useful mistakes to find, so it comes back first.';
  return null;
}

const PACE = { 1: 'You’re doing well, so a harder question is coming up.', '-1': 'An easier question is coming up, to get this solid first.' };

function Feedback({ item, pace, busy, onDispute, onContinue }) {
  const { feedback } = item;
  const isDiagnostic = item.purpose === 'Diagnostic';
  const note = !isDiagnostic && confidenceNote(feedback);
  const canDispute = onDispute && OPEN_ENDED.includes(item.type) && feedback.isCorrect === false && feedback.answer && item.canHint !== undefined && !item.hint;
  const buttonRef = useRef(null);
  useEffect(() => { buttonRef.current?.focus(); }, []);

  const tone = feedback.isCorrect === null ? 'neutral' : feedback.isCorrect ? 'good' : 'bad';
  const title = feedback.isDisputed
    ? 'Taken out of your results'
    : item.type === 'Write'
    ? 'Compare it with this example'
    : GAMES.includes(item.type)
      ? (feedback.isCorrect ? 'All right at the first try' : 'Done, with a few misses')
      : feedback.isCorrect
        ? 'Correct'
        : feedback.isSpellingSlip ? 'Almost: check the spelling' : 'Not quite';

  return (
    <div className="en-stack">
      {item.passage && <p className="en-passage" lang="en">{item.passage}</p>}
      {item.dialogue && <Dialogue item={item} />}
      {item.text && <p className="en-question" lang={item.type === 'Translate' ? 'ka' : 'en'}>{item.text}</p>}
      <div className={`en-feedback is-${tone}`} role="status">
        <p className="en-feedback-title">{title}</p>
        {feedback.answer && !feedback.isCorrect && (
          <div><span className="en-label">{item.options ? 'You chose' : 'You wrote'}</span>{feedback.diff ? <Diff parts={feedback.diff} /> : <p>{feedback.answer}</p>}</div>
        )}
        {item.speak && item.type !== 'Dictation' && <p><span className="en-label">What was said</span><br />{item.speak}</p>}
        {item.type !== 'Match' && feedback.correctAnswer && (item.type !== 'Sort' || !feedback.isCorrect) && (
          <p><span className="en-label">{item.type === 'Write' ? 'Example' : 'Answer'}</span><br /><strong>{feedback.correctAnswer}</strong></p>
        )}
        {feedback.choiceNote && <p>{feedback.choiceNote}</p>}
        {feedback.explanation && <p>{feedback.explanation}</p>}
        {item.type === 'Write' && feedback.checklist && (
          <fieldset className="en-checklist">
            <legend className="en-label">Check your text</legend>
            {feedback.checklist.map((c) => <label key={c}><input type="checkbox" /> {c}</label>)}
          </fieldset>
        )}
        {feedback.isDisputed && <p className="en-muted">It counts neither as right nor as wrong. The answer above is still worth knowing.</p>}
        {feedback.isCorrect === false && !item.isRetry && !GAMES.includes(item.type) && !isDiagnostic && (
          <p className="en-muted">Saved to your mistakes. You’ll get another go at the end.</p>
        )}
        {isDiagnostic && <p className="en-muted">This only helps to find your level. It isn’t a mistake to repeat.</p>}
        {note && <p className="en-muted">{note}</p>}
        {!isDiagnostic && PACE[pace] && <p className="en-muted">{PACE[pace]}</p>}
      </div>
      <div className="en-row">
        <button type="button" ref={buttonRef} className="btn-gradient en-main" onClick={onContinue}>Continue</button>
        {!GAMES.includes(item.type) && feedback.correctAnswer && <SpeakButton text={feedback.correctAnswer} label="Hear it" />}
        {canDispute && <button type="button" className="en-ghost" disabled={busy} onClick={onDispute}>My answer is right too</button>}
      </div>
    </div>
  );
}

const SKILL_LABELS = { Recognition: 'Recognising (multiple choice)', Recall: 'Recalling (typing it yourself)', Production: 'Making whole sentences' };

function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }

/** Falls with every question answered right on the first try, without a hint. */
function BossBar({ items }) {
  const questions = items.filter((i) => !i.isRetry && !i.feedback?.isDisputed);
  const hits = questions.filter((i) => i.feedback?.isCorrect && !i.feedback.hintUsed).length;
  const needed = Math.ceil(questions.length * 0.7);
  return (
    <div className="en-boss">
      <div className="en-row en-between"><strong>Weekly boss</strong><span className="en-muted">{hits >= needed ? `${hits} hits: enough to win` : `${hits} of ${needed} hits to win`}</span></div>
      <div className="en-progress" role="progressbar" aria-label="Boss strength" aria-valuemin={0} aria-valuemax={needed} aria-valuenow={Math.max(0, needed - hits)}>
        <div style={{ width: `${Math.max(0, 1 - hits / needed) * 100}%` }} />
      </div>
    </div>
  );
}

function Summary({ summary, back, isOffline }) {
  const navigate = useNavigate();
  const { stepsDone, stepsTotal, firstTryCorrect, firstTryTotal, skills, newWords, wordsReviewed, mistakes, streakDays, confidence, newMilestones = [], checks = [], boss } = summary;
  return (
    <div className="en-page en-stack">
      <h1 className="en-title">{stepsDone === stepsTotal ? 'Session complete' : 'Session saved'}</h1>
      <p className="en-muted">
        {stepsDone} of {stepsTotal} steps done{streakDays > 1 ? ` · ${streakDays} days in a row` : ''}
      </p>

      {boss && (
        <section className="en-card en-milestones">
          <h2 className="en-h2">{boss.isBeaten ? '★ You beat this week’s boss' : 'The boss is still standing'}</h2>
          <p>{boss.correct} of {boss.total} right on the first try, without hints. {boss.isBeaten ? 'The sentences were new, so this is knowledge, not memory of an exercise.' : `You need ${boss.needed}. Practise what you missed and come back: the questions will be new.`}</p>
        </section>
      )}

      {firstTryTotal > 0 && (
        <section className="en-card">
          <h2 className="en-h2">Right on the first try: {firstTryCorrect} of {firstTryTotal}</h2>
          {skills.map((s) => (
            <div key={s.skill} className="en-row en-between en-line"><span>{SKILL_LABELS[s.skill] ?? s.skill}</span><span>{s.correct} of {s.total}</span></div>
          ))}
          <p className="en-muted">This describes today’s practice only. It isn’t a level or a test score.</p>
        </section>
      )}

      {newMilestones.length > 0 && (
        <section className="en-card en-milestones">
          <h2 className="en-h2">{newMilestones.length === 1 ? 'New milestone' : 'New milestones'}</h2>
          {newMilestones.map((m) => <p key={m.id}><strong>★ {m.title}</strong><br /><span className="en-muted">{m.detail}</span></p>)}
        </section>
      )}

      {checks.length > 0 && (
        <section className="en-card">
          <h2 className="en-h2">Did it last?</h2>
          {checks.map((c) => (
            <div key={c.topicTitle} className="en-row en-between en-line">
              <span>{c.topicTitle}</span><span className={c.held ? 'en-good' : 'en-bad'}>{c.correct} of {c.total}: {c.held ? 'it lasted' : 'needs a refresher'}</span>
            </div>
          ))}
          <p className="en-muted">New sentences after a break. If it lasted, the next check comes after a longer one.</p>
        </section>
      )}

      {confidence && confidence.unsureRight + confidence.sureWrong > 0 && (
        <section className="en-card">
          <h2 className="en-h2">What you know, and what you guessed</h2>
          {confidence.unsureRight > 0 && <p>{plural(confidence.unsureRight, 'right answer was', 'right answers were')} a guess. They need a little more practice.</p>}
          {confidence.sureWrong > 0 && <p>You were sure about {plural(confidence.sureWrong, 'answer', 'answers')} that turned out wrong.</p>}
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
        <button type="button" className="btn-gradient en-main" onClick={() => navigate(back)}>Done</button>
        {mistakes.length > 0 && !isOffline && <button type="button" className="en-ghost" onClick={() => navigate('/english/mistakes')}>Open my mistakes</button>}
      </div>
    </div>
  );
}

const TIMER_KEY = 'english-timer';

/** Optional, and it only counts up: nothing in a session is ever cut off. */
function Timer() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem(TIMER_KEY) === 'on'; } catch { return false; } });
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const startedAt = Date.now();
    const tick = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(tick);
  }, []);
  const toggle = () => {
    setOn(!on);
    try { localStorage.setItem(TIMER_KEY, on ? 'off' : 'on'); } catch { /* private browsing: the choice just isn't remembered */ }
  };
  return (
    <button type="button" className="en-ghost en-timer" onClick={toggle} aria-label={on ? 'Hide timer' : 'Show timer'}>
      {on ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : 'Timer'}
    </button>
  );
}

/** The session as the server keeps it. */
const serverSource = (id) => ({
  load: () => getLearnSession(id), answer: (itemId, body) => answerLearnItem(id, itemId, body), hint: (itemId) => getLearnHint(id, itemId),
  dispute: (itemId) => disputeLearnItem(id, itemId), complete: () => completeLearnSession(id),
});

/**
 * Plays a session step by step.
 * @param {{source: {load: Function, answer: Function, hint: Function, dispute?: Function, complete: Function}, back: string, isOffline?: boolean}} props
 *   source: the server, or a downloaded topic; back: where leaving and finishing lead
 */
export function SessionPlayer({ source, back, isOffline = false }) {
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [currentId, setCurrentId] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [unsaved, setUnsaved] = useState(null); // the last answer, if saving it failed
  const [hint, setHint] = useState(null);
  const [pace, setPace] = useState(0); // 1 or -1 when an upcoming question just got harder or easier
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const shownAt = useRef(Date.now());
  const topRef = useRef(null);

  const finish = useCallback(async () => {
    setLoadError('');
    try {
      setSummary(await source.complete());
    } catch (err) {
      setLoadError(messageFrom(err, 'Your answers are saved, but the summary could not be loaded.'));
    }
  }, [source]);

  const load = useCallback(async () => {
    setLoadError('');
    setUnsaved(null);
    try {
      const data = await source.load();
      const open = data.isEnded ? null : nextOpen(data.items);
      setSession(data);
      setCurrentId(open);
      if (!open) await finish();
    } catch (err) {
      setLoadError(messageFrom(err, 'Your session could not be loaded. Everything you answered is saved.'));
    }
  }, [source, finish]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    shownAt.current = Date.now();
    setHint(null);
    setNotice('');
    topRef.current?.scrollIntoView({ block: 'start' });
  }, [currentId]);

  const moveOn = useCallback((items) => {
    const open = nextOpen(items);
    setCurrentId(open);
    if (!open) finish();
  }, [finish]);

  const submit = useCallback(async (answer, { skip = false, confidence = null } = {}) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setUnsaved(null);
    setNotice('');
    try {
      const result = await source.answer(currentId, {
        answer, skip, confidence, responseTimeMilliseconds: Math.min(Date.now() - shownAt.current, MAX_RESPONSE_MS),
      });
      const items = session.items.map((i) => (i.id === currentId ? { ...i, feedback: result.feedback } : i.id === result.replacedItem?.id ? result.replacedItem : i));
      if (result.retryItem && !items.some((i) => i.id === result.retryItem.id)) items.push(result.retryItem);
      setSession({ ...session, items });
      setPace(result.difficultyStep ?? 0);
      const item = items.find((i) => i.id === currentId);
      if (skip || NO_FEEDBACK.includes(item.type)) moveOn(items);
    } catch (err) {
      if (err.response?.status === 409) await load(); // answered in another tab
      else setUnsaved({ answer, skip, confidence });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [source, currentId, session, load, moveOn]);

  const showHint = async () => {
    setNotice('');
    try {
      setHint(await source.hint(currentId));
    } catch (err) {
      setNotice(messageFrom(err, 'The hint could not be loaded. Please try again.'));
    }
  };

  const dispute = async () => {
    setBusy(true);
    setNotice('');
    try {
      const { feedback } = await source.dispute(currentId);
      // A second go at a sentence the learner stands by would be pointless.
      const text = session.items.find((i) => i.id === currentId).text;
      const retry = session.items.find((i) => i.isRetry && !i.feedback && i.text === text);
      const skipped = retry && await source.answer(retry.id, { skip: true }).catch(() => null);
      setSession({
        ...session,
        items: session.items.map((i) => (i.id === currentId ? { ...i, feedback } : skipped && i.id === retry.id ? { ...i, feedback: skipped.feedback } : i)),
      });
    } catch (err) {
      setNotice(messageFrom(err, 'That wasn’t saved. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  if (loadError) return <LoadError message={loadError} onRetry={load} />;
  if (summary) return <Summary summary={summary} back={back} isOffline={isOffline} />;
  const item = session?.items.find((i) => i.id === currentId);
  if (!item) return <LoadingSpinner />;

  const Exercise = EXERCISES[item.type];
  const done = session.items.filter((i) => i.feedback).length;
  const section = session.sections.find((s) => s.title === item.section);

  return (
    <div className={`en-page${item.type === 'Module' ? ' is-wide' : ''}`} ref={topRef}>
      <div className="en-row en-between">
        <button type="button" className="en-ghost" onClick={() => navigate(back)}>← Save and leave</button>
        <span className="en-row"><Timer /><button type="button" className="en-ghost" disabled={busy} onClick={finish}>Finish now</button></span>
      </div>
      <div className="en-progress" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={session.items.length} aria-valuenow={done}>
        <div style={{ width: `${(done / session.items.length) * 100}%` }} />
      </div>
      {session.mode === 'Boss' && <BossBar items={session.items} />}
      <div className="en-section">
        <strong>{item.section}</strong>
        <span className="en-muted">{item.isRetry ? 'One more go at what you missed.' : section?.reason}</span>
      </div>

      <div className={item.type === 'Module' ? '' : 'en-card en-exercise'} key={item.id}>
        {item.feedback
          ? <Feedback item={item} pace={pace} busy={busy} onDispute={source.dispute && dispute} onContinue={() => moveOn(session.items)} />
          : <Exercise item={item} busy={busy} submit={submit} />}
      </div>

      {hint && !item.feedback && <p className="en-hint" role="status"><strong>Hint:</strong> {hint}</p>}
      {notice && <ErrorBox message={notice} />}
      {unsaved && (
        <div className="en-stack" role="alert">
          <ErrorBox message={isOffline ? 'Your answer wasn’t saved: this device may be out of space. Free some and try again.' : 'Your answer wasn’t saved. Check your connection and try again; nothing is lost.'} />
          <button type="button" className="btn-gradient" disabled={busy} onClick={() => submit(unsaved.answer, unsaved)}>Send my answer again</button>
        </div>
      )}
      {!item.feedback && CAN_REVEAL.includes(item.type) && (
        <div className="en-row en-help">
          {item.canHint && !hint && <button type="button" className="en-ghost" disabled={busy} onClick={showHint}>Give me a hint</button>}
          <button type="button" className="en-ghost" disabled={busy} onClick={() => submit(null)}>I don’t know, show me</button>
        </div>
      )}
    </div>
  );
}

export default function LearnSessionPage() {
  const { id } = useParams();
  const back = useLocation().state?.from ?? '/english';
  const source = useMemo(() => serverSource(id), [id]);
  return <EnglishConnectGate><SessionPlayer source={source} back={back} /></EnglishConnectGate>;
}
