import { useCallback, useState } from 'react';
import { deviceToday } from '../../offline/offline';
import offline from '../../offline/offline';
import { sendOfflineRecords } from '../../services/vocabularyStudioService';
import Icon, { IconButton } from './Icon';
import { STEPS, finishStep, lessonKey, packLesson, startLesson } from './lesson';
import { keepRunning, running } from './learnStores';
import Player, { Results } from './Player';
import { useStudio } from './VocabularyStudio';

const RULES = { cards: { once: true }, recall: { once: true }, repeat: { untilRight: true }, exam: { once: true, isExam: true } };
const NAMES = { cards: 'Cards', recall: 'Recall', repeat: 'Missed', exam: 'Exam' };

const keep = (lesson) => keepRunning(lessonKey(lesson.date, lesson.only), packLesson(lesson));

/** Kept on the device first, like answers, so a result isn't lost with the connection. */
async function saveExam({ date, kind }, { right, of }) {
  const record = { action: 'Exam', exam: { date, kind, questions: of, correct: right } };
  try { await offline.add([record], deviceToday()); } catch {
    const now = new Date().toISOString(); // no storage, as in private browsing
    await sendOfflineRecords({ sentAt: now, records: [{ id: crypto.randomUUID(), at: now, ...record }] });
  }
}

function Steps({ lesson }) {
  if (lesson.steps.length < 2) return null;
  const at = lesson.steps.indexOf(lesson.step);
  const steps = lesson.steps.filter((s, i) => i >= at || lesson.scores[s]).filter((s) => s !== 'exam' || lesson.exam.length);
  return <ol className="vs-steps">{steps.map((s) => <li key={s} className={lesson.scores[s] ? 'is-done' : s === lesson.step ? 'is-on' : ''} aria-current={s === lesson.step ? 'step' : undefined}>{lesson.scores[s] && <Icon name="check" />}{NAMES[s]}</li>)}</ol>;
}

const score = ({ right, of }) => `${right} of ${of}`;

function Done({ lesson, isOffline, onLeave, onRepeat, onListen }) {
  const { scores, kind, only } = lesson;
  const missed = new Set([...lesson.missed, ...lesson.weak]);
  const title = scores.exam ? `${kind === 'Weekly' ? 'Weekly exam' : only ? 'Exam' : 'Day finished. Exam'}: ${score(scores.exam)} right` : only ? `${STEPS[only]}: ${score(scores[only])} ${only === 'cards' ? 'known' : 'right the first time'}` : 'Day finished';
  return (
    <Results title={title} isOffline={isOffline} result={{ missed, scheduled: lesson.scheduled }} words={lesson.words} againLabel="Back to the day" setupLabel="Listen to these words" onAgain={onLeave} onSetup={onListen} onMissed={onRepeat}>
      {!only && <dl className="vs-scores">{Object.keys(STEPS).filter((s) => s !== 'exam' && scores[s]).map((s) => <div key={s}><dt>{STEPS[s]}</dt><dd>{score(scores[s])}{s === 'cards' ? ' known' : ' right the first time'}</dd></div>)}</dl>}
      <p className="vs-muted">Finishing doesn’t mark words as mastered. They get there by being recalled again after weeks.</p>
    </Results>
  );
}

/**
 * Leads through a lesson, step by step, and keeps the place after every answer.
 * The same in the planner and on the downloads page.
 */
export default function LessonView({ lesson: first, name, isOffline, onLeave, onFinished, onListen }) {
  const { notify } = useStudio();
  const [lesson, setLesson] = useState(first);
  const [isReady, setIsReady] = useState(first.step !== 'exam' || !!first.only || !!first.progress);
  const [done, setDone] = useState(null);

  const end = useCallback((finished) => { keepRunning(lessonKey(finished.date, finished.only), null); setDone(finished); onFinished?.(); }, [onFinished]);
  const go = useCallback((next) => { keep(next); setIsReady(next.step !== 'exam' || !!next.only); setLesson(next); }, []);
  const onProgress = useCallback((progress) => { const key = lessonKey(lesson.date, lesson.only); const kept = running.get()[key]; if (kept) keepRunning(key, { ...kept, progress }); }, [lesson]);
  const onStepDone = useCallback((result) => {
    const { lesson: scored, next } = finishStep(lesson, result);
    if (lesson.step === 'exam') saveExam(lesson, scored.scores.exam).catch(() => notify('The exam result wasn’t saved. Your answers were.'));
    if (next) go(next); else end(scored);
  }, [lesson, go, end, notify]);
  const repeat = (ids) => {
    const next = startLesson({ set: lesson, date: lesson.date, repeat: ids, only: 'repeat', startedAt: Date.now() });
    setDone(null);
    go(next);
  };

  if (done) return <Done lesson={done} isOffline={isOffline} onLeave={onLeave} onRepeat={repeat} onListen={() => onListen(done.words.filter((w) => !done.exam.length || done.exam.includes(w.item.id)))} />;
  if (!isReady) {
    return (
      <div className="vs-play">
        <div>
          <div className="vs-row"><IconButton icon="close" label="Stop practising" onClick={onLeave} /><span className="vs-grow vs-muted">{name}</span></div>
          <Steps lesson={lesson} />
          <h1 className="vs-title">Now the daily exam</h1>
          <p>{lesson.questions.length} questions about this day’s words: recall, translation, spelling and sentences. No hints, and the result comes at the end.</p>
          <div className="vs-row">
            <button type="button" className="vs-btn is-primary is-large" onClick={() => setIsReady(true)}>Start the exam</button>
            <button type="button" className="vs-btn is-plain is-large" onClick={() => end({ ...lesson, missed: [] })}>Finish without it</button>
          </div>
        </div>
      </div>
    );
  }
  return <Player key={`${lesson.startedAt} ${lesson.step}`} name={name} questions={lesson.questions} saved={lesson.progress} rules={RULES[lesson.step]} header={<Steps lesson={lesson} />} onProgress={onProgress} onFinish={onStepDone} onQuit={onLeave} />;
}
