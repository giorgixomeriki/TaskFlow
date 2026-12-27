import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byCategory, byLevel, describeGrammar, filterTopics, opinionNote, parseMarks, plainText } from './grammar.js';
import { applyAnswers, runSource, startRun } from './offlineRun.js';

const topic = (slug, over) => ({ slug, title: slug, titleKa: 'არტიკლები', level: 'A2', category: 'Articles', order: 1, difficulty: 1, keywords: [], self: 'NotAssessed', isReviewDue: false, progress: { status: 'NotStarted', recentCorrect: 0, recentTotal: 0 }, ...over });
const topics = [
  topic('Articles: a, an, the', { keywords: ['a an the', 'არტიკლი'], order: 4 }),
  topic('Used to', { titleKa: 'used to', keywords: ['be used to', 'ადრე', 'მიჩვეული ვარ'], category: 'Tenses', level: 'B1', order: 16, difficulty: 3, self: 'Difficult' }),
  topic('Wish and if only', { titleKa: 'ნეტავ: I wish', keywords: ['wish'], category: 'Conditionals', level: 'B2', order: 26, isReviewDue: true, progress: { status: 'Practising' } }),
];
const found = (filters) => filterTopics(topics, filters).map((t) => t.order);

test('topics are found in English and Georgian, from the beginning of a word', () => {
  assert.deepEqual(found({ q: 'artic' }), [4]);
  assert.deepEqual(found({ q: 'ნეტავ' }), [26]);
  assert.deepEqual(found({ q: 'მიჩვეული' }), [16]);
  assert.deepEqual(found({ q: 'USED  to!' }), [16]);
  assert.deepEqual(found({ q: 'conditionals' }), [26]);
  assert.deepEqual(found({ q: 'zzz' }), []);
});

test('filters combine, and an own status and a shown one both work', () => {
  assert.deepEqual(found({}), [4, 16, 26]);
  assert.deepEqual(found({ level: 'B1', difficulty: '3' }), [16]);
  assert.deepEqual(found({ status: 'Difficult' }), [16]);
  assert.deepEqual(found({ status: 'Practising' }), [26]);
  assert.deepEqual(found({ review: '1', q: 'used' }), []);
  assert.deepEqual(byCategory(topics).map((c) => c.key), ['Tenses', 'Articles', 'Conditionals']);
  assert.deepEqual(byLevel(topics).map((l) => l.name), ['A2 Elementary', 'B1 Intermediate', 'B2 Upper intermediate']);
});

test('colour marks are read, and can be taken out', () => {
  assert.deepEqual(parseMarks('{s:She} {v:works} here.'), [{ role: 's', text: 'She' }, { text: ' ' }, { role: 'v', text: 'works' }, { text: ' here.' }]);
  assert.equal(plainText('{a:Does} {s:she} {v:work}?'), 'Does she work?');
});

test('an opinion and the answers are compared, not mixed', () => {
  assert.match(opinionNote(topic('x', { self: 'Known', progress: { status: 'NeedsWork', recentCorrect: 3, recentTotal: 8 } })), /only 3 of your last 8/);
  assert.equal(opinionNote(topic('x', { self: 'Learning' })), null);
});

test('a day of grammar in words', () => {
  assert.equal(describeGrammar(undefined), '');
  assert.equal(describeGrammar({ planned: [{ title: 'Articles', isStudied: true }], practised: [{ title: 'Wish' }], checkQuestions: 8, checkCorrect: 6 }), 'grammar: Articles (done), also practised: Wish, grammar exam 6 of 8');
});

// ---- Without a connection ----
const exercise = (key, type, skill, solution, over = {}) => ({ key, topicSlug: 'articles', difficulty: { Recognition: 1, Recall: 2, Production: 3 }[skill], seen: 0, item: { type, skill, text: key, purpose: 'Practice', canHint: true, ...over.item }, solution: { accept: null, correctAnswer: solution.answer, why: 'Because.', notes: null, hint: 'A hint.', ...solution }, ...over.top });
const pack = {
  guide: { topic: { slug: 'articles', title: 'Articles' }, lesson: { title: 'Articles', points: [] } },
  comparisons: [{ slug: 'a-an', title: 'a or an' }],
  exercises: [
    exercise('articles:1', 'Choice', 'Recognition', { answer: 'the', notes: { a: 'You both know it.' } }),
    exercise('articles:2', 'Fill', 'Recall', { answer: 'an' }),
    exercise('articles:3', 'Translate', 'Production', { answer: 'I do not have a car.', accept: ['I have no car.'] }),
    exercise('articles:4', 'Write', 'Production', { answer: 'My model text.' }),
    exercise('compare:a-an:1', 'Fill', 'Recall', { answer: 'a' }),
  ],
};
const ids = () => { let n = 0; return () => `id-${(n += 1)}`; };
const begin = (comparison) => {
  const stored = [];
  const kept = [];
  const newId = ids();
  const run = startRun(pack, comparison, newId);
  return { stored, kept, run, source: runSource(run, pack.exercises, { keep: (r) => kept.push(r), store: async (r) => { stored.push(r); }, newId }) };
};

