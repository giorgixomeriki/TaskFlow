import { MULTI_WORD, plain, shortGeorgian, shuffle } from './words.js';

/**
 * Turns practice words into questions. Pure, so it can be tested without a
 * browser. A question is one of:
 *   intro   the word with everything about it, nothing to answer
 *   card    a flashcard the learner rates
 *   choose  options, one of them right
 *   type    typed from memory
 *   tiles   letters or words to put in order
 *   write   the learner's own sentence, compared with examples, never graded
 *   match   pairs to connect
 * `recall` names the exercise for the review schedule. Only recall counts there:
 * choosing or spelling a word doesn't prove it can be remembered.
 */
const OPTIONS = 4;
export const PAIRS = 5;
const SENTENCE_WORDS = [4, 13];
const LETTERS = [4, 14];

const PARTICLES = ['up', 'out', 'in', 'on', 'off', 'down', 'over', 'away', 'back', 'through', 'into', 'for', 'after', 'around', 'along', 'with', 'by', 'to', 'at', 'about'];

const meanings = (georgian) => shortGeorgian(georgian).split(/[,;/]|\s\(/).map(plain).filter(Boolean);
const words = (text) => plain(text).split(' ');

/** True if the other word could also be a right answer, so it can't be a wrong option. */
export function clashes(word, other) {
  const { item } = word;
  const own = meanings(item.georgian);
  return plain(other.displayWord) === plain(item.displayWord)
    || word.synonyms.some((s) => plain(s) === plain(other.displayWord))
    || meanings(other.georgian).some((m) => own.includes(m));
}

function wrongOptions(word, set, text, count = OPTIONS - 1) {
  const pool = [...shuffle(set.others), ...shuffle(set.words.map((w) => w.item))].filter((o) => !clashes(word, o));
  const near = (o) => (o.partOfSpeech === word.item.partOfSpeech ? 0 : 2) + (o.level === word.item.level ? 0 : 1);
  const seen = new Set([plain(text(word.item))]);
  const picked = [];
  for (const other of pool.sort((a, b) => near(a) - near(b))) {
    const option = text(other);
    if (picked.length < count && !seen.has(plain(option))) { seen.add(plain(option)); picked.push(option); }
  }
  return picked;
}

function choose(word, set, { prompt, right, text, wrong, lang = 'en', ...rest }) {
  const others = wrong ?? wrongOptions(word, set, text);
  if (others.length < 2) return null;
  return { kind: 'choose', word, prompt, right, options: shuffle([right, ...others]), lang, ...rest };
}

/** Hides the word itself, in any form, where the definition uses it. */
export function withoutWord(text, displayWord) {
  const hidden = words(displayWord).filter((w) => w.length > 3);
  return hidden.reduce((t, w) => t.replace(new RegExp(`\\b${w.slice(0, Math.max(4, w.length - 2)).replace(/[^\p{L}\p{N}]/gu, '.')}\\p{L}*`, 'giu'), '…'), text);
}

const english = (item) => item.displayWord;
const georgian = (item) => shortGeorgian(item.georgian);
const ka = (item) => ({ prompt: withoutWord(georgian(item), item.displayWord), promptLang: 'ka' });

export const MAKERS = {
  intro: (word) => ({ kind: 'intro', word }),
  repeat: (word) => ({ kind: 'intro', word, autoPlay: true }),
  card: (word) => ({ kind: 'card', word, front: 'en', recall: 'Flashcard' }),
  cardBack: (word) => ({ kind: 'card', word, front: 'ka', recall: 'Flashcard' }),
  meaning: (word, set) => choose(word, set, { ask: 'What does it mean?', prompt: word.item.displayWord, promptLang: 'en', say: word.item.displayWord, right: georgian(word.item), text: georgian, lang: 'ka' }),
  word: (word, set) => choose(word, set, { ask: 'Which word is it?', ...ka(word.item), right: word.item.displayWord, text: english }),
  definition: (word, set) => word.item.definition && choose(word, set, { ask: 'Which word is this?', prompt: withoutWord(word.item.definition, word.item.displayWord), promptLang: 'en', right: word.item.displayWord, text: english }),
  type: (word) => ({ kind: 'type', word, ask: 'Say it in English', ...ka(word.item), definition: withoutWord(word.item.definition ?? '', word.item.displayWord), answer: word.item.displayWord, recall: 'TypeWord' }),
  gap: (word) => typedGap(word, shuffle(word.gaps)[0]),
  /** A sentence the learner hasn't been shown with the word: passing it takes more than remembering the example. */
  newGap: (word) => word.gaps.length > 1 ? { ...typedGap(word, word.gaps[1]), ask: 'Complete a new sentence', isNewContext: true } : null,
  firstGap: (word) => typedGap(word, word.gaps[0]),
  context: (word, set) => {
    const [gap] = shuffle(word.gaps);
    return gap && choose(word, set, { ask: 'Which word fits?', prompt: gap.text, promptLang: 'en', georgian: gap.georgian, right: word.item.displayWord, text: english });
  },
  /** "___ rain" for "heavy": the words that naturally go together. */
  phrase: (word, set) => {
    const own = plain(word.item.displayWord);
    const [phrase] = shuffle((word.phrases ?? []).filter((p) => words(p.displayWord).includes(own) && plain(p.displayWord) !== own));
    return phrase && choose(word, set, { ask: 'Complete the natural combination', prompt: phrase.displayWord.split(' ').map((p) => (plain(p) === own ? '___' : p)).join(' '), promptLang: 'en', georgian: shortGeorgian(phrase.georgian), full: phrase.displayWord, right: word.item.displayWord, text: english });
  },
  register: (word) => word.register && { kind: 'choose', word, ask: 'Where does it belong?', prompt: word.examples[0]?.englishText ?? word.item.displayWord, promptLang: 'en', definition: word.item.displayWord, right: word.register === 'Formal' ? 'Formal: a letter, a contract, a speech' : 'Informal: friends, chat, family', options: ['Formal: a letter, a contract, a speech', 'Informal: friends, chat, family'], lang: 'en' },
  synonym: (word, set) => relation(word, set, 'synonyms', 'Which word means almost the same?'),
  antonym: (word, set) => relation(word, set, 'antonyms', 'Which word means the opposite?'),
  phrasal: (word, set) => word.item.partOfSpeech === 'PhrasalVerb' ? expression(word, set) : null,
  collocation: (word, set) => word.item.partOfSpeech !== 'PhrasalVerb' && MULTI_WORD.includes(word.item.partOfSpeech) ? expression(word, set) : null,
  letters: (word) => {
    const text = word.item.displayWord;
    if (!/^[A-Za-z]+$/.test(text) || text.length < LETTERS[0] || text.length > LETTERS[1]) return null;
    return { kind: 'tiles', word, ask: 'Build the word', ...ka(word.item), answer: text, tiles: mixed([...text]), join: '' };
  },
  sentence: (word) => {
    const usable = word.examples.map((e) => ({ ...e, parts: e.englishText.replace(/[.!?"“”]+/g, '').split(/\s+/).filter(Boolean) }))
      .filter((e) => e.parts.length >= SENTENCE_WORDS[0] && e.parts.length <= SENTENCE_WORDS[1]);
    const [example] = shuffle(usable);
    return example && { kind: 'tiles', word, ask: 'Build the sentence', prompt: example.georgianTranslation ?? word.item.displayWord, promptLang: example.georgianTranslation ? 'ka' : 'en', answer: example.parts.join(' '), full: example.englishText, tiles: mixed(example.parts), join: ' ' };
  },
  spell: (word) => ({ kind: 'type', word, ask: 'Write what you hear', say: word.item.displayWord, listenOnly: true, answer: word.item.displayWord }),
  /** Heard and shown in Georgian, so it also works where there is no voice. */
  spelling: (word) => ({ kind: 'type', word, ask: 'Listen and spell it', ...ka(word.item), say: word.item.displayWord, isSpoken: true, answer: word.item.displayWord }),
  write: (word) => ({ kind: 'write', word, ask: 'Write your own sentence' }),
};

const typedGap = (word, gap) => gap && { kind: 'type', word, ask: 'Complete the sentence', prompt: gap.text, promptLang: 'en', georgian: gap.georgian, answer: gap.answer, recall: 'FillGap' };

function relation(word, set, key, ask) {
  const [right] = shuffle(word[key]);
  if (!right) return null;
  const both = [...word.synonyms, ...word.antonyms].map(plain);
  const wrong = wrongOptions(word, set, english, OPTIONS + 3).filter((o) => !both.includes(plain(o))).slice(0, OPTIONS - 1);
  return choose(word, set, { ask, prompt: word.item.displayWord, promptLang: 'en', georgian: georgian(word.item), say: word.item.displayWord, right, wrong });
}

/** Hides the word that makes the expression: the particle of a phrasal verb, otherwise the last word. */
function expression(word, set) {
  const parts = word.item.displayWord.split(' ');
  if (parts.length < 2) return null;
  const isPhrasal = word.item.partOfSpeech === 'PhrasalVerb';
  const at = isPhrasal ? parts.findIndex((p, i) => i > 0 && PARTICLES.includes(p.toLowerCase())) : parts.length - 1;
  if (at < 1) return null;
  const right = parts[at];
  const lastWords = [...set.others, ...set.words.map((w) => w.item)].filter((o) => o.displayWord.includes(' ') && o.partOfSpeech !== 'PhrasalVerb' && !clashes(word, o)).map((o) => o.displayWord.split(' ').at(-1));
  const wrong = [...new Set(shuffle(isPhrasal ? PARTICLES.slice(0, 12) : lastWords))].filter((w) => plain(w) !== plain(right)).slice(0, OPTIONS - 1);
  return choose(word, set, { ask: 'Complete the expression', prompt: parts.map((p, i) => (i === at ? '___' : p)).join(' '), promptLang: 'en', georgian: georgian(word.item), definition: word.item.definition, right, wrong });
}

function mixed(parts) {
  for (let i = 0; i < 5; i += 1) {
    const result = shuffle(parts);
    if (result.join() !== parts.join()) return result;
  }
  return parts;
}

/** @returns the first of these question kinds that this word has what it takes for */
export const firstOf = (kinds, word, set) => { for (const kind of kinds) { const q = MAKERS[kind](word, set); if (q) return q; } return null; };
/** The same, from the first example only, so that the others stay new for a later check. */
export const firstSeen = (kinds, word, set) => {
  const q = firstOf(kinds, { ...word, examples: word.examples.slice(0, 1), gaps: word.gaps.slice(0, 1) }, set);
  return q && { ...q, word, ...(q.kind === 'intro' && { examples: 1 }) };
};
const each = (kind) => (set) => set.words.map((w) => MAKERS[kind](w, set)).filter(Boolean);

export function matchRounds(set) {
  const rounds = [];
  const waiting = [...set.words];
  while (waiting.length) {
    const round = [];
    for (let i = 0; i < waiting.length && round.length < PAIRS;) {
      if (round.some((w) => clashes(w, waiting[i].item))) i += 1; else round.push(...waiting.splice(i, 1));
    }
    if (round.length > 1) rounds.push({ kind: 'match', words: round, left: shuffle(round), right: shuffle(round) });
  }
  return rounds;
}

const MIXED = [['type'], ['gap', 'type'], ['context', 'meaning'], ['definition', 'word'], ['sentence', 'gap', 'type'], ['spell'], ['phrasal', 'collocation', 'synonym', 'antonym', 'word']];

/**
 * @type {Record<string, {name: string, about: string, group: string, make: (set) => object[], recall?: boolean, types?: string[], relation?: string, endless?: boolean}>}
 * `recall` activities move the review schedule of words that are due.
 */
export const ACTIVITIES = {
  learn: {
    name: 'Learn step by step', about: 'Meet each word, then recall and use it', group: 'Learn', recall: true,
    make: (set) => {
      const twoWays = (flip) => set.words.map((w, i) => firstOf((i % 2 === 0) === flip ? ['gap', 'type'] : ['type'], w, set));
      const use = set.words.map((w) => MAKERS.sentence(w)).filter(Boolean);
      const isNew = set.words.some((w) => !w.item.progress?.reviewCount);
      return [...(isNew ? each('intro')(set) : []), ...each('meaning')(set), ...shuffle(twoWays(true)), ...shuffle(use), ...shuffle(twoWays(false)), ...set.words.slice(0, 2).map(MAKERS.write)];
    },
  },
  cards: { name: 'Flashcards', about: 'English first, rate how well you knew it', group: 'Learn', recall: true, make: each('card') },
  cardsBack: { name: 'Flashcards from Georgian', about: 'Say it in English before you turn the card', group: 'Learn', recall: true, make: each('cardBack') },
  repeat: { name: 'Listen and repeat', about: 'Hear each word and its example, say it aloud', group: 'Learn', make: each('repeat') },
  type: { name: 'Georgian to English', about: 'Type the word from memory', group: 'Recall', recall: true, make: each('type') },
  gap: { name: 'Missing word', about: 'Complete a real sentence', group: 'Recall', recall: true, make: each('gap') },
  mixed: { name: 'Mixed', about: 'A bit of everything', group: 'Recall', recall: true, make: (set) => set.words.map((w, i) => firstOf([...MIXED[i % MIXED.length], 'type'], w, set)) },
  battle: {
    name: 'Difficult Words Battle', about: 'Beat every word three ways', group: 'Recall', recall: true, untilRight: true,
    make: (set) => [...each('meaning')(set), ...shuffle(set.words.map((w) => firstOf(['gap', 'type'], w, set))), ...shuffle(each('type')(set))],
  },
  trainer: {
    name: 'Context trainer', about: 'Each word in several sentences, ending with one of your own', group: 'Use', recall: true,
    make: (set) => [
      ...set.words.map((w) => firstSeen(['intro'], w, set)),
      ...shuffle(set.words.map((w) => firstSeen(['context'], w, set))),
      ...shuffle(set.words.map((w) => firstOf(['newGap', 'firstGap', 'type'], w, set))),
      ...shuffle(set.words.flatMap((w) => [firstOf(['phrase', 'collocation', 'phrasal'], w, set), MAKERS.register(w)])),
      ...shuffle(set.words.map((w) => firstSeen(['sentence'], w, set))),
      ...set.words.map((w) => MAKERS.write(w)),
    ],
  },
  sentence: { name: 'Build the sentence', about: 'Put the words in order', group: 'Use', make: each('sentence') },
  context: { name: 'Choose by context', about: 'Which word fits the sentence?', group: 'Use', make: each('context') },
  phrasal: { name: 'Phrasal verbs', about: 'up, off, through or over?', group: 'Use', types: ['PhrasalVerb'], make: each('phrasal') },
  collocation: { name: 'Expressions', about: 'Finish the collocation or idiom', group: 'Use', types: ['Collocation', 'Idiom', 'Phrase', 'Expression'], make: each('collocation') },
  meaning: { name: 'English to Georgian', about: 'Choose the meaning', group: 'Games', make: each('meaning') },
  match: { name: 'Matching', about: 'Connect the pairs', group: 'Games', make: matchRounds },
  sprint: { name: 'One-minute sprint', about: 'As many as you can', group: 'Games', endless: true, make: each('meaning') },
  definition: { name: 'Guess the word', about: 'From its English definition', group: 'Games', make: each('definition') },
  synonym: { name: 'Similar meaning', about: 'Find the synonym', group: 'Games', relation: 'Synonym', make: each('synonym') },
  antonym: { name: 'Opposites', about: 'Find the antonym', group: 'Games', relation: 'Antonym', make: each('antonym') },
  letters: { name: 'Word building', about: 'Put the letters in order', group: 'Games', make: each('letters') },
  spell: { name: 'Listen and spell', about: 'Write the word you hear', group: 'Games', make: each('spell') },
};

/** Words that can't be used for an activity are left out, so more are asked for than shown. */
export const wordsToFetch = (activity, size) => (['gap', 'sentence', 'context', 'letters', 'phrasal', 'collocation'].includes(activity) ? Math.min(50, size * 3) : activity === 'sprint' ? 50 : size);

/** @returns {{questions: object[], words: object[]}} the words are those that have at least one question */
export function buildPractice(activity, set, size) {
  const made = ACTIVITIES[activity].make(set).filter(Boolean);
  const questions = wordsToFetch(activity, size) > size && activity !== 'sprint' ? made.slice(0, size) : made;
  const used = new Set(questions.flatMap((q) => q.words ?? [q.word]));
  return { questions, words: set.words.filter((w) => used.has(w)) };
}
