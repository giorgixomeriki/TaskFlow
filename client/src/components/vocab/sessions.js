import { MAKERS, PAIRS, firstOf, firstSeen, matchRounds } from './exercises.js';
import { plain, shuffle } from './words.js';

/**
 * Longer sessions put together from the exercises: the daily one, the
 * marathon, and those made from authored content. Pure, like exercises.js.
 */
const GROUP = 5; // new words met at a time
const OWN_SENTENCES = [[20, 1], [45, 2], [Infinity, 3]];
const CHECKED_AGAIN = 5;

const stage = (name, questions) => questions.filter(Boolean).map((q) => ({ ...q, stage: name }));
const groups = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
const inTurn = (words, kinds, set) => words.map((w, i) => firstOf(kinds[i % kinds.length], w, set));

/**
 * Reviews first, while attention is fresh; then new words in small groups,
 * each met, recognised and recalled; then listening, sentences and mistakes;
 * at the end every new word once more, in a sentence it hasn't been seen in.
 * @param {{words: object[], others: object[]}} set
 * @param {string[]} roles why each word is there, in the order of set.words
 */
export function buildDay(set, roles, minutes) {
  const as = (...wanted) => set.words.filter((_, i) => wanted.includes(roles[i]));
  const fresh = as('New');
  const reviews = shuffle(as('Review'));
  const extra = as('Missed', 'Difficult', 'Refresh');
  const known = [...reviews, ...extra];
  const some = (list, share) => shuffle(list).slice(0, Math.ceil(list.length * share));
  const [, own] = OWN_SENTENCES.find(([upTo]) => minutes <= upTo);

  const learn = groups(fresh, GROUP).flatMap((group) => [
    ...group.map((w) => firstSeen(['intro'], w, set)),
    ...shuffle(group.map((w) => MAKERS.meaning(w, set))),
    ...shuffle(inTurn(group, [['type'], ['firstGap', 'type']], set)),
  ]);
  const use = [
    ...some([...fresh, ...known], 0.4).map((w) => firstSeen(['sentence'], w, set)),
    ...some([...fresh, ...known], 0.4).map((w) => firstSeen(['phrase', 'collocation', 'phrasal', 'context'], w, set)),
  ];
  const lastCheck = fresh.length ? fresh : some(known, 1).slice(0, CHECKED_AGAIN);
  return [
    ...stage('Review', inTurn(reviews, [['type'], ['gap', 'type']], set)),
    ...stage('New words', learn),
    ...stage('Difficult words', shuffle(inTurn(extra, [['gap', 'type'], ['type']], set))),
    ...stage('Listening', some([...fresh, ...known], 0.3).map((w) => MAKERS.spell(w))),
    ...stage('In use', shuffle(use.filter(Boolean))),
    ...stage('Your own words', shuffle(fresh.length ? fresh : known).slice(0, own).map((w) => MAKERS.write(w))),
    ...stage('Final check', shuffle(lastCheck.map((w) => firstOf(['newGap', 'type'], w, set)))),
  ];
}

/** @returns {string[]} roles for words the learner picked themselves */
export const rolesOf = (words) => words.map((w) => (!w.item.progress?.reviewCount ? 'New' : w.item.isDue ? 'Review' : w.item.isDifficult ? 'Difficult' : 'Refresh'));

const MARATHON = [['type'], ['meaning'], ['sentence', 'letters'], ['spell'], ['gap'], ['definition'], ['phrase', 'collocation', 'phrasal', 'synonym', 'antonym'], ['word'], ['context']];

