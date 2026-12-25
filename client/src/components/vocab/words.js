/** Names for the values the API uses, in one place so every screen says the same thing. */
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const TYPES = {
  Noun: 'Noun', Verb: 'Verb', Adjective: 'Adjective', Adverb: 'Adverb', PhrasalVerb: 'Phrasal verb', Idiom: 'Idiom', Collocation: 'Collocation',
  Phrase: 'Phrase', Expression: 'Expression', Preposition: 'Preposition', Conjunction: 'Conjunction', Pronoun: 'Pronoun', Determiner: 'Determiner', Interjection: 'Interjection',
};
export const MULTI_WORD = ['PhrasalVerb', 'Idiom', 'Collocation', 'Phrase', 'Expression'];

/** What the learner says. The order is also the order of the number keys. */
export const STATUSES = { Known: 'Known', Familiar: 'Familiar', Learning: 'Learning', Difficult: 'Difficult', Unknown: 'Unknown', NotAssessed: 'Not assessed' };
export const STATUS_ORDER = ['Known', 'Familiar', 'Learning', 'Difficult', 'Unknown'];
export const STATUS_KEYS = { 1: 'Known', 2: 'Familiar', 3: 'Learning', 4: 'Difficult', 5: 'Unknown', 0: 'NotAssessed' };
/** What review answers prove. */
export const STAGE_NAMES = { Unseen: 'Never studied', Added: 'Added, not tested', Recognized: 'Practised', Recalled: 'Recalled', Retained: 'Mastered' };
export const STATES = { Unseen: 'Not in My Words', Learning: 'Reviewed often', Review: 'Reviewed now and then', Mastered: 'Reviewed rarely', Paused: 'Reviews paused' };
export const FLAGS = {
  InMyWords: 'My Words', Due: 'Due for review', Difficult: 'Difficult or often forgotten', Forgotten: 'Missed before', Saved: 'Saved', Studied: 'Studied before', RecentlyAdded: 'Added in the last 2 weeks', Own: 'Added by me',
};
export const FIELDS = { General: 'General English', Professional: 'Professional English' };
export const SORTS = {
  Relevance: 'Best match', Alphabetical: 'A to Z', Easiest: 'Easiest first', Hardest: 'Hardest first', RecentlyAdded: 'Recently added', RecentlyStudied: 'Recently studied',
  MostForgotten: 'Most forgotten', NextReview: 'Next review',
};

/** "qa" and "law-contracts" as a person would write them. */
const TOPIC_NAMES = { qa: 'QA and testing', apis: 'APIs', 'technology-ai': 'Technology and AI', 'everyday-english': 'Everyday English', 'general-english': 'General English' };
export const topicName = (slug) => TOPIC_NAMES[slug] ?? (slug.charAt(0).toUpperCase() + slug.slice(1)).replaceAll('-', ' ').replace(/ english$/, ' English');

export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

const DAY = 24 * 60 * 60 * 1000;
export function whenText(iso) {
  if (!iso) return 'now';
  const days = Math.round((new Date(iso).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY);
  if (days === 0) return new Date(iso) <= new Date() ? 'now' : 'later today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

export const messageOf = (error, fallback) => {
  const { errors, detail } = error?.response?.data ?? {};
  return Object.values(errors ?? {})[0]?.[0] ?? (error?.response?.status < 500 ? detail : null) ?? fallback;
};

/** Plain form for comparing answers: case, spacing and punctuation aren't mistakes. */
export const plain = (text) => (text ?? '').toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();

/**
 * Translations often end with an explanation after a dash, or repeat the English
 * word in brackets, which would give away the answer in an exercise.
 */
export const shortGeorgian = (text) => {
  const short = text.split(' — ')[0].replace(/\s*\([^()]*[A-Za-z]{2,}[^()]*\)/g, '').trim();
  return short || text;
};

export function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
