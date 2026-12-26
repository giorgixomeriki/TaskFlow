/** Days and lists of the planner. Dates are the server's "2026-12-28", so the learner's own time zone decides what today is, on every device. */
const at = (date) => new Date(`${date}T00:00:00Z`);
const iso = (d) => d.toISOString().slice(0, 10);
const text = (date, options) => at(date).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });

export const addDays = (date, n) => { const d = at(date); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && !Number.isNaN(at(value).getTime()) && iso(at(value)) === value;

/** Monday to Sunday. */
export const weekOf = (date) => { const monday = addDays(date, -((at(date).getUTCDay() + 6) % 7)); return Array.from({ length: 7 }, (_, i) => addDays(monday, i)); };
/** The weeks that touch the month. */
export function monthOf(date) {
  const weeks = [weekOf(`${date.slice(0, 8)}01`)];
  while (addDays(weeks.at(-1)[6], 1).slice(0, 7) === date.slice(0, 7)) weeks.push(weekOf(addDays(weeks.at(-1)[6], 1)));
  return weeks;
}
export function addMonths(date, n) {
  const d = at(`${date.slice(0, 8)}01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return iso(d);
}

export const longDay = (date, withYear) => text(date, { weekday: 'long', day: 'numeric', month: 'long', ...(withYear && { year: 'numeric' }) });
/** Browsers differ about the comma. */
export const shortDay = (date) => text(date, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
export const monthName = (date) => text(date, { month: 'long', year: 'numeric' });
export const weekName = (days) => `${text(days[0], { day: 'numeric', month: 'short' })} to ${text(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}`;
export const nearName = (date, today) => ({ [today]: 'Today', [addDays(today, 1)]: 'Tomorrow', [addDays(today, -1)]: 'Yesterday' })[date];
export const dayName = (date, today) => nearName(date, today) ?? shortDay(date);
/** In the middle of a sentence. */
export const onDay = (date, today) => nearName(date, today)?.toLowerCase() ?? shortDay(date);

/**
 * @param {{id: string, from?: string}[]} words
 * @param {number} [perDay] spread over as many days as needed, this many on each
 */
export const planChanges = (words, date, perDay) => words.map((w, i) => ({ ...w, to: perDay ? addDays(date, Math.floor(i / perDay)) : date }));

const MOST_PLANNED = 30;
const MOST_REVIEWS = 20;
/** What one session of the day consists of: what is still to do, or everything once that is done. */
export function sessionOf(day) {
  const { today, counts: { date }, words, reviews } = day;
  const ids = (list) => list.map((w) => w.item.id);
  const waiting = ids(words.filter((w) => !w.isStudied && !w.movedTo));
  const due = ids(reviews.filter((r) => r.wasCorrect === null));
  if (date === today && (waiting.length || due.length)) return { left: waiting.length, due: due.length, wordIds: [...waiting.slice(0, MOST_PLANNED), ...due.slice(0, MOST_REVIEWS)] };
  return { left: 0, due: 0, wordIds: [...ids(words), ...ids(reviews)].slice(0, MOST_PLANNED + MOST_REVIEWS) };
}
