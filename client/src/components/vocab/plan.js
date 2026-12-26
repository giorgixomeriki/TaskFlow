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
 * @param {number} [perDay] spread over as many days as needed, up to this many on each
 * @param {Record<string, number>} [planned] how many words the days already have
 */
export function planChanges(words, date, perDay, planned = {}) {
  if (!perDay) return words.map((w) => ({ ...w, to: date }));
  const changes = [];
  for (let day = date; changes.length < words.length; day = addDays(day, 1)) {
    const room = Math.max(0, perDay - (planned[day] ?? 0));
    changes.push(...words.slice(changes.length, changes.length + room).map((w) => ({ ...w, to: day })));
  }
  return changes;
}

/** 0 to 4, for the colour of a day in the month: words studied, and on past days reviews answered beside the plan. */
export function activityOf({ date, studied, reviews }, today) {
  const n = studied + (date < today ? reviews : 0);
  return [1, 5, 10, 20].filter((from) => n >= from).length;
}
