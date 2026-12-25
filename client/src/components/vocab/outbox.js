/**
 * Changes to words, on their way to the server. They are kept on the device
 * until the server has confirmed them, so a reload, a closed page or a lost
 * connection doesn't lose any. Every change says what a word should be, not
 * what to do with it, so sending one twice does no harm.
 *
 * @typedef {{id: string, status?: string, inMyWords?: boolean, isPaused?: boolean, isSaved?: boolean}} Change
 */
const KEY = 'vocab-changes';
const MAX_NEW_WORDS = 500; // the API refuses more, and trying again wouldn't help
const REFUSED = [400, 404, 413, 422];
const CONFLICT_TRIES = 4; // the same word saved by two requests at once

/** Several changes to one word become one. */
export function merge(changes) {
  const words = new Map();
  changes.forEach((c) => words.set(c.id, { ...words.get(c.id), ...c }));
  return [...words.values()];
}

/** What a change does to a word, shown before the server has answered. */
export function preview(word, { status, inMyWords, isPaused, isSaved }) {
  const next = { ...word };
  if (status !== undefined) Object.assign(next, { status, isDifficult: status === 'Difficult' || (word.isDifficult && word.status !== 'Difficult') });
  if (inMyWords !== undefined && inMyWords !== (word.state !== 'Unseen')) Object.assign(next, { state: inMyWords ? 'Learning' : 'Unseen', isDue: inMyWords });
  if (isPaused !== undefined && next.state !== 'Unseen' && isPaused !== (next.state === 'Paused')) Object.assign(next, { state: isPaused ? 'Paused' : 'Learning', isDue: false });
  if (isSaved !== undefined) next.isSaved = isSaved;
  return next;
}

/** The change that brings back what `edit` is about to replace. */
export function reverse(word, edit) {
  const isMine = word.state !== 'Unseen';
  return {
    id: word.id,
    ...(edit.status !== undefined && { status: word.status }),
    ...(edit.inMyWords !== undefined && { inMyWords: isMine }),
    ...((edit.inMyWords !== undefined || edit.isPaused !== undefined) && isMine && { isPaused: word.state === 'Paused' }),
  };
}

/**
 * @param {object} options
 * @param {(changes: Change[]) => Promise<{items: object, before: Change[]}>} options.save
 * @param {() => Storage} options.storage
 * @param {(tries: number) => number} [options.delay] wait before trying again
 */
export function createOutbox({ save, storage, delay = (tries) => Math.min(15000, 1000 * 2 ** (tries - 1)) }) {
  let owner = null;
  let entries = []; // { key, changes, isWhole, resolve, reject }
  let isBusy = false;
  let tries = 0;
  let oneByOne = 0;
  let timer = null;
  let state = { status: 'idle', count: 0 };
  let waiting = new Map();
  let confirmed = new Map(); // the server's newest answer about a word, and when it came
  const stateListeners = new Set();
  const savedListeners = new Set();

  const stored = () => { try { return JSON.parse(storage().getItem(`${KEY}:${owner}`)) ?? []; } catch { return []; } };
  /** Another open tab may have changes of its own there, which must stay. */
  function store(doneKeys = []) {
    const known = new Set([...entries.map((e) => e.key), ...doneKeys]);
    const all = [...stored().filter((e) => !known.has(e.key)), ...entries.map(({ key, changes }) => ({ key, changes }))];
    try { if (all.length) storage().setItem(`${KEY}:${owner}`, JSON.stringify(all)); else storage().removeItem(`${KEY}:${owner}`); } catch { /* kept until the page closes */ }
  }
  function publish(status) {
    waiting = new Map(merge(entries.flatMap((e) => e.changes)).map((c) => [c.id, c]));
    state = { status, count: waiting.size };
    stateListeners.forEach((l) => l());
  }
  function remove(done) {
    entries = entries.filter((e) => !done.includes(e));
    store(done.map((e) => e.key));
  }

  async function flush() {
    clearTimeout(timer);
    if (isBusy || owner === null || entries.length === 0) return;
    isBusy = true;
    const sender = owner;
    const firstWhole = entries.findIndex((e) => e.isWhole);
    const batch = oneByOne > 0 || firstWhole === 0 ? entries.slice(0, 1) : entries.slice(0, firstWhole < 0 ? undefined : firstWhole);
    const changes = merge(batch.flatMap((e) => e.changes));
    if (state.status !== 'waiting') publish('saving');
    let result; let error;
    try { result = await save(changes); } catch (e) { error = e; }
    isBusy = false;
    if (owner !== sender) { flush(); return; } // somebody else is signed in; the changes stay stored for their owner
    if (!error) {
      tries = 0;
      oneByOne = Math.max(0, oneByOne - 1);
      Object.entries(result.items).forEach(([id, item]) => confirmed.set(id, { item, at: Date.now() }));
      remove(batch);
      publish(entries.length ? 'saving' : 'saved');
      batch.forEach((e) => e.resolve?.(result));
      const items = Object.fromEntries(Object.entries(result.items).map(([id, item]) => [id, withPending(item, Infinity, id)]));
      savedListeners.forEach((l) => l({ items, isLarge: changes.length > 0 && Object.keys(items).length === 0 && changes.some((c) => c.status !== undefined || c.inMyWords !== undefined || c.isPaused !== undefined) }));
      flush();
      return;
    }
    tries += 1;
    const code = error.response?.status;
    const isRefused = REFUSED.includes(code) || (code === 409 && (tries >= CONFLICT_TRIES || changes.length > MAX_NEW_WORDS));
    if (isRefused) {
      tries = 0;
      if (batch.length > 1) oneByOne = batch.length; // one bad change must not hold back the others
      else {
        oneByOne = Math.max(0, oneByOne - 1);
        remove(batch);
        publish(entries.length ? 'saving' : 'idle');
        batch[0].reject?.(error);
      }
      flush();
      return;
    }
    publish('waiting');
    timer = setTimeout(flush, delay(tries));
  }

  /** The newest known state of a word that was asked for at `since`. */
  function withPending(item, since, id = item.id) {
    const answer = confirmed.get(id);
    const newest = answer && answer.at >= since ? { ...item, ...answer.item, id: item.id, match: item.match } : item;
    return waiting.has(id) ? preview(newest, waiting.get(id)) : newest;
  }

  return {
    /** Changes belong to one account, and must never be sent as another one. */
    open(userId) {
      if (userId === owner) return;
      clearTimeout(timer);
      owner = userId;
      confirmed = new Map();
      tries = 0;
      oneByOne = 0;
      entries = owner === null ? [] : stored();
      publish(entries.length ? 'saving' : 'idle');
      flush();
    },
    /**
     * @param {Change[]} changes
     * @param {{isWhole?: boolean}} [options] isWhole: sent by itself, because the answer's `before` is needed for the undo
     */
    add(changes, { isWhole = false } = {}) {
      const done = new Promise((resolve, reject) => { entries.push({ key: `${Date.now()}-${Math.random()}`, changes, isWhole, resolve, reject }); });
      store();
      publish(state.status === 'waiting' ? 'waiting' : 'saving');
      queueMicrotask(flush);
      return done;
    },
    flush,
    withPending,
    pending: () => [...waiting.values()],
    getState: () => state,
    subscribe(listener) { stateListeners.add(listener); return () => stateListeners.delete(listener); },
    onSaved(listener) { savedListeners.add(listener); return () => savedListeners.delete(listener); },
  };
}
