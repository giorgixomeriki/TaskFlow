import { grade } from './grading.js';

const BATCH = 100; // the API takes no more at once
const REFUSED = [400, 413, 422];
const FRESH_MS = 60 * 60 * 1000;

/** Shows on a downloaded list of words what the server will find too: only days up to `today` count as studied. */
function applyWords(day, records, today) {
  let next = day;
  const studied = new Map(records.filter((r) => r.wordId && r.action !== 'Start').map((r) => [r.wordId, r.isRecall]));
  if (day.date <= today && day.day.words.some((w) => studied.has(w.item.id))) {
    const words = day.day.words.map((w) => (studied.has(w.item.id) ? { ...w, isStudied: true, isRecalled: w.isRecalled || !!studied.get(w.item.id) } : w));
    next = { ...next, day: { ...next.day, words } };
  }
  for (const { exam } of records) {
    if (exam?.kind === 'Daily' && exam.date === day.date) next = { ...next, day: { ...next.day, counts: { ...next.day.counts, exam: { questions: exam.questions, correct: exam.correct } } } };
  }
  return next;
}

/**
 * Days kept on the device, and what was studied from them. Answers are stored
 * before the learner sees whether they were right, and forgotten only when the
 * server has confirmed them. Each has its own id, so sending one twice (after
 * a lost connection, or from two tabs) can't count twice.
 *
 * Grammar uses it too: there a "day" is a topic, and its `date` the topic's slug.
 *
 * Everything belongs to one account and is never shown or sent for another.
 *
 * @param {object} options
 * @param {typeof import('./db.js').default} options.db
 * @param {(date: string) => Promise<object>} options.fetchDay
 * @param {(body: {sentAt: string, records: object[]}) => Promise<{done: string[]}>} options.send
 * @param {(day: object, records: object[], today: string) => object} [options.apply] the downloaded copy after these answers, or the same object if they change nothing in it
 * @param {() => Promise<void>} options.keepApp makes the app itself open without a connection
 * @param {(work: () => Promise<any>) => Promise<any>} [options.alone] runs in one tab at a time
 */
