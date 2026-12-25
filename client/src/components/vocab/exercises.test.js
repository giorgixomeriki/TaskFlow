import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITIES, buildPractice, clashes, withoutWord } from './exercises.js';
import { plain, shortGeorgian } from './words.js';

const item = (displayWord, georgian, more = {}) => ({ id: displayWord, displayWord, georgian, definition: `Meaning of ${displayWord}`, partOfSpeech: 'Noun', level: 'B1', state: 'Unseen', ...more });
const word = (displayWord, georgian, { synonyms = [], antonyms = [], ...more } = {}) => ({
  item: item(displayWord, georgian, more), synonyms, antonyms,
  examples: [{ englishText: `We often see the ${displayWord} here.`, georgianTranslation: 'ხშირად ვხედავთ აქ.' }],
  gaps: [{ text: 'We often see the ___ here.', answer: displayWord, georgian: 'ხშირად ვხედავთ აქ.' }],
});
const set = {
  words: [
    word('decision', 'გადაწყვეტილება', { synonyms: ['resolution'] }), word('money', 'ფული'), word('school', 'სკოლა'), word('family', 'ოჯახი'), word('large', 'დიდი', { partOfSpeech: 'Adjective', antonyms: ['small'] }),
    word('give up', 'დანებება, თავის დანებება', { partOfSpeech: 'PhrasalVerb' }), word('save money', 'ფულის დაზოგვა', { partOfSpeech: 'Collocation' }),
  ],
  others: [
    item('resolution', 'გადაწყვეტა'), item('choice', 'გადაწყვეტილება, არჩევანი'), item('house', 'სახლი'), item('road', 'გზა'), item('water', 'წყალი'), item('tree', 'ხე'), item('small', 'პატარა', { partOfSpeech: 'Adjective' }),
    item('take a break', 'შესვენება', { partOfSpeech: 'Collocation' }), item('pay attention', 'ყურადღების მიქცევა', { partOfSpeech: 'Collocation' }), item('catch a cold', 'გაციება', { partOfSpeech: 'Collocation' }),
  ],
};

test('every activity makes questions, and each has exactly one right option', () => {
  for (const activity of Object.keys(ACTIVITIES)) {
    const { questions, words } = buildPractice(activity, set, 10);
    assert.ok(questions.length > 0, activity);
    assert.ok(words.length > 0, activity);
    for (const q of questions.filter((x) => x.kind === 'choose')) {
      assert.equal(q.options.filter((o) => plain(o) === plain(q.right)).length, 1, `${activity}: ${q.prompt}`);
      assert.equal(new Set(q.options.map(plain)).size, q.options.length, `${activity}: repeated option`);
    }
  }
});

test('a word that is also right is never a wrong option', () => {
  assert.ok(clashes(set.words[0], set.others[0]), 'a synonym');
  assert.ok(clashes(set.words[0], set.others[1]), 'the same Georgian meaning');
  assert.ok(!clashes(set.words[0], set.others[2]));
  for (let i = 0; i < 30; i += 1) {
    const q = buildPractice('meaning', { ...set, words: [set.words[0]] }, 1).questions[0];
    assert.ok(!q.options.includes('გადაწყვეტილება, არჩევანი'));
  }
});

test('questions do not contain their own answer', () => {
  assert.equal(shortGeorgian('რიცხვების გათვლა (run the numbers) — გამოთვლა'), 'რიცხვების გათვლა');
  assert.equal(withoutWord('The act of deciding; a decision made by a judge', 'decision').includes('decision'), false);
  assert.equal(withoutWord('To stop doing something', 'give up'), 'To stop doing something');
});

test('only recalling a word can move its review', () => {
  const recalls = new Set();
  for (const activity of Object.keys(ACTIVITIES)) {
    const { questions } = buildPractice(activity, set, 10);
    const moves = questions.some((q) => q.recall);
    assert.equal(moves, !!ACTIVITIES[activity].recall, activity);
    questions.filter((q) => q.recall).forEach((q) => recalls.add(q.kind));
  }
  assert.deepEqual([...recalls].sort(), ['card', 'type']);
});

test('tiles can always be put together to the answer', () => {
  for (const activity of ['letters', 'sentence']) {
    for (const q of buildPractice(activity, set, 10).questions) assert.deepEqual([...q.tiles].sort(), (q.join ? q.answer.split(q.join) : [...q.answer]).sort());
  }
});

test('matching never shows two words with the same meaning in one round', () => {
  const twins = { words: [word('start', 'დაწყება'), word('begin', 'დაწყება'), word('money', 'ფული'), word('road', 'გზა')], others: [] };
  for (const { words } of buildPractice('match', twins, 10).questions) assert.equal(new Set(words.map((w) => w.item.georgian)).size, words.length);
});

test('phrasal verbs hide the particle, not the verb', () => {
  const [q] = buildPractice('phrasal', set, 10).questions;
  assert.equal(q.prompt, 'give ___');
  assert.equal(q.right, 'up');
});
