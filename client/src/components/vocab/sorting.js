/**
 * Going through many words quickly. A session is plain data, so it can be kept
 * on the device and continued; every decision is also saved on the server,
 * which is what other devices see.
 */
export const DECISIONS = {
  know: { label: 'I know this', status: 'Known', key: '1' },
  familiar: { label: 'Looks familiar', status: 'Familiar', key: '2' },
  learn: { label: 'I want to learn this', status: 'Learning', key: '3', about: 'Adds it to My Words', inMyWords: true },
  difficult: { label: 'Difficult word', status: 'Difficult', key: '4' },
  unknown: { label: 'I don’t know it', status: 'Unknown', key: '5' },
};

/** @param {{ids: string[], onlyNew: boolean}} options onlyNew leaves out words that get assessed somewhere else meanwhile */
export const newSession = ({ ids, onlyNew }) => ({ version: 1, ids, onlyNew, at: 0, log: [], pending: [] });

/** The last decision about each word. */
export const decided = (session) => new Map(session.log.map((entry) => [entry.id, entry.decision]));

export const currentId = (session) => session.ids[session.at] ?? null;

export function decide(session, item, decision) {
  const { status, inMyWords } = DECISIONS[decision];
  const earlier = session.log.findLast((entry) => entry.id === item.id);
  const before = earlier ? earlier.after : { status: item.status, inMyWords: item.state !== 'Unseen' };
  // Changing "want to learn" to something else also takes back that it was added, unless it was there all along.
  const wasThere = session.log.find((entry) => entry.id === item.id)?.before.inMyWords ?? before.inMyWords;
  const after = { status, inMyWords: inMyWords || wasThere };
  return {
    ...session, at: session.at + 1,
    log: [...session.log, { id: item.id, at: session.at, decision, before, after }],
    pending: [...session.pending, change(item.id, before, after)],
  };
}

export function undo(session) {
  const last = session.log.at(-1);
  if (!last) return session;
  return { ...session, at: last.at, log: session.log.slice(0, -1), pending: [...session.pending, change(last.id, last.after, last.before)] };
}

export const move = (session, by) => ({ ...session, at: Math.min(session.ids.length, Math.max(0, session.at + by)) });

/** Takes out words that are still to come but no longer belong. */
export function leaveOut(session, ids) {
  const gone = new Set(ids);
  return { ...session, ids: session.ids.filter((id, i) => i < session.at || !gone.has(id)) };
}

/** Only what differs is sent, so nothing else about the word can change by accident. */
function change(id, from, to) {
  return { id, status: to.status, ...(from.inMyWords !== to.inMyWords && { inMyWords: to.inMyWords }) };
}

/** Several changes to one word become one. */
export function toSend(pending) {
  const words = new Map();
  pending.forEach((p) => words.set(p.id, { ...words.get(p.id), ...p }));
  return [...words.values()];
}

export function summary(session) {
  const last = decided(session);
  const counts = Object.fromEntries(Object.keys(DECISIONS).map((d) => [d, 0]));
  last.forEach((d) => { counts[d] += 1; });
  return { counts, assessed: last.size, skipped: session.ids.slice(0, session.at).filter((id) => !last.has(id)), toLearn: [...last].filter(([, d]) => d === 'learn').map(([id]) => id) };
}
