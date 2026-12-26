import { matches, isNearMiss } from '../../offline/grading.js';

/*
 * Practice with a downloaded topic. A run looks to the session page exactly
 * like a session from the server; only the grading and the storing happen on
 * the device. Every answer is stored before the learner sees whether it was
 * right, and the server grades it again when it arrives.
 */
const EXERCISES = 12;
const SENTENCES = 3;
const UNGRADED = ['Lesson', 'Write'];
const TYPED = ['Correct', 'Translate', 'Transform', 'Dictation', 'Order'];

/** The downloaded topic with what these answers change in it, so that the next practice starts with what is new or was missed. */
export function applyAnswers(pack, records) {
  const known = new Map(records.filter((r) => !r.isRetry && r.isIndependent !== null).map((r) => [r.key, r.isIndependent ? 2 : 1]));
  if (!pack.exercises.some((e) => known.has(e.key))) return pack;
  return { ...pack, exercises: pack.exercises.map((e) => (known.has(e.key) ? { ...e, seen: known.get(e.key) } : e)) };
}

/** Unseen first, then what was missed, then what was right; inside that from easy to hard. */
const best = (exercises, count) => [...exercises].sort((a, b) => a.seen - b.seen || a.difficulty - b.difficulty).slice(0, count).sort((a, b) => a.difficulty - b.difficulty);

/**
 * @param {object} pack a downloaded topic
 * @param {string} [comparison] slug, to practise only that comparison
 */
export function startRun(pack, comparison, newId = () => crypto.randomUUID()) {
  const { topic, lesson } = pack.guide;
  const step = (exercise, section) => ({ ...exercise.item, id: newId(), key: exercise.key, section });
  let sections;
  let items;
  if (comparison) {
    const { title } = pack.comparisons.find((c) => c.slug === comparison);
    sections = [{ title, reason: 'Mixed on purpose: decide which one each sentence needs.' }];
    items = best(pack.exercises.filter((e) => e.key.startsWith(`compare:${comparison}:`)), EXERCISES).map((e) => step(e, title));
  } else {
    const own = pack.exercises.filter((e) => !e.key.startsWith('compare:'));
    const isSentence = (e) => e.item.skill === 'Production';
    const produce = [...best(own.filter((e) => isSentence(e) && e.item.type !== 'Write'), SENTENCES), ...own.filter((e) => e.item.type === 'Write').slice(0, 1)];
    sections = [{ title: topic.title, reason: 'The explanation, then practice that gets harder step by step.' }, { title: 'Make your own sentences', reason: 'Producing whole sentences is what turns a rule into something you can say.' }];
    items = [
      { id: newId(), key: null, section: topic.title, type: 'Lesson', skill: 'None', purpose: 'Practice', lesson, canHint: false },
      ...best(own.filter((e) => !isSentence(e)), EXERCISES).map((e) => step(e, topic.title)),
      ...produce.map((e) => step(e, sections[1].title)),
    ];
  }
  return { id: newId(), slug: topic.slug, comparison: comparison ?? null, sections, items: items.map((i) => ({ ...i, isRetry: false, feedback: null })) };
}

export function gradeOffline({ item, solution }, answer) {
  const { type } = item;
  if (UNGRADED.includes(type)) return null;
  if (type === 'Choice') return answer?.trim() === solution.answer;
  if (type === 'Sort') { try { return JSON.parse(answer).length === 0; } catch { return false; } }
  return [solution.answer, ...(solution.accept ?? [])].some((right) => matches(answer, right));
}

function feedbackFor(exercise, { answer, confidence, hintUsed }) {
  const { item, solution } = exercise;
  const isCorrect = gradeOffline(exercise, answer);
  const wrong = isCorrect === false;
  return {
    isCorrect, isSkipped: false, answer: item.type === 'Sort' ? null : answer, correctAnswer: solution.correctAnswer, explanation: solution.why,
    choiceNote: wrong ? solution.notes?.[answer] ?? null : null, isSpellingSlip: wrong && [...TYPED, 'Fill', 'Cloze'].includes(item.type) && isNearMiss(answer, solution.answer),
    checklist: item.checklist, diff: null, confidence: answer === null || isCorrect === null ? null : confidence, hintUsed, isDisputed: false,
  };
}

