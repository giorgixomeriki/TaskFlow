import accountStore from '../vocab/accountStore';

/** Lessons and videos that were started and not finished: the step, and the answers so far. Kept on this device. */
export const runs = accountStore('listening-running', {});
export const keepRun = (key, run) => { const { [key]: _, ...others } = runs.get(); runs.set(run ? { ...others, [key]: run } : others); };

/** The words that were looked up while listening to something: [{ text, id }]. The words themselves are in the vocabulary. */
export const heardWords = accountStore('listening-words', {});
export const keepWords = (key, words) => heardWords.set({ ...heardWords.get(), [key]: words });
