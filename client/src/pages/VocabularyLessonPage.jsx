import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import { isFresh, keepRunning, missedWords, running } from '../components/vocab/learnStores';
import { lessonKey, lessonOf, packLesson, startLesson, unpackLesson } from '../components/vocab/lesson';
import LessonView from '../components/vocab/LessonView';
import { isDate, onDay, weekName, weekOf } from '../components/vocab/plan';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { messageOf } from '../components/vocab/words';
import { getOfflineDay, getWeekExam, studyWords } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const ONLY = ['cards', 'recall', 'repeat', 'exam', 'week'];

async function createLesson(date, only, wordIds) {
  const startedAt = Date.now();
  if (only === 'week') {
    const set = await getWeekExam(date);
    return startLesson({ set, date, only: 'exam', kind: 'Weekly', exam: set.words.map((w) => w.item.id), startedAt });
  }
  const { day, set } = await getOfflineDay(date);
  const all = day.words.map((w) => w.item.id);
  const parts = only ? { cards: all, recall: all, exam: all, repeat: wordIds ?? missedWords.get().filter((id) => all.includes(id)) } : lessonOf(day);
  const lesson = startLesson({ set, date, only, ...parts, startedAt });
  // Starting is the decision to learn these words, so their first answers count.
  const added = lesson && only !== 'exam' ? set.words.filter((w) => w.item.state === 'Unseen' && (parts.cards.includes(w.item.id) || parts.recall.includes(w.item.id))).map((w) => w.item.id) : [];
  if (added.length) await studyWords(added);
  return lesson;
}

/** A day of the planner, studied step by step or one step alone. */
export default function VocabularyLessonPage() {
  const navigate = useNavigate();
  const { date } = useParams();
  const [params] = useSearchParams();
  const { state } = useLocation();
  const { overview, refresh } = useStudio();
  const only = ONLY.includes(params.get('only')) ? params.get('only') : undefined;
  const [lesson, setLesson] = useState(null);
  const [error, setError] = useState('');
  const isHere = useRef(true);
  useEffect(() => { isHere.current = true; return () => { isHere.current = false; }; }, []);

  const key = lessonKey(date, only === 'week' ? 'exam' : only);
  const load = useCallback(async () => {
    setError('');
    const kept = running.get()[key];
    if (isFresh(kept) && (kept.kind === 'Weekly') === (only === 'week')) { setLesson(unpackLesson(kept)); return; }
    try {
      const made = await createLesson(date, only, state?.wordIds);
      if (!isHere.current) return; // someone who left meanwhile must not be pulled back
      if (!made) { setError(only === 'week' ? 'Study some words of this week first.' : only === 'repeat' ? 'No missed words here. Well done.' : 'There is nothing to study on this day.'); return; }
      keepRunning(key, packLesson(made));
      setLesson(made);
    } catch (err) { if (isHere.current) setError(messageOf(err, 'The words could not be loaded. The server may still be waking up.')); }
  }, [key, date, only]); // eslint-disable-line react-hooks/exhaustive-deps
  const isAsked = useRef(null);
  useEffect(() => { if (isDate(date) && isAsked.current !== key) { isAsked.current = key; load(); } }, [date, key, load]);

  const today = overview?.plan.date;
  const back = `${HOME}/planner${date === today ? '' : `/${date}`}${only === 'week' ? '?view=week' : ''}`;
  const leave = () => { refresh(); navigate(back, { replace: true }); };
  const name = only === 'week' ? `Weekly exam, ${weekName(weekOf(date))}` : `Words for ${onDay(date, today ?? date)}`;
  const listen = (words) => navigate(`${HOME}/listen`, { state: { wordIds: words.map((w) => w.item.id).slice(0, 50), name, back } });
  if (!isDate(date)) return <div className="vs-page"><LoadError message="This day doesn’t exist." onRetry={() => navigate(`${HOME}/planner`)} /></div>;
  if (error) return <div className="vs-page"><div className="vs-stack"><LoadError message={error} onRetry={load} /><button type="button" className="vs-btn is-large" style={{ alignSelf: 'center' }} onClick={leave}>Back to the day</button></div></div>;
  if (!lesson) return <div className="vs-page"><LoadingSpinner /></div>;
  return <LessonView key={lesson.startedAt} lesson={lesson} name={name} onLeave={leave} onFinished={refresh} onListen={listen} />;
}
