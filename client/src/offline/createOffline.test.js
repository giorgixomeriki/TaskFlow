import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createOffline } from './createOffline.js';

const word = (id) => ({ item: { id }, kind: 'New', isStudied: false, isRecalled: false });
const dayFor = (...ids) => ({ day: { words: ids.map(word), reviews: [] }, set: { words: [], others: [] }, accepted: Object.fromEntries(ids.map((id) => [id, { word: [id], inSentences: [] }])) });
const TODAY = '2026-12-26';

let days; let records; let server; let isDown; let offline; let refuse; let clock;
beforeEach(() => {
  days = new Map(); records = new Map(); server = []; isDown = false; refuse = () => false; clock = 0;
  const db = {
    days: async (o) => [...days.values()].filter((d) => d.owner === o), putDay: async (d) => { days.set(`${d.owner} ${d.date}`, structuredClone(d)); }, removeDay: async (o, d) => { days.delete(`${o} ${d}`); },
    records: async (o) => [...records.values()].filter((r) => r.owner === o), addRecords: async (list) => list.forEach((r) => records.set(r.id, r)), removeRecords: async (ids) => ids.forEach((id) => records.delete(id)),
  };
  let n = 0;
  offline = createOffline({
    db, keepApp: async () => {}, newId: () => `r${n += 1}`, now: () => new Date(Date.UTC(2026, 11, 26, 10, 0, clock += 1)),
    fetchDay: async () => { if (isDown) throw new Error('offline'); return dayFor('apple', 'pear'); },
    send: async ({ records: batch }) => {
      if (isDown) throw new Error('offline');
      if (batch.some(refuse)) throw Object.assign(new Error('bad'), { response: { status: 400 } });
      server.push(...batch);
      return { done: batch.map((r) => r.id) };
    },
  });
});
const typed = (response) => ({ exercise: 'TypeWord', response, hintUsed: false });
const signIn = async (id) => { await offline.open(id); await offline.connect(id); };
const today = () => offline.getState().days[0];

test('a day is downloaded, studied without a connection, and sent once', async () => {
  await signIn('ana');
  assert.equal(await offline.download(TODAY), true);
  assert.ok(today().bytes > 0);
  isDown = true;
  assert.deepEqual(await offline.answer(today(), 'apple', typed('Apple'), TODAY), { isCorrect: true, isAlmost: false, isScheduled: false });
  assert.equal((await offline.answer(today(), 'pear', typed('paer'), TODAY)).isAlmost, true);
  await offline.flush();
  assert.deepEqual([offline.getState().waiting, offline.getState().sync], [2, 'failed']);
  assert.deepEqual(today().day.words.map((w) => [w.isStudied, w.isRecalled]), [[true, true], [true, false]]);
  isDown = false;
  await offline.flush();
  await offline.flush();
  assert.deepEqual(server.map((r) => r.wordId), ['apple', 'pear']);
  assert.ok(server.every((r) => !('owner' in r)));
  assert.deepEqual([offline.getState().waiting, offline.getState().sync, records.size], [0, 'idle', 0]);
});

test('an answer whose confirmation got lost is sent again under the same id', async () => {
  await signIn('ana');
  await offline.download(TODAY);
  const seen = [];
  const lossy = createOffline({ db: { records: async () => [...records.values()], addRecords: async (l) => l.forEach((r) => records.set(r.id, r)), removeRecords: async (ids) => ids.forEach((id) => records.delete(id)), days: async () => [] }, keepApp: async () => {}, fetchDay: async () => {}, newId: () => 'same', send: async ({ records: b }) => { seen.push(b[0].id); if (seen.length === 1) throw new Error('lost'); return { done: [b[0].id] }; } });
  await lossy.open('ana');
  await lossy.add([{ wordId: 'apple', action: 'Studied' }], TODAY);
  await lossy.connect('ana');
  await lossy.flush();
  assert.deepEqual(seen, ['same', 'same']);
  assert.equal(lossy.getState().waiting, 0);
});

test('accounts never see or send each other’s words', async () => {
  await signIn('ana');
  await offline.download(TODAY);
  isDown = true;
  await offline.answer(today(), 'apple', typed('apple'), TODAY);
  await offline.flush();
  isDown = false;
  await offline.connect(null);
  await signIn('ben');
  assert.deepEqual([offline.getState().days.length, offline.getState().waiting, server.length], [0, 0, 0]);
  await signIn('ana');
  assert.deepEqual([offline.getState().days.length, offline.getState().waiting, server.length], [1, 0, 1]);
});

test('one record the server refuses neither blocks nor loses the others', async () => {
  await signIn('ana');
  await offline.connect(null);
  await offline.add(['a', 'b', 'c', 'd', 'e'].map((wordId) => ({ wordId, action: 'Studied' })), TODAY);
  refuse = (r) => r.wordId === 'c';
  await offline.connect('ana');
  assert.deepEqual(server.map((r) => r.wordId).sort(), ['a', 'b', 'd', 'e']);
  assert.deepEqual([offline.getState().waiting, offline.getState().refused, offline.getState().sync], [1, 1, 'idle']);
});

test('a failed download says so and keeps the copy there was', async () => {
  await signIn('ana');
  await offline.download(TODAY);
  isDown = true;
  assert.equal(await offline.download(TODAY), false);
  assert.equal(offline.getState().failed[TODAY], true);
  assert.equal(offline.getState().days.length, 1);
  await offline.remove(TODAY);
  assert.equal(days.size, 0);
});

test('words studied ahead of their day leave that day open', async () => {
  await signIn('ana');
  await offline.download('2026-12-28');
  await offline.answer(today(), 'apple', typed('apple'), TODAY);
  assert.equal(today().day.words[0].isStudied, false);
});

test('with nobody signed in there is an empty list, not an endless wait', async () => {
  await offline.open(null);
  assert.deepEqual([offline.getState().isLoaded, offline.getState().days], [true, []]);
});
