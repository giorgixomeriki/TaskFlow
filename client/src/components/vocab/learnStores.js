import accountStore from './accountStore';

const HOUR = 60 * 60 * 1000;
const KEEP_HOURS = 20; // by the next day other words are due

/** Sessions that were started and not finished, by kind: 'day' or 'marathon'. Packed by sessions.js. */
export const running = accountStore('vocab-running', {});
export const isFresh = (session) => !!session && Date.now() - session.startedAt < KEEP_HOURS * HOUR;
export const keepRunning = (kind, session) => { const { [kind]: _, ...others } = running.get(); running.set(session ? { ...others, [kind]: session } : others); };

export const missedWords = accountStore('vocab-missed', []);
export const bests = accountStore('vocab-marathon-best', {});
export const listening = accountStore('vocab-listening', null);
export const ownStory = accountStore('vocab-own-story', null);
