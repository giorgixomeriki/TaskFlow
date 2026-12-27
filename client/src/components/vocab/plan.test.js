import assert from 'node:assert/strict';
import test from 'node:test';
import { activityOf, addDays, addMonths, dayName, isDate, monthOf, planChanges, weekOf, yearOf, yearSummary } from './plan.js';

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

test('spreading leaves room for what is already planned', () => {
  const words = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  assert.deepEqual(planChanges(words, '2026-12-30', 2, { '2026-12-30': 1, '2026-12-31': 7 }).map((c) => c.to), ['2026-12-30', '2027-01-01', '2027-01-01', '2027-01-02']);
});

test('the colour of a day follows what was done, not what was planned', () => {
  const level = (studied, reviews, date = '2026-12-20') => activityOf({ date, planned: 30, studied, reviews }, '2026-12-26');
  assert.deepEqual([level(0, 0), level(1, 0), level(3, 2), level(10, 0), level(15, 9)], [0, 1, 2, 3, 4]);
  assert.equal(level(0, 12, '2026-12-26'), 0, 'reviews that still wait are not activity');
});

test('a year is 53 whole weeks that end with this one', () => {
  const weeks = yearOf('2026-12-26');
  assert.equal(weeks.length, 53);
  assert.equal(new Set(weeks.flat()).size, 371);
  assert.deepEqual([weeks[0][0], weeks.at(-1)[0], weeks.at(-1)[6]], ['2025-12-22', '2026-12-21', '2026-12-27']);
});

test('the year counts what was done, and today does not break a run', () => {
  const day = (date, studied, reviews = 0) => ({ date, planned: 9, studied, reviews });
  const days = [day('2026-12-20', 1), day('2026-12-21', 2), day('2026-12-22', 0, 3), day('2026-12-23', 0), day('2026-12-24', 4), day('2026-12-25', 5), day('2026-12-26', 0, 7), day('2026-12-27', 0, 8)];
  assert.deepEqual(yearSummary(days, '2026-12-26'), { studied: 12, reviews: 3, minutes: 0, active: 5, longest: 3, current: 2 });
  assert.equal(yearSummary(days, '2026-12-24').current, 1);
});

test('minutes of listening count for the colour and the run of days', () => {
  const day = (date, minutes) => ({ date, planned: 0, studied: 0, reviews: 0, minutes });
  assert.equal(activityOf(day('2026-12-20', 12), '2026-12-26'), 3);
  const { minutes, active, current } = yearSummary([day('2026-12-25', 6), day('2026-12-26', 3)], '2026-12-26');
  assert.deepEqual([minutes, active, current], [9, 2, 2]);
});