/** Kinds take turns; with fewer words than questions, a word comes back in another kind. */
export function buildMarathon(set, families, length) {
  if (!set.words.length) return [];
  const forms = shuffle(families.flatMap((f) => shuffle(formQuestions(f)).slice(0, 1)));
  const rounds = shuffle(matchRounds({ words: shuffle(set.words) }).filter((r) => r.words.length >= Math.min(PAIRS, 3)));
  const questions = [];
  const asked = new Set();
  for (let i = 0; questions.length < length && i < length * 6; i += 1) {
    const at = questions.length;
    const word = set.words[i % set.words.length];
    const round = Math.floor(i / set.words.length);
    const kinds = MARATHON[((i % set.words.length) + round * 4) % MARATHON.length];
    const q = at % 10 === 9 && forms.length ? forms.pop() : at % 10 === 4 && rounds.length ? rounds.pop() : firstOf([...kinds, 'type'], word, set);
    const key = q && `${q.ask}|${q.prompt}|${q.answer ?? q.right ?? ''}`;
    if (q && (q.kind === 'match' || !asked.has(key))) { asked.add(key); questions.push(q); }
  }
  return questions;
}

/** Stands in for a word the library doesn't have; its answers aren't kept. */
const looseWord = (displayWord, georgian = '') => ({ item: { id: `text:${displayWord}`, displayWord, georgian, definition: '' }, examples: [], gaps: [], synonyms: [], antonyms: [] });
export const isLibraryId = (id) => !id.startsWith('text:');

const NAMES = { Noun: 'noun', Verb: 'verb', Adjective: 'adjective', Adverb: 'adverb' };
const without = (sentence, word) => sentence.replace(new RegExp(`\\b${word}\\b`, 'i'), '___');

/** @param {{key: string, members: {text: string, type: string, example: string}[]}} family */
export function formQuestions(family) {
  const { members } = family;
  const others = (m) => shuffle(members.filter((o) => o !== m)).slice(0, 3).map((o) => o.text);
  const choose = members.map((m) => ({ kind: 'choose', word: looseWord(m.text), ask: 'Which form fits?', prompt: without(m.example, m.text), promptLang: 'en', right: m.text, options: shuffle([m.text, ...others(m)]), full: m.example, lang: 'en' }));
  // Only where one form has that part of speech is there a single right answer to type.
  const type = members.filter((m) => m !== members[0] && members.filter((o) => o.type === m.type).length === 1)
    .map((m) => ({ kind: 'type', word: looseWord(m.text), ask: `Make the ${NAMES[m.type]} from “${members[0].text}”`, prompt: without(m.example, m.text), promptLang: 'en', answer: m.text }));
  return [...choose, ...type];
}

export const compareQuestions = (comparison) => shuffle(comparison.questions).map((q) => ({
  kind: 'choose', word: looseWord(q.answer), ask: 'Which one fits?', prompt: q.text, promptLang: 'en', right: q.answer, options: q.options, why: q.why, full: q.text.replace('___', q.answer), lang: 'en',
}));

const MARK = /\[([^\]|]+)\|([^\]]+)\]/g;
/** @returns {({text: string, target?: string})[]} a paragraph in pieces; pieces with a target are words to learn */
export function storyParts(paragraph) {
  const parts = [];
  let at = 0;
  for (const m of paragraph.matchAll(MARK)) {
    if (m.index > at) parts.push({ text: paragraph.slice(at, m.index) });
    parts.push({ text: m[1], target: m[2] });
    at = m.index + m[0].length;
  }
  if (at < paragraph.length) parts.push({ text: paragraph.slice(at) });
  return parts;
}
export const plainStory = (paragraph) => paragraph.replace(MARK, '$1');

