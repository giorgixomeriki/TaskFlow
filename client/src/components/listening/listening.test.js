import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { applyChanges, calendarOf, clock, compareWords, emptyItem, findResources, forGrammar, gapParts, gradeAnswers, lineAt, paragraphs, resourcesOf, weekOfListening } from './listening.js';

const CONTENT = new URL('../../../../personal-english-coach/backend/src/PersonalEnglishCoach.Application/Listening/Content/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, CONTENT), 'utf8'));
const lessons = readdirSync(new URL('Lessons/', CONTENT)).map((f) => read(`Lessons/${f}`));
const library = resourcesOf({ videos: read('resources.json'), lessons });
const nothing = () => null;

test('every lesson can be done: gaps fit their lines, and the right answers are accepted', () => {
  lessons.forEach((l) => {
    l.gaps.forEach((g) => assert.equal(gapParts(l.lines[g.line].text, g.words).filter((p) => p.word).length, g.words.length, `${l.slug} line ${g.line}`));
    const all = [
      ['Questions', l.questions.map((q, index) => ({ index, text: q.answer }))],
      ['Gaps', l.gaps.map((g, index) => ({ index, text: g.words.join('|') }))],
      ['Dictation', l.dictation.map((index) => ({ index, text: l.lines[index].text.toLowerCase().replace(/[.,!?]/g, '') }))],
    ];
    all.forEach(([activity, answers]) => gradeAnswers(l, activity, answers).forEach((a) => assert.ok(a.isCorrect, `${l.slug} ${activity} ${a.index}`)));
    l.questions.forEach((q) => assert.equal(q.options.filter((o) => o === q.answer).length, 1, `${l.slug}: ${q.prompt}`));
  });
});

test('a wrong answer is wrong', () => {
  const l = lessons.find((x) => x.slug === 'standup-qa');
  assert.equal(gradeAnswers(l, 'Questions', [{ index: 0, text: 'nonsense' }])[0].isCorrect, false);
  assert.equal(gradeAnswers(l, 'Gaps', [{ index: 0, text: '' }])[0].isCorrect, false);
  assert.equal(gradeAnswers(l, 'Dictation', [{ index: 0, text: 'evening everyone' }])[0].isCorrect, false);
});

test('dictation shows which words were missed', () => {
  const heard = (given, expected) => compareWords(given, expected).map((w) => (w.isHeard ? w.word : `[${w.word}]`)).join(' ');
  assert.equal(heard('i found bugs and two are fixed', 'I found four bugs, and two of them are fixed.'), 'I found [four] bugs, and two [of] [them] are fixed.');
  assert.equal(heard('', 'Any blockers?'), '[Any] [blockers?]');
  assert.equal(heard('extra words any blockers', 'Any blockers?'), 'Any blockers?');
  assert.equal(heard("it's fine", 'It’s – fine.'), 'It’s – fine.');
});

test('a gap is a whole word, in the order of the line', () => {
  assert.deepEqual(gapParts('He is this, is it?', ['is', 'it']), ['He ', { gap: 0, word: 'is' }, ' this, is ', { gap: 1, word: 'it' }, '?']);
  assert.deepEqual(gapParts('Stop.', ['Stop']), [{ gap: 0, word: 'Stop' }, '.']);
});

test('search and filters', () => {
  const find = (filters) => findResources(library, filters, nothing, 'B2');
  assert.equal(find({}).length, library.length);
  assert.equal(find({})[0].level, 'B2');
  assert.ok(find({ level: 'C1' }).every((r) => r.level === 'C1'));
  assert.ok(find({ q: 'api interview' }).some((r) => r.slug === 'api-interview'));
  assert.ok(find({ length: 'short' }).every((r) => r.seconds < 300));
  const short = find({ sort: 'short' });
  assert.ok(short[0].seconds <= short.at(-1).seconds);
  const done = library[0].key;
  assert.deepEqual(findResources(library, { state: 'done' }, (key) => (key === done ? { completedAt: 'x' } : null)).map((r) => r.key), [done]);
});

test('every grammar topic has at least two things to watch or hear', () => {
  const topics = readdirSync(new URL('../../Practice/Content/Topics/', CONTENT)).map((f) => f.replace('.json', ''));
  assert.equal(topics.length, 100);
  topics.forEach((slug) => { const { explain, hear, practise } = forGrammar(library, slug, 'B2'); assert.ok(explain.length + hear.length + practise.length >= 2, slug); });
});

test('changes to an item look at once as the server will store them', () => {
  const item = applyChanges(emptyItem('v:a'), { Favorite: 'true', Position: '42', Bookmarks: '[{"seconds":3,"label":"x"}]', Planned: '2026-12-28' });
  assert.deepEqual([item.isFavorite, item.positionSeconds, item.bookmarks[0].label, item.plannedOn], [true, 42, 'x', '2026-12-28']);
  assert.equal(applyChanges(item, { Favorite: null, Bookmarks: null }).bookmarks.length, 0);
});

test('lines, paragraphs and times', () => {
  const l = lessons.find((x) => x.slug === 'watching-grass-grow');
  assert.equal(lineAt(l.lines, l.lines[3].start + 0.2), 3);
  assert.equal(lineAt(l.lines, 0), 0);
  assert.equal(paragraphs(l.lines).flatMap((p) => p.lines).length, l.lines.length);
  assert.equal(clock(125.7), '2:05');
});

test('the week and the calendar', () => {
  const days = [{ date: '2026-12-21', seconds: 60, exercises: 0 }, { date: '2026-12-22', seconds: 900, exercises: 0 }, { date: '2026-12-23', seconds: 0, exercises: 1 }];
  assert.deepEqual(weekOfListening(days, '2026-12-24').map((d) => d.isDone), [false, true, true, false, false, false, false]);
  const calendar = calendarOf(days, '2026-12-24', 15);
  assert.equal(calendar.length, 12);
  assert.deepEqual(calendar.at(-1).map((d) => d.heat), [1, 3, 1, 0, 0, 0, 0]);
});