test('an offline practice explains, practises, produces and gives a second chance', async () => {
  const { run, source, stored, kept } = begin();
  assert.deepEqual(run.items.map((i) => i.type), ['Lesson', 'Choice', 'Fill', 'Translate', 'Write']);
  const [lesson, choice, fill, translate, write] = run.items;
  await source.answer(lesson.id, {});
  assert.equal(stored.length, 0);
  const wrong = await source.answer(choice.id, { answer: 'a', confidence: 'Sure' });
  assert.deepEqual([wrong.feedback.isCorrect, wrong.feedback.choiceNote, wrong.retryItem.isRetry], [false, 'You both know it.', true]);
  await source.hint(fill.id);
  assert.equal((await source.answer(fill.id, { answer: ' AN ', confidence: 'Sure' })).feedback.isCorrect, true);
  assert.equal((await source.answer(translate.id, { answer: "I don't have a car", confidence: 'Sure' })).feedback.isCorrect, true);
  assert.equal((await source.answer(write.id, { answer: 'Mine.' })).feedback.isCorrect, null);
  await source.answer(wrong.retryItem.id, { answer: 'the', confidence: 'Sure' });
  assert.deepEqual(stored.map((r) => [r.key, r.isIndependent, r.isRetry]), [['articles:1', false, false], ['articles:2', false, false], ['articles:3', true, false], ['articles:4', null, false], ['articles:1', true, true]]);
  assert.ok(stored.every((r) => r.runId === run.id));
  const summary = await source.complete();
  assert.deepEqual([summary.firstTryCorrect, summary.firstTryTotal, summary.mistakes.length, summary.stepsDone, summary.stepsTotal], [2, 3, 1, 6, 6]);
  assert.equal(kept.at(-1), null);
});

test('a skipped exercise is neither a mistake nor an answer', async () => {
  const { run, source, stored } = begin();
  const { feedback, retryItem } = await source.answer(run.items[1].id, { answer: null, skip: true });
  assert.deepEqual([feedback.isSkipped, feedback.isCorrect, retryItem, stored.length], [true, null, null, 0]);
  assert.deepEqual([(await source.complete()).firstTryTotal, (await source.complete()).mistakes.length], [0, 0]);
});

test('answering the same step twice stores it once, also after coming back', async () => {
  const { run, source, stored, kept } = begin('a-an');
  assert.deepEqual(run.items.map((i) => i.key), ['compare:a-an:1']);
  await source.answer(run.items[0].id, { answer: 'a', confidence: 'Unsure' });
  const back = runSource(JSON.parse(JSON.stringify(kept.at(-1))), pack.exercises, { keep: () => {}, store: async (r) => { stored.push(r); } });
  assert.equal((await back.answer(run.items[0].id, { answer: 'an' })).feedback.isCorrect, true);
  assert.equal(stored.length, 1);
});

test('the next practice starts with what is new or was missed', () => {
  const after = applyAnswers(pack, [{ key: 'articles:2', isIndependent: true }, { key: 'articles:1', isIndependent: false }, { key: 'articles:1', isIndependent: true, isRetry: true }]);
  assert.deepEqual(after.exercises.slice(0, 3).map((e) => e.seen), [1, 2, 0]);
  assert.equal(applyAnswers(pack, [{ key: 'other:1', isIndependent: true }]), pack);
});

test('a whole phrase counts for more than its words apart', () => {
  const list = [topic('first', { order: 1, keywords: ['if i had', 'they were'] }), topic('second', { order: 2, keywords: ['advice', 'say if i were you'] })];
  assert.deepEqual(filterTopics(list, { q: 'if i were' }).map((t) => t.order), [2, 1]);
});