/** Understanding first, then the words: missing from the story's own sentences, and one sentence to rebuild. */
export function storyQuestions(story, items) {
  const wordFor = (target) => looseWord(target, items[target]?.georgian);
  const comprehension = story.questions.map((q) => ({ kind: 'choose', word: looseWord(q.answer), ask: 'What happened in the story?', prompt: q.ask, promptLang: 'en', right: q.answer, options: shuffle(q.options), lang: 'en', isAboutText: true }));
  const sentences = story.text.flatMap((p) => p.split(/(?<=[.!?]["”]?)\s+/));
  const gaps = sentences.map((s) => {
    const marks = [...s.matchAll(MARK)];
    if (!marks.length) return null;
    const [whole, shown, target] = shuffle(marks)[0];
    return { kind: 'type', word: wordFor(target), ask: 'Which word was it in the story?', prompt: plainStory(s.replace(whole, '___')), promptLang: 'en', georgian: items[target]?.georgian, answer: shown };
  }).filter(Boolean);
  const built = shuffle(sentences.map(plainStory)).map((s) => ({ s, parts: s.replace(/[.!?“”"]+/g, '').split(/\s+/).filter(Boolean) })).find(({ parts }) => parts.length >= 5 && parts.length <= 11);
  return [
    ...stage('The story', comprehension),
    ...stage('Its words', shuffle(gaps).slice(0, 6)),
    ...(built ? stage('A sentence', [{ kind: 'tiles', word: looseWord(built.s), ask: 'Put the sentence back together', prompt: story.title, promptLang: 'en', answer: built.parts.join(' '), full: built.s, tiles: shuffle(built.parts), join: ' ', isAboutText: true }]) : []),
  ];
}

/** Questions point at shared words; on the device each word is kept once. */
export function packQuestions(questions, words) {
  const at = (w) => words.indexOf(w);
  return questions.map(({ word, words: many, left, right, ...q }) => (q.kind === 'match' ? { ...q, words: many.map(at), left: left.map(at), right: right.map(at) } : { ...q, right, word: at(word) }));
}
export function unpackQuestions(questions, words) {
  const get = (i) => words[i];
  return questions.map((q) => (q.kind === 'match' ? { ...q, words: q.words.map(get), left: q.left.map(get), right: q.right.map(get) } : { ...q, word: get(q.word) }));
}
export function pack({ questions, ...rest }) {
  const words = [...new Set(questions.flatMap((q) => q.words ?? [q.word]))];
  return { ...rest, words, questions: packQuestions(questions, words) };
}
export const unpack = ({ words, questions, ...rest }) => ({ ...rest, questions: unpackQuestions(questions, words) });

const MOST_MISSED = 100;
/** Words answered wrongly or with help come first next time, until they are right without help. */
export function updateMissed(list, { missed, unsure, right }) {
  const again = [...missed, ...unsure].filter(isLibraryId);
  const gone = new Set([...again, ...[...right].filter((id) => !unsure.has(id))]);
  return [...new Set([...again, ...list.filter((id) => !gone.has(id))])].slice(0, MOST_MISSED);
}

/** Best share right for each length. Only sessions with enough different words count, so repeating five easy ones is worth nothing. */
export function updateBest(bests, { length, right, words }) {
  const share = Math.round((100 * right) / length);
  const before = bests[length] ?? null;
  const counts = words >= Math.min(length, 25) * 0.6;
  return { share, before, counts, isBest: counts && share > (before ?? 0), bests: counts && share > (before ?? 0) ? { ...bests, [length]: share } : bests };
}

const STOPS = { short: 1500, medium: 3000, long: 5000 };
export const PAUSES = { short: 'Short', medium: 'Medium', long: 'Long' };
/**
 * What to say for one word, and how long to wait after it.
 * Without a Georgian voice the translation is a silent gap: it is on the screen.
 * @returns {{show: 'word'|'meaning'|'example', say?: string, lang?: string, wait: number}[]}
 */
export function listenSteps({ item, examples }, { repeat, pause, withGeorgian, hasGeorgianVoice }) {
  const wait = STOPS[pause];
  const example = examples[0]?.englishText;
  const georgian = plain(item.georgian.split(' — ')[0]) ? item.georgian.split(' — ')[0].replace(/\([^)]*[A-Za-z][^)]*\)/g, '') : '';
  return [
    ...Array.from({ length: repeat }, (_, i) => ({ show: 'word', say: item.displayWord, lang: 'en', wait: i === repeat - 1 ? wait : 900 })),
    ...(withGeorgian ? [hasGeorgianVoice ? { show: 'meaning', say: georgian, lang: 'ka', wait: 900 } : { show: 'meaning', wait: 1800 }] : []),
    ...(example ? [{ show: 'example', say: example, lang: 'en', wait }] : []),
    { show: 'example', say: item.displayWord, lang: 'en', wait: 1200 },
  ];
}
