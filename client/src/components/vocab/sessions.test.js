import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPractice } from './exercises.js';
import { buildDay, buildMarathon, compareQuestions, formQuestions, listenSteps, pack, plainStory, rolesOf, storyParts, storyQuestions, unpack, updateBest, updateMissed } from './sessions.js';

const GEORGIAN = [...'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ'];
const item = (i, more = {}) => ({ id: `id${i}`, displayWord: `word${'abcdefghijklmnopqrstuvwxyz'[i % 26]}${i}`, georgian: GEORGIAN[i % 33].repeat(3 + Math.floor(i / 33)), definition: `Meaning ${i}`, partOfSpeech: 'Noun', level: 'B1', state: 'Unseen', ...more });
const word = (i, more) => {
  const it = item(i, more);
  return { item: it, synonyms: [], antonyms: [], phrases: [{ displayWord: `heavy ${it.displayWord}`, georgian: 'ძლიერი' }], register: i % 2 ? 'Formal' : null,
    examples: [{ englishText: `We often see the ${it.displayWord} here.`, georgianTranslation: 'ხშირად ვხედავთ.' }, { englishText: `Nobody likes that old ${it.displayWord} much.`, georgianTranslation: 'არავის მოსწონს.' }],
    gaps: [{ text: 'We often see the ___ here.', answer: it.displayWord, georgian: null }, { text: 'Nobody likes that old ___ much.', answer: it.displayWord, georgian: null }] };
};
const set = (n) => ({ words: Array.from({ length: n }, (_, i) => word(i)), others: Array.from({ length: 30 }, (_, i) => item(i + 60)) });

test('a day reviews first, meets every new word before asking for it, and checks it in a sentence not seen before', () => {
  const s = set(12);
  const roles = [...Array(4).fill('Review'), ...Array(6).fill('New'), 'Missed', 'Difficult'];
  const day = buildDay(s, roles, 30);
  const stages = [...new Set(day.map((q) => q.stage))];
  assert.deepEqual(stages, ['Review', 'New words', 'Difficult words', 'Listening', 'In use', 'Your own words', 'Final check']);
  s.words.slice(4, 10).forEach((w) => {
    const asked = day.filter((q) => q.word === w);
    assert.equal(asked[0].kind, 'intro');
    assert.ok(asked.some((q) => q.recall));
    assert.ok(asked.at(-1).isNewContext);
    const last = asked.at(-1).prompt.replace('___', w.item.displayWord);
    assert.ok(asked.slice(0, -1).every((q) => q.full !== last && q.prompt !== asked.at(-1).prompt), 'the last sentence was not used before');
    assert.equal(asked[0].examples, 1);
  });
  s.words.slice(0, 4).forEach((w) => assert.ok(day.find((q) => q.word === w).recall, 'a review begins with recall, which the schedule needs'));
});

test('a day works with only new words, only reviews, or nothing', () => {
  assert.ok(buildDay(set(3), Array(3).fill('New'), 10).length > 8);
  assert.equal(buildDay(set(6), Array(6).fill('Review'), 10).at(-1).stage, 'Final check');
  assert.deepEqual(buildDay({ words: [], others: [] }, [], 10), []);
});

test('words the learner picked are new until they have been reviewed', () => {
  assert.deepEqual(rolesOf([word(1), word(2, { progress: { reviewCount: 3 }, isDue: true }), word(3, { progress: { reviewCount: 3 } })]), ['New', 'Review', 'Refresh']);
});

const family = { key: 'succeed', members: [
  { text: 'succeed', type: 'Verb', example: 'You will succeed.' }, { text: 'success', type: 'Noun', example: 'It was a success.' },
  { text: 'successful', type: 'Adjective', example: 'A successful shop.' }, { text: 'unsuccessful', type: 'Adjective', example: 'It was unsuccessful.' }] };

test('a marathon has the length asked for, mixes kinds, and never asks the same thing twice', () => {
  for (const [n, length] of [[50, 100], [50, 25], [12, 50], [3, 10]]) {
    const questions = buildMarathon(set(n), [family], length);
    assert.equal(questions.length, length, `${n} words`);
    const keys = questions.filter((q) => q.kind !== 'match').map((q) => `${q.ask}|${q.prompt}|${q.answer ?? q.right}`);
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(new Set(questions.map((q) => q.ask ?? q.kind)).size >= 5);
  }
  assert.deepEqual(buildMarathon(set(0), [], 10), []);
});

