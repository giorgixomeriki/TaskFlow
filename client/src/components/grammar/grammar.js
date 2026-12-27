/** Names, search and small rules of the Grammar Studio. No React here, so that all of it can be tested. */
export const HOME = '/english/grammar';
export const CATEGORIES = {
  SentenceStructure: 'Sentence structure', Tenses: 'Tenses and aspect', Questions: 'Questions and negatives', Articles: 'Articles and nouns', Pronouns: 'Pronouns',
  Quantifiers: 'Quantifiers', Prepositions: 'Prepositions', Modals: 'Modal verbs', AdjectivesAdverbs: 'Adjectives and adverbs', Comparatives: 'Comparison',
  Passive: 'Active and passive', Conditionals: 'Conditionals and wishes', ReportedSpeech: 'Reported speech', RelativeClauses: 'Relative clauses',
  GerundsInfinitives: '-ing and to', LinkingWords: 'Linking words', ComplexSentences: 'Complex sentences', Register: 'Advanced grammar and register',
  Spoken: 'Natural spoken English', Professional: 'Professional English', QaIt: 'QA and IT communication', Interviews: 'Job interviews', GeorgianMistakes: 'Common mistakes of Georgian speakers',
};
/** Sections for a purpose rather than a piece of grammar. */
export const PURPOSES = ['GeorgianMistakes', 'Spoken', 'Professional', 'QaIt', 'Interviews'];
export const LEVELS = { A1: 'Beginner', A2: 'Elementary', B1: 'Intermediate', B2: 'Upper intermediate', C1: 'Advanced', C2: 'Near-native' };
export const STATUSES = { NotAssessed: 'Not assessed', Unknown: 'Unknown', Familiar: 'Familiar', Learning: 'Learning', Difficult: 'Difficult', Known: 'Known' };
/** What the answers show, never what the learner says. */
export const EVIDENCE = { NotStarted: 'Not practised', NeedsWork: 'Needs work', Practising: 'Practising', Strong: 'Strong' };
export const DIFFICULTIES = { 1: 'Easier', 2: 'Medium', 3: 'Harder' };
export const MINUTES = [10, 15, 20, 30];
export const UNCHECKED = 'The Georgian here hasn’t been checked by a native speaker yet.';

const simple = (text) => text.normalize('NFKC').toLowerCase().replace(/[‘’ʼ`]/g, "'").replace(/[^\p{L}\p{Nd}' ]+/gu, ' ').replace(/ +/g, ' ').trim();

/** How well a topic fits what was typed; 0 is not at all. Every typed word has to appear somewhere, in either language. */
export function relevance(topic, search) {
  const wanted = simple(search);
  if (!wanted) return 1;
  const titles = [topic.title, topic.titleKa].map(simple);
  const all = [...titles, ...topic.keywords.map(simple), simple(CATEGORIES[topic.category]), topic.level.toLowerCase()];
  if (!wanted.split(' ').every((word) => all.some((text) => text.split(' ').some((t) => t.startsWith(word)) || (word.length > 3 && text.includes(word))))) return 0;
  return titles.some((t) => t.startsWith(wanted)) ? 4 : all.includes(wanted) ? 3 : all.some((t) => t.includes(wanted)) ? 2 : 1;
}

/** @param {{q?: string, level?: string, category?: string, status?: string, difficulty?: string, review?: string}} filters */
export function filterTopics(topics, { q = '', level, category, status, difficulty, review }) {
  return topics
    .map((topic) => ({ topic, fit: relevance(topic, q) }))
    .filter(({ topic, fit }) => fit > 0 && (!level || topic.level === level) && (!category || topic.category === category) && (!difficulty || topic.difficulty === Number(difficulty))
      && (!status || topic.self === status || topic.progress.status === status) && (!review || topic.isReviewDue))
    .sort((a, b) => (q ? b.fit - a.fit : 0) || a.topic.order - b.topic.order)
    .map(({ topic }) => topic);
}

/** Only categories with something in them, in the order of the curriculum. */
export const byLevel = (topics) => Object.keys(LEVELS).map((key) => ({ key, name: `${key} ${LEVELS[key]}`, topics: topics.filter((t) => t.level === key) })).filter((l) => l.topics.length);
export const byCategory = (topics) => Object.keys(CATEGORIES).map((key) => ({ key, name: CATEGORIES[key], topics: topics.filter((t) => t.category === key) })).filter((c) => c.topics.length);

export const PARTS = { s: 'subject', a: 'helping verb', v: 'main verb', o: 'object', t: 'time', c: 'connecting word', k: 'key word' };

/** "{s:She} {v:works}" → parts with a role. Text between them has none. */
export function parseMarks(text) {
  const parts = [];
  let at = 0;
  for (const match of text.matchAll(/\{([savotck]):([^{}]+)\}/g)) {
    if (match.index > at) parts.push({ text: text.slice(at, match.index) });
    parts.push({ role: match[1], text: match[2] });
    at = match.index + match[0].length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}
export const plainText = (text) => parseMarks(text).map((p) => p.text).join('');

/** Where the opinion and the answers disagree, which is worth saying. */
export function opinionNote({ self, progress }) {
  const { status, recentCorrect: right, recentTotal: total } = progress;
  if (['Known', 'Familiar'].includes(self) && status === 'NeedsWork') return `You marked it as ${STATUSES[self].toLowerCase()}, but only ${right} of your last ${total} answers were right.`;
  if (['Unknown', 'Difficult'].includes(self) && status === 'Strong') return `You marked it as ${STATUSES[self].toLowerCase()}, but ${right} of your last ${total} answers were right. You know more than you think.`;
  if (self === 'Known' && status === 'NotStarted') return 'You marked it as known. A short check would show it.';
  return null;
}

/** Topics that were planned or practised on a day, for its list and for exams. */
export const slugsOf = (day) => [...new Set([...(day?.planned ?? []), ...(day?.practised ?? [])].filter((t) => t.answers > 0).map((t) => t.slug))];

/** One day's grammar in a few words, for the calendar. */
export function describeGrammar(day) {
  if (!day) return '';
  const { planned, practised, checkQuestions, checkCorrect } = day;
  const done = planned.filter((p) => p.isStudied).length;
  return [
    planned.length > 0 && `grammar: ${planned.map((p) => p.title).join(', ')}${done ? ` (${done === planned.length ? 'done' : `${done} of ${planned.length} done`})` : ''}`,
    practised.length > 0 && `${planned.length ? 'also ' : 'grammar '}practised: ${practised.map((p) => p.title).join(', ')}`,
    checkQuestions > 0 && `grammar exam ${checkCorrect} of ${checkQuestions}`,
  ].filter(Boolean).join(', ');
}
