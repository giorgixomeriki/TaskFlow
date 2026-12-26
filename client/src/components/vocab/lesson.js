import { firstOf } from './exercises.js';
import { packQuestions, unpackQuestions } from './sessions.js';
import { shuffle } from './words.js';

/**
 * Studying one day's list: flashcards, active recall, the missed words once
 * more, and an exam. Pure, like sessions.js. Each step is made when the one
 * before it is done, because the repeat round and the exam depend on it.
 */
export const STEPS = { cards: 'Flashcards', recall: 'Active recall', repeat: 'Missed words', exam: 'Exam' };
export const EXAM_SIZE = { Daily: 12, Weekly: 25 };
const MOST_WORDS = 30;
const MOST_REVIEWS = 20;

/**
 * Turning a card of a new word is the first meeting, so rating it only decides what is repeated; typing the word
 * afterwards is the first proof of memory. A word that is due was learned before: there the card itself is the review.
 */
const card = (word) => ({ kind: 'card', word, isQuick: true, ...(word.item.progress?.reviewCount && word.item.isDue && { recall: 'Flashcard' }) });

const EXAM = [['type'], ['meaning'], ['spelling'], ['gap', 'type'], ['context', 'word']];
/** Different kinds take turns. With few words each comes twice, in another kind. Those that were difficult today are never left out. */
export function buildExam(words, others, size, trouble = []) {
  const hard = shuffle(words.filter((w) => trouble.includes(w.item.id))).slice(0, Math.ceil(size / 2));
  const order = shuffle([...hard, ...shuffle(words.filter((w) => !hard.includes(w))).slice(0, size - hard.length)]);
  return Array.from({ length: Math.min(size, order.length * 2) }, (_, i) => firstOf([...EXAM[((i % order.length) + 2 * Math.floor(i / order.length)) % EXAM.length], 'type'], order[i % order.length], { words, others }));
}

const inTurn = (words, kinds, set) => words.map((w, i) => firstOf(kinds[i % kinds.length], w, set));

function questionsFor(step, lesson) {
  const { words, others, cards, recall, exam, weak, trouble, size } = lesson;
  const set = { words, others };
  const of = (ids) => words.filter((w) => ids.includes(w.item.id));
  if (step === 'cards') return shuffle(of(cards)).map(card);
  if (step === 'recall') return inTurn(shuffle(of(recall)), [['type'], ['gap', 'type']], set);
  if (step === 'repeat') return inTurn(shuffle(of(weak)), [['gap', 'type'], ['type']], set);
  return buildExam(of(exam), others, size, trouble);
}

/** @returns {object|null} the lesson at its next step that has something to ask; null when there is none left */
function enter(lesson, from) {
  for (let i = from; i < lesson.steps.length; i += 1) {
    const questions = questionsFor(lesson.steps[i], lesson);
    if (questions.length) return { ...lesson, step: lesson.steps[i], questions, progress: undefined };
  }
  return null;
}

/**
 * What a day's lesson consists of: what is still to do, or everything once that is done. The exam is always about the whole day.
 * @param {object} day as the API gives it
 * @returns {{cards: string[], recall: string[], exam: string[], left: number, due: number}}
 */
export function lessonOf(day) {
  const { today, counts: { date }, words, reviews } = day;
  const ids = (list) => list.map((w) => w.item.id);
  const all = ids(words);
  const open = ids(words.filter((w) => !w.isStudied && !w.movedTo));
  const due = date === today ? ids(reviews.filter((r) => r.wasCorrect === null)) : [];
  const isOpen = date === today && (open.length > 0 || due.length > 0);
  const cards = (isOpen ? open : all).slice(0, MOST_WORDS);
  const recall = isOpen ? [...cards, ...due.slice(0, MOST_REVIEWS)] : cards.length ? cards : ids(reviews).slice(0, MOST_REVIEWS);
  return { cards, recall, exam: all, left: isOpen ? open.length : 0, due: due.length };
}

/**
 * @param {{set: {words: object[], others: object[]}, date: string, cards?: string[], recall?: string[], exam?: string[], repeat?: string[], only?: string, kind?: 'Daily'|'Weekly', startedAt: number}} options only: one step by itself
 */
export function startLesson({ set, date, cards = [], recall = [], exam = [], repeat = [], only, kind = 'Daily', startedAt }) {
  const lesson = { words: set.words, others: set.others, date, cards, recall, exam, weak: repeat, trouble: repeat, only, kind, size: EXAM_SIZE[kind], steps: only ? [only] : Object.keys(STEPS), scores: {}, scheduled: 0, startedAt };
  return enter(lesson, 0);
}

/**
 * Takes in how a step went.
 * The latest answer decides what is repeated: a card that was new and a word typed correctly right after is no longer missed.
 * @returns {{lesson: object, next: object|null}} the lesson with this step's score, and the same at its next step
 */
export function finishStep(lesson, result) {
  const again = [...new Set([...result.missed, ...result.unsure])];
  const right = [...result.right].filter((id) => !again.includes(id));
  const done = {
    ...lesson,
    weak: lesson.step === 'repeat' ? [] : [...new Set([...lesson.weak, ...again])].filter((id) => !right.includes(id)),
    trouble: [...new Set([...lesson.trouble, ...(lesson.step === 'cards' ? [] : again)])],
    missed: [...result.missed],
    scheduled: lesson.scheduled + (result.scheduled ?? 0),
    scores: { ...lesson.scores, [lesson.step]: lesson.step === 'exam' ? { right: result.correct, of: lesson.questions.length } : { right: right.length, of: result.right.size + result.missed.size } },
  };
  return { lesson: done, next: enter(done, lesson.steps.indexOf(lesson.step) + 1) };
}

/** On the device questions point at the lesson's words instead of repeating them. */
export const packLesson = (lesson) => ({ ...lesson, questions: packQuestions(lesson.questions, lesson.words) });
export const unpackLesson = (lesson) => ({ ...lesson, questions: unpackQuestions(lesson.questions, lesson.words) });

/** Where an unfinished lesson is kept. One step by itself doesn't replace the day's lesson. */
export const lessonKey = (date, only) => `plan:${date}${only ? `:${only}` : ''}`;
export const placeOf = ({ step, progress, questions }) => `${STEPS[step]}, ${(progress?.at ?? 0) + 1} of ${progress?.queue.length ?? questions.length}`;