export function createOffline({ db, fetchDay, send, keepApp, apply = applyWords, alone = (work) => work(), now = () => new Date(), newId = () => crypto.randomUUID() }) {
  let owner = null; // whose downloads are shown
  let sender = null; // who is signed in and can be sent for
  let state = { isLoaded: false, days: [], waiting: 0, refused: 0, sync: 'idle', busy: {}, failed: {} };
  let sending = null;
  const listeners = new Set();
  const sentListeners = new Set();

  const set = (change) => { state = { ...state, ...change }; listeners.forEach((l) => l()); };
  const without = (object, key) => { const { [key]: _, ...rest } = object; return rest; };
  const sorted = (days) => [...days].sort((a, b) => a.date.localeCompare(b.date));

  async function load() {
    const who = owner;
    if (who === null) { set({ isLoaded: true, days: [], waiting: 0, sync: 'idle' }); return; }
    try {
      const [days, records] = await Promise.all([db.days(who), db.records(who)]);
      if (owner === who) set({ isLoaded: true, days: sorted(days), waiting: records.length });
    } catch { if (owner === who) set({ isLoaded: true, days: [], waiting: 0 }); } // private browsing without storage
  }

  async function putDay(record) {
    await db.putDay(record);
    if (record.owner === owner) set({ days: sorted([...state.days.filter((d) => d.date !== record.date), record]) });
  }

  async function fetchInto(date, isWanted = () => true) {
    const who = sender;
    const data = await fetchDay(date);
    if (who !== sender || who === null) throw new Error('Signed out');
    if (!isWanted()) return;
    const record = { owner: who, date, savedAt: now().toISOString(), ...data };
    await putDay({ ...record, bytes: new Blob([JSON.stringify(record)]).size });
  }

  /** @returns {Promise<boolean>} whether the day can now be studied without a connection */
  async function download(date) {
    if (state.busy[date]) return false;
    set({ busy: { ...state.busy, [date]: true }, failed: without(state.failed, date) });
    try {
      await flush(); // otherwise the copy would miss what was just studied
      await Promise.all([keepApp(), fetchInto(date)]);
      return true;
    } catch {
      set({ failed: { ...state.failed, [date]: true } });
      return false;
    } finally { set({ busy: without(state.busy, date) }); }
  }

  async function remove(date) {
    await db.removeDay(owner, date);
    set({ days: state.days.filter((d) => d.date !== date), failed: without(state.failed, date) });
  }

  async function add(entries, today) {
    const at = now().toISOString();
    const records = entries.map((e) => ({ id: newId(), owner, at, ...e }));
    await db.addRecords(records.map(({ isRecall, isIndependent, ...r }) => r));
    set({ waiting: state.waiting + records.length });
    for (const day of state.days) { const next = apply(day, records, today); if (next !== day) await putDay(next); }
    if (sender !== null) flush();
  }

  /** Grades and keeps one answer. */
  async function answer(day, wordId, body, today) {
    const accepted = day.accepted[wordId] ?? { word: [], inSentences: [] };
    const result = grade(accepted, body);
    const isRecall = result.isCorrect && !body.hintUsed && body.exercise !== 'Flashcard';
    await add([{ wordId, action: 'Answer', isRecall, exercise: body.exercise, response: body.response, rating: body.rating, hintUsed: body.hintUsed, responseTimeMilliseconds: body.responseTimeMilliseconds }], today);
    return { ...result, isScheduled: false };
  }

  async function sendAll() {
    const who = sender;
    const refused = new Set();
    let size = BATCH;
    let sent = 0;
    for (;;) {
      const all = (await db.records(who)).filter((r) => !refused.has(r.id)).sort((a, b) => a.at.localeCompare(b.at));
      if (who !== sender) return;
      if (owner === who) set({ waiting: all.length + refused.size });
      if (!all.length) break;
      const batch = all.slice(0, size);
      try {
        const { done } = await send({ sentAt: now().toISOString(), records: batch.map(({ owner: _, ...r }) => r) });
        await db.removeRecords(done);
        sent += done.length;
        if (!done.length) break;
      } catch (error) {
        if (!REFUSED.includes(error?.response?.status)) throw error;
        // One record the server can't read must not hold back the others. It stays on the device.
        if (batch.length === 1) { refused.add(batch[0].id); size = BATCH; } else size = Math.ceil(batch.length / 2);
      }
    }
    if (who !== sender) return;
    if (owner === who) { set({ refused: refused.size }); await load(); }
    if (sent) sentListeners.forEach((l) => l());
  }

  /** Sends what is waiting. Never fails: what couldn't be sent stays for the next time. */
  function flush() {
    if (sender === null) return Promise.resolve();
    if (sending) return sending;
    sending = (async () => {
      const waiting = (await db.records(sender).catch(() => [])).length;
      if (!waiting) { set({ sync: 'idle', ...(owner === sender && { waiting: 0 }) }); return; }
      set({ sync: 'sending' });
      try { await alone(sendAll); set({ sync: 'idle' }); } catch { set({ sync: 'failed' }); }
    })().finally(() => { sending = null; });
    return sending;
  }

  /** Brings copies from an earlier visit up to date with the plan and the reviews. */
  async function refresh() {
    if (sender === null || sender !== owner || state.waiting) return;
    for (const { date, savedAt } of state.days) {
      if (now() - new Date(savedAt) < FRESH_MS) continue;
      // Something studied meanwhile isn't in the server's answer yet.
      try { await fetchInto(date, () => !state.waiting && !state.busy[date] && state.days.some((d) => d.date === date)); } catch { return; }
    }
  }

  return {
    /** @param {string|null} userId whose downloads to show. Known without a connection too. */
    async open(userId) {
      if (userId === owner && state.isLoaded) return;
      owner = userId;
      set({ isLoaded: false, days: [], waiting: 0, refused: 0, busy: {}, failed: {} });
      await load();
    },
    /** @param {string|null} userId who is signed in at the server right now */
    connect(userId) { sender = userId; return flush(); },
    download, remove, add, answer, flush, refresh, reload: load,
    getState: () => state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    onSent(listener) { sentListeners.add(listener); return () => sentListeners.delete(listener); },
  };
}
