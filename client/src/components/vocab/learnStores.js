import accountStore from './accountStore';

const HOUR = 60 * 60 * 1000;
const KEEP_HOURS = 20; // by the next day other words are due

/** Sessions that were started and not finished, by kind: 'day', 'marathon', 'offline', and 'plan:<date>' for the planner's lessons. Packed by sessions.js and lesson.js. */
export const running = accountStore('vocab-running', {});
export const isFresh = (session) => !!session && Date.now() - session.startedAt < KEEP_HOURS * HOUR;
export const keepRunning = (kind, session) => {
  const { [kind]: _, ...others } = running.get();
  const kept = Object.fromEntries(Object.entries(others).filter(([key, s]) => !key.startsWith('plan:') || isFresh(s))); // one key a day would pile up
  running.set(session ? { ...kept, [kind]: session } : kept);
};

export const missedWords = accountStore('vocab-missed', []);
export const bests = accountStore('vocab-marathon-best', {});
/** `back`: the address the words were sent from. */
export const listening = accountStore('vocab-listening', null);
export const ownStory = accountStore('vocab-own-story', null);
