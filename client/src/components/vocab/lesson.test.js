import assert from 'node:assert/strict';
import test from 'node:test';
import { buildExam, finishStep, lessonOf, packLesson, startLesson, unpackLesson } from './lesson.js';
import { pictured, pictureOf } from './pictures.js';
import { calendarFile, googleCalendarLink } from './reminder.js';

const LETTERS = [...'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ'];
const word = (i, more = {}) => {
  const displayWord = `word${'abcdefghijklmnopqrstuvwxyz'[i % 26]}${i}`;
  return { item: { id: `id${i}`, displayWord, georgian: LETTERS[i % 33].repeat(3 + Math.floor(i / 33)), definition: `Meaning ${i}`, partOfSpeech: 'Noun', level: 'B1', state: 'Unseen', ...more }, synonyms: [], antonyms: [], phrases: [], examples: [],
    gaps: [{ text: `The ___ is here, number ${i}.`, answer: displayWord, georgian: null }] };
};
const set = (n) => ({ words: Array.from({ length: n }, (_, i) => word(i)), others: Array.from({ length: 30 }, (_, i) => word(i + 60).item) });
const ids = (s) => s.words.map((w) => w.item.id);
const outcome = (lesson, { missed = [], unsure = [] } = {}) => {
  const all = [...new Set(lesson.questions.map((q) => q.word.item.id))];
  return { right: new Set(all.filter((id) => !missed.includes(id))), missed: new Set(missed), unsure: new Set(unsure), correct: lesson.questions.filter((q) => !missed.includes(q.word.item.id)).length, scheduled: 1 };
};
const start = (s, more) => startLesson({ set: s, date: '2026-12-26', cards: ids(s), recall: ids(s), exam: ids(s), startedAt: 1, ...more });

test('a lesson goes from cards to recall, repeats only what was missed or unsure, and ends with the exam', () => {
  let lesson = start(set(8));
  assert.deepEqual([lesson.step, lesson.questions.length], ['cards', 8]);
  lesson = finishStep(lesson, outcome(lesson, { missed: ['id0', 'id1'], unsure: ['id2'] })).next;
  assert.equal(lesson.step, 'recall');
  assert.ok(lesson.questions.every((q) => q.recall), 'recall is what the review schedule needs');
  lesson = finishStep(lesson, outcome(lesson, { missed: ['id5'], unsure: ['id0'] })).next;
  assert.equal(lesson.step, 'repeat');
  assert.deepEqual(lesson.questions.map((q) => q.word.item.id).sort(), ['id0', 'id5'], 'a word typed right after its card was missed is no longer missed');
  lesson = finishStep(lesson, outcome(lesson)).next;
  assert.equal(lesson.step, 'exam');
  const { lesson: done, next } = finishStep(lesson, outcome(lesson, { missed: ['id3'] }));
  assert.equal(next, null);
  assert.deepEqual([done.scores.cards, done.scores.recall.right, done.missed, done.scheduled], [{ right: 5, of: 8 }, 6, ['id3'], 4]);
  assert.equal(done.scores.exam.of, 12);
});

test('nothing missed goes straight to the exam, and only reviews end without one', () => {
  let lesson = start(set(5));
  for (const step of ['recall', 'exam']) { lesson = finishStep(lesson, outcome(lesson)).next; assert.equal(lesson.step, step); }
  const s = set(4);
  const reviews = startLesson({ set: s, date: '2026-12-26', recall: ids(s), startedAt: 1 });
  assert.equal(reviews.step, 'recall');
  assert.equal(finishStep(reviews, outcome(reviews)).next, null);
  assert.equal(startLesson({ set: { words: [], others: [] }, date: '2026-12-26', startedAt: 1 }), null);
});

test('only the card of a word that is due counts as a review', () => {
  const s = { words: [word(1), word(2, { isDue: true, progress: { reviewCount: 3 } }), word(3, { isDue: true, progress: { reviewCount: 0 } })], others: set(1).others };
  const cards = start(s).questions;
  assert.deepEqual(cards.filter((q) => q.recall).map((q) => q.word.item.id), ['id2']);
});

test('an exam mixes kinds, never asks the same thing twice, and has the difficult words', () => {
  for (const n of [1, 2, 3, 4, 5, 7, 12, 40]) {
    const s = set(n);
    const exam = buildExam(s.words, s.others, 12, ['id0']);
    assert.equal(exam.length, Math.min(12, n * 2));
    assert.equal(new Set(exam.map((q) => `${q.word.item.id} ${q.ask}`)).size, exam.length, `${n} words`);
    assert.ok(exam.some((q) => q.word.item.id === 'id0'));
    if (n >= 5) assert.deepEqual([...new Set(exam.map((q) => q.ask))].sort(), ['Complete the sentence', 'Listen and spell it', 'Say it in English', 'What does it mean?', 'Which word fits?']);
  }
});

test('a lesson survives being kept on the device', () => {
  const lesson = finishStep(start(set(6)), { right: new Set(['id1']), missed: new Set(['id2']), unsure: new Set() }).next;
  assert.deepEqual(unpackLesson(JSON.parse(JSON.stringify(packLesson(lesson)))), JSON.parse(JSON.stringify(lesson)));
  assert.equal(typeof packLesson(lesson).questions[0].word, 'number');
});

test('a lesson takes what is left of today, and all of a past day', () => {
  const planned = (id, isStudied, movedTo = null) => ({ item: { id }, isStudied, movedTo });
  const day = { today: '2026-12-26', counts: { date: '2026-12-26' }, words: [planned('done', true), planned('open', false)], reviews: [{ item: { id: 'due' }, wasCorrect: null }, { item: { id: 'reviewed' }, wasCorrect: true }] };
  assert.deepEqual(lessonOf(day), { cards: ['open'], recall: ['open', 'due'], exam: ['done', 'open'], left: 1, due: 1 });
  assert.deepEqual(lessonOf({ ...day, words: [planned('done', true)], reviews: [day.reviews[1]] }), { cards: ['done'], recall: ['done'], exam: ['done'], left: 0, due: 0 });
  assert.deepEqual(lessonOf({ ...day, counts: { date: '2026-12-20' }, words: [] }).recall, ['due', 'reviewed']);
  assert.deepEqual(lessonOf({ ...day, counts: { date: '2026-12-20' } }).cards, ['done', 'open']);
});

test('pictures are only for nouns that have one', () => {
  assert.equal(pictureOf({ displayWord: 'Umbrella stand', partOfSpeech: 'Noun' }), undefined);
  assert.equal(pictureOf({ displayWord: 'water', partOfSpeech: 'Verb' }), undefined);
  assert.equal(pictureOf({ displayWord: 'Water', partOfSpeech: 'Noun' }), '💧');
  assert.equal(pictureOf({ displayWord: 'constructor', partOfSpeech: 'Noun' }), undefined);
  assert.equal(new Set(pictured).size, pictured.length);
});

test('a reminder repeats every day at the same local time', () => {
  const options = { date: '2026-12-26', time: '19:30', link: 'https://example.com/a?b=1' };
  const file = calendarFile(options);
  assert.match(file, /DTSTART:20261226T193000\r\nDTEND:20261226T195000\r\nRRULE:FREQ=DAILY\r\n/);
  assert.match(calendarFile({ ...options, time: '23:50' }), /DTEND:20261226T235900/);
  const link = new URL(googleCalendarLink(options));
  assert.deepEqual([link.searchParams.get('dates'), link.searchParams.get('recur'), link.searchParams.get('details')], ['20261226T193000/20261226T195000', 'RRULE:FREQ=DAILY', options.link]);
});