function summaryOf({ items }) {
  const first = items.filter((i) => !i.isRetry && i.feedback && i.feedback.isCorrect !== null);
  const skills = ['Recognition', 'Recall', 'Production'].map((skill) => { const own = first.filter((i) => i.skill === skill); return { skill, total: own.length, correct: own.filter((i) => i.feedback.isCorrect).length }; });
  const count = (sure, right) => first.filter((i) => i.feedback.confidence === (sure ? 'Sure' : 'Unsure') && i.feedback.isCorrect === right).length;
  return {
    stepsDone: items.filter((i) => i.feedback).length, stepsTotal: items.length, firstTryCorrect: first.filter((i) => i.feedback.isCorrect).length, firstTryTotal: first.length,
    skills: skills.filter((s) => s.total), newWords: [], wordsReviewed: 0, streakDays: 0,
    confidence: { sureRight: count(true, true), unsureRight: count(false, true), sureWrong: count(true, false), unsureWrong: count(false, false) },
    mistakes: first.filter((i) => !i.feedback.isCorrect && i.type !== 'Sort').map((i) => ({ prompt: i.text ?? i.dialogue?.at(-1)?.line ?? '', yourAnswer: i.feedback.answer, correctAnswer: i.feedback.correctAnswer, explanation: i.feedback.explanation })),
  };
}

/**
 * What the session page needs, answered by the device.
 * @param {object} run from startRun, or as it was kept
 * @param {{key: string}[]} exercises of the downloaded topic
 * @param {{keep: (run: object|null) => void, store: (record: object) => Promise<void>, newId?: () => string}} device
 */
export function runSource(run, exercises, { keep, store, newId = () => crypto.randomUUID() }) {
  let current = run;
  const byKey = new Map(exercises.map((e) => [e.key, e]));
  const hinted = new Set(run.hinted);
  const change = (items) => { current = { ...current, items, hinted: [...hinted] }; keep(current); };
  return {
    load: async () => ({ ...current, mode: current.comparison ? 'Compare' : 'Topic', isEnded: false }),
    answer: async (id, { answer = null, confidence = null, skip = false }) => {
      const item = current.items.find((i) => i.id === id);
      if (item.feedback) return { feedback: item.feedback, retryItem: null };
      if (skip) { // no voice to listen to, for example: that is no mistake, and says nothing about the rule
        const skipped = { isCorrect: null, isSkipped: true };
        change(current.items.map((i) => (i.id === id ? { ...i, feedback: skipped } : i)));
        return { feedback: skipped, retryItem: null };
      }
      const exercise = byKey.get(item.key);
      const given = answer?.trim() || null;
      const feedback = exercise ? feedbackFor(exercise, { answer: given, confidence, hintUsed: hinted.has(id) }) : { isCorrect: null };
      if (exercise) {
        const isIndependent = feedback.isCorrect === null ? null : feedback.isCorrect && !feedback.hintUsed && feedback.confidence !== 'Unsure';
        // The step's id is the record's id: answering twice after a crash can't count twice.
        await store({ id, runId: current.id, key: item.key, answer: given, hintUsed: feedback.hintUsed, confidence: feedback.confidence, isRetry: item.isRetry, isIndependent });
      }
      const retryItem = feedback.isCorrect === false && !item.isRetry && item.type !== 'Sort' ? { ...item, id: newId(), isRetry: true, section: 'Second chance' } : null;
      change([...current.items.map((i) => (i.id === id ? { ...i, feedback } : i)), ...(retryItem ? [retryItem] : [])]);
      return { feedback, retryItem };
    },
    hint: async (id) => { hinted.add(id); change(current.items); return byKey.get(current.items.find((i) => i.id === id).key).solution.hint; },
    complete: async () => { keep(null); return summaryOf(current); },
  };
}
