import { matches } from '../../offline/grading.js';
import { addDays, weekOf } from '../vocab/plan.js';

export const HOME = '/english/listening';
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const LEVEL_ABOUT = {
  A1: 'Slow, short, everyday sentences', A2: 'Clear talk about familiar things', B1: 'The main points of normal, clear speech',
  B2: 'Longer talks and lively conversations', C1: 'Fast, natural speech and what is only implied', C2: 'Anything, also dense and abstract',
};
export const CATEGORIES = { Everyday: 'Everyday life', World: 'Ideas and the world', Grammar: 'Grammar', Pronunciation: 'Pronunciation', Business: 'Business English', QaIt: 'QA and IT', Interviews: 'Job interviews' };
export const PROFESSIONAL = ['Business', 'QaIt', 'Interviews'];
export const KINDS = { Lesson: 'Lesson with exercises', Explanation: 'Explanation', Conversation: 'Conversation', Shadowing: 'Shadowing', Podcast: 'Podcast', Talk: 'Talk', Story: 'Story' };
export const LENGTHS = { short: ['Up to 5 minutes', 0, 300], medium: ['5 to 10 minutes', 300, 600], long: ['Over 10 minutes', 600, Infinity] };
export const DIFFICULTIES = { 1: 'Too easy', 2: 'About right', 3: 'Too hard' };
export const UNDERSTOOD = { 1: 'Almost nothing', 2: 'A little', 3: 'About half', 4: 'Most of it', 5: 'Everything' };
export const DAILY_MINUTES = [5, 10, 15, 20, 30];
export const SKILLS = { Main: 'Main idea', Detail: 'Details', Inference: 'Reading between the lines', Language: 'Meaning of expressions', Dictation: 'Dictation', Gaps: 'Missing words' };

/** Videos and lessons in one list, with the same names for what they have in common. */
export function resourcesOf({ videos, lessons }) {
  return [
    ...lessons.map((l) => ({
      ...l, key: `l:${l.slug}`, isLesson: true, kind: 'Lesson', by: l.source ?? 'TaskFlow', subtitles: true, seconds: l.minutes * 60,
      grammar: l.grammar ?? [], vocabulary: l.vocabulary ?? [], hasRecording: !!l.source,
    })),
    ...videos.map((v) => ({ ...v, key: `v:${v.id}`, isLesson: false, by: v.channel, minutes: Math.max(1, Math.round(v.seconds / 60)), grammar: v.grammar ?? [], vocabulary: v.vocabulary ?? [] })),
  ];
}