test('only one form of a family fits each question', () => {
  const questions = formQuestions(family);
  questions.forEach((q) => assert.ok(q.prompt.includes('___'), q.prompt));
  assert.deepEqual(questions.filter((q) => q.kind === 'type').map((q) => q.answer), ['success'], 'two adjectives would both be right');
  assert.equal(questions.filter((q) => q.right === 'successful').length, 1);
});

test('comparisons explain each answer', () => {
  const [q] = compareQuestions({ questions: [{ text: 'He ___ me.', options: ['said', 'told'], answer: 'told', why: 'A person follows.' }] });
  assert.equal(q.full, 'He told me.');
  assert.equal(q.why, 'A person follows.');
});

const story = { title: 'T', text: ['We had a [journey|journey]. He [ran out of|run out of] salt, so I went home early. “Come [back|back]!” he said.'], questions: [{ ask: 'Why?', options: ['a', 'b', 'c'], answer: 'a' }] };
test('stories are split into text and target words, and ask for the form that was used', () => {
  assert.deepEqual(storyParts(story.text[0]).filter((p) => p.target).map((p) => p.target), ['journey', 'run out of', 'back']);
  assert.ok(!/[[\]|]/.test(plainStory(story.text[0])));
  const questions = storyQuestions(story, { journey: { georgian: 'მოგზაურობა' } });
  assert.ok(questions.some((q) => q.answer === 'ran out of'));
  questions.forEach((q) => assert.ok(!/[[\]|]/.test(q.prompt), q.prompt));
});

test('a session survives being stored as text', () => {
  const questions = [...buildDay(set(8), Array(8).fill('New'), 15), ...buildMarathon(set(8), [family], 10)];
  const back = unpack(JSON.parse(JSON.stringify(pack({ questions, at: 3 }))));
  assert.equal(back.at, 3);
  assert.deepEqual(back.questions, JSON.parse(JSON.stringify(questions)));
  const [a, b] = back.questions.filter((q) => q.word?.item.id === 'id0');
  assert.equal(a.word, b.word, 'still one word');
});

test('missed and uncertain words wait until they are right without help', () => {
  const first = updateMissed([], { missed: new Set(['a', 'text:x']), unsure: new Set(['b']), right: new Set(['b', 'c']) });
  assert.deepEqual(first, ['a', 'b']);
  assert.deepEqual(updateMissed(first, { missed: new Set(['d']), unsure: new Set(), right: new Set(['b']) }), ['d', 'a']);
});

test('a best needs enough different words', () => {
  assert.equal(updateBest({}, { length: 50, right: 50, words: 5 }).isBest, false);
  const { bests, isBest } = updateBest({ 10: 70 }, { length: 10, right: 8, words: 10 });
  assert.ok(isBest);
  assert.equal(bests[10], 80);
  assert.equal(updateBest(bests, { length: 10, right: 8, words: 10 }).isBest, false);
});

test('listening leaves a silent gap when there is no Georgian voice', () => {
  const settings = { repeat: 2, pause: 'short', withGeorgian: true, hasGeorgianVoice: false };
  const steps = listenSteps(word(1), settings);
  assert.equal(steps.filter((s) => s.show === 'word').length, 2);
  assert.equal(steps.find((s) => s.show === 'meaning').say, undefined);
  assert.equal(listenSteps(word(1), { ...settings, hasGeorgianVoice: true }).find((s) => s.show === 'meaning').lang, 'ka');
  assert.ok(!listenSteps(word(1), { ...settings, withGeorgian: false }).some((s) => s.show === 'meaning'));
});

test('the context trainer types a sentence other than the one shown', () => {
  const { questions } = buildPractice('trainer', set(4), 4);
  assert.equal(questions.filter((q) => q.isNewContext).length, 4);
  assert.ok(questions.some((q) => q.ask === 'Where does it belong?'));
  assert.equal(questions.at(-1).kind, 'write');
});
