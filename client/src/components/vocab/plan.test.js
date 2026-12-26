import assert from 'node:assert/strict';
import test from 'node:test';
import { addDays, addMonths, dayName, isDate, monthOf, planChanges, sessionOf, weekOf } from './plan.js';

test('weeks start on Monday and cross months and years', () => {
  assert.deepEqual([weekOf('2027-01-01')[0], weekOf('2027-01-01')[6]], ['2026-12-28', '2027-01-03']);
  assert.equal(weekOf('2026-12-27')[0], '2026-12-21');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
});

test('a month is the weeks that touch it', () => {
  assert.equal(monthOf('2026-12-26').length, 5);
  assert.equal(monthOf('2027-02-10').length, 4); // starts on a Monday, 28 days
  assert.equal(monthOf('2026-08-31').length, 6);
  assert.equal(addMonths('2027-01-31', 1), '2027-02-01');
  assert.equal(addMonths('2026-01-15', -1), '2025-12-01');
});

test('only real dates are accepted from the address', () => {
  assert.ok(isDate('2028-02-29'));
  for (const wrong of ['2027-02-29', '2026-13-01', 'sort', undefined, '2026-1-1']) assert.ok(!isDate(wrong));
});

test('days near today have names', () => {
  assert.deepEqual(['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'].map((d) => dayName(d, '2026-12-26')), ['Yesterday', 'Today', 'Tomorrow', 'Mon 28 Dec']);
});

test('a big group is spread over days, and keeps where it came from', () => {
  const words = ['a', 'b', 'c'].map((id) => ({ id, from: '2026-12-26' }));
  assert.deepEqual(planChanges(words, '2026-12-31', 2).map((c) => c.to), ['2026-12-31', '2026-12-31', '2027-01-01']);
  assert.deepEqual(planChanges(words.slice(0, 1), '2026-12-31'), [{ id: 'a', from: '2026-12-26', to: '2026-12-31' }]);
});

test('a session takes what is left of today, and all of a past day', () => {
  const word = (id, isStudied, movedTo = null) => ({ item: { id }, isStudied, movedTo });
  const day = { today: '2026-12-26', counts: { date: '2026-12-26' }, words: [word('done', true), word('open', false)], reviews: [{ item: { id: 'due' }, wasCorrect: null }, { item: { id: 'reviewed' }, wasCorrect: true }] };
  assert.deepEqual(sessionOf(day), { left: 1, due: 1, wordIds: ['open', 'due'] });
  assert.deepEqual(sessionOf({ ...day, words: [word('done', true)], reviews: [day.reviews[1]] }).wordIds, ['done', 'reviewed']);
  assert.deepEqual(sessionOf({ ...day, counts: { date: '2026-12-20' }, words: [word('a', false), word('b', false, '2026-12-21')] }).wordIds, ['a', 'b', 'due', 'reviewed']);
});