export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export const lengthOf = (r) => (r.isLesson ? `about ${r.minutes} min` : clock(r.seconds));
export const timeText = (seconds) => { const m = Math.round(seconds / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };

const EMPTY = { isFavorite: false, isLater: false, completedAt: null, positionSeconds: 0, difficulty: null, understood: null, note: null, bookmarks: [], plannedOn: null };
export const emptyItem = (key) => ({ key, ...EMPTY });

const APPLY = {
  Favorite: (v) => ({ isFavorite: v === 'true' }), Later: (v) => ({ isLater: v === 'true' }), Completed: (v) => ({ completedAt: v }), Position: (v) => ({ positionSeconds: Number(v ?? 0) }),
  Difficulty: (v) => ({ difficulty: v && Number(v) }), Understood: (v) => ({ understood: v && Number(v) }), Note: (v) => ({ note: v }), Bookmarks: (v) => ({ bookmarks: v ? JSON.parse(v) : [] }), Planned: (v) => ({ plannedOn: v }),
};
/** What the server will make of these changes. */
export const applyChanges = (item, changes) => Object.entries(changes).reduce((next, [field, value]) => ({ ...next, ...APPLY[field](value ?? null) }), item);

/** The learner's marks on the downloaded copy, after what they did without a connection. */
export const applyToCopy = (copy, records) => records.filter((r) => r.key === `l:${copy.date}` && r.changes).reduce((next, r) => ({ ...next, item: applyChanges(next.item ?? emptyItem(r.key), r.changes) }), copy);

export const stateOf = (item) => (item?.completedAt ? 'done' : item?.positionSeconds > 0 ? 'started' : 'new');

const has = (list, value) => !value || list.includes(value);
/**
 * @param {object[]} resources
 * @param {{q?: string, level?: string, category?: string, kind?: string, length?: string, accent?: string, subtitles?: string, state?: string, grammar?: string, topic?: string, sort?: string}} filters
 * @param {(key: string) => object} itemOf
 * @param {string} level the learner's own
 */
export function findResources(resources, filters, itemOf, level = 'B1') {
  const words = (filters.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const [, from, to] = LENGTHS[filters.length] ?? [null, 0, Infinity];
  const found = resources.filter((r) => {
    const text = [r.title, r.by, r.intro, CATEGORIES[r.category], KINDS[r.kind], ...r.grammar, ...r.vocabulary].join(' ').toLowerCase().replaceAll('-', ' ');
    return words.every((w) => text.includes(w)) && has([r.level], filters.level) && has([r.category], filters.category) && has([r.kind], filters.kind) && has([r.accent], filters.accent)
      && has(r.grammar, filters.grammar) && has(r.vocabulary, filters.topic) && (!filters.subtitles || r.subtitles) && r.seconds >= from && r.seconds < to && (!filters.state || stateOf(itemOf(r.key)) === filters.state);
  });
  const distance = (r) => Math.abs(LEVELS.indexOf(r.level) - LEVELS.indexOf(level) - 0.1);
  const score = {
    short: (r) => r.seconds, long: (r) => -r.seconds, easy: (r) => LEVELS.indexOf(r.level), hard: (r) => -LEVELS.indexOf(r.level),
  }[filters.sort];
  // Near the learner's level first, what is done last, and in each group a lesson before every three videos.
  const seen = new Map();
  const best = (r) => {
    const group = distance(r) + (stateOf(itemOf(r.key)) === 'done' ? 10 : 0);
    const place = `${group} ${r.isLesson}`;
    const n = seen.get(place) ?? 0;
    seen.set(place, n + 1);
    return group * 1000 + (r.isLesson ? n * 3 : n + 0.5);
  };
  return found.map((r, i) => ({ r, i, s: (score ?? best)(r) })).sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.r);
}

/**
 * For a grammar lesson: explanations first, then where the grammar is heard in use. Near the learner's level in each.
 * @returns {{explain: object[], hear: object[], practise: object[]}}
 */
export function forGrammar(resources, slug, level) {
  const own = findResources(resources, { grammar: slug }, () => null, level);
  const isAbout = (r) => r.kind === 'Explanation' && ['Grammar', 'Pronunciation'].includes(r.category); // one about software testing only uses the grammar
  // The earlier a topic is named, the more something is about it.
  const close = (list) => list.map((r, i) => ({ r, s: i + 3 * r.grammar.indexOf(slug) })).sort((a, b) => a.s - b.s).map((x) => x.r);
  return { explain: close(own.filter(isAbout)), hear: close(own.filter((r) => !r.isLesson && !isAbout(r))), practise: close(own.filter((r) => r.isLesson)) };
}

// ---- Exercises ----

/** The device's own grading, the same as the server's. @returns {{index: number, isCorrect: boolean, text: string}[]} */
export function gradeAnswers(lesson, activity, answers) {
  const isRight = {
    Questions: ({ index, text }) => text?.trim() === lesson.questions[index].answer,
    Gaps: ({ index, text }) => { const given = (text ?? '').split('|'); const { words } = lesson.gaps[index]; return given.length === words.length && words.every((w, i) => matches(given[i], w)); },
    Dictation: ({ index, text }) => matches(text, lesson.lines[index].text),
  }[activity];
  return answers.map((a) => ({ ...a, isCorrect: isRight(a) }));
}

const bare = (word) => word.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

/** The right line word by word, with what the learner caught. Words in the wrong place count as missed. */
export function compareWords(given, expected) {
  const target = expected.split(/\s+/).filter(Boolean);
  const said = (given ?? '').split(/\s+/).map(bare).filter(Boolean);
  const size = Array.from({ length: target.length + 1 }, () => new Array(said.length + 1).fill(0));
  for (let i = target.length - 1; i >= 0; i -= 1) for (let j = said.length - 1; j >= 0; j -= 1) size[i][j] = bare(target[i]) === said[j] ? size[i + 1][j + 1] + 1 : Math.max(size[i + 1][j], size[i][j + 1]);
  let j = 0;
  return target.map((word, i) => {
    if (!bare(word)) return { word, isHeard: true }; // a dash on its own
    while (j < said.length && bare(word) !== said[j] && size[i][j + 1] === size[i][j]) j += 1;
    const isHeard = j < said.length && bare(word) === said[j];
    if (isHeard) j += 1;
    return { word, isHeard };
  });
}

/** A line cut into text and gaps. @returns {(string | {gap: number, word: string})[]} */
export function gapParts(text, words) {
  const parts = [];
  let rest = text;
  words.forEach((word, gap) => {
    const at = rest.search(new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu'));
    if (at < 0) return;
    parts.push(rest.slice(0, at), { gap, word });
    rest = rest.slice(at + word.length);
  });
  return [...parts, rest].filter((p) => p !== '');
}

/** Lines grouped as they were spoken: a paragraph, or one person's turn. @returns {{speaker?: string, lines: {text: string, index: number}[]}[]} */
export function paragraphs(lines) {
  const result = [];
  lines.forEach((line, index) => { if (line.starts || !result.length) result.push({ speaker: line.speaker, lines: [] }); result.at(-1).lines.push({ ...line, index }); });
  return result;
}

/** The line being spoken at that second of the recording. */
export function lineAt(lines, seconds) {
  let found = 0;
  lines.forEach((l, i) => { if (l.start <= seconds + 0.05) found = i; });
  return found;
}

// ---- Goals ----

export const minutesOn = (days, date) => Math.floor((days.find((d) => d.date === date)?.seconds ?? 0) / 60);
/** A day counts for the week once something was finished or two minutes were heard. */
export const countsAsDay = (d) => !!d && (d.exercises > 0 || d.seconds >= 120);
export function weekOfListening(days, today) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  return weekOf(today).map((date) => ({ date, isDone: countsAsDay(byDate.get(date)), isFuture: date > today }));
}
/** The last twelve weeks for the calendar, by weeks, with 0 to 4 for the colour. */
export function calendarOf(days, today, goalMinutes) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const monday = weekOf(today)[0];
  return Array.from({ length: 12 }, (_, i) => weekOf(addDays(monday, 7 * (i - 11)))).map((week) => week.map((date) => {
    const day = byDate.get(date);
    const part = (day?.seconds ?? 0) / 60 / goalMinutes;
    return { date, day, isFuture: date > today, heat: !day ? 0 : part >= 1.5 ? 4 : part >= 1 ? 3 : part >= 0.5 ? 2 : 1 };
  }));
}
export const percent = (correct, total) => (total ? Math.round((100 * correct) / total) : null);
