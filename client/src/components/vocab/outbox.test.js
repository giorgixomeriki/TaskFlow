import test from 'node:test';
import assert from 'node:assert/strict';
import { createOutbox, reverse } from './outbox.js';

const tick = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
function memory() {
  const kept = new Map();
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k), size: () => kept.size };
}
const refuse = (status) => Object.assign(new Error(), { response: { status } });
/** A server whose answers wait until the test lets them through. */
function server(storage, userId = 'me') {
  const requests = [];
  const save = (changes) => new Promise((resolve, reject) => {
    requests.push({ changes, answer: () => resolve({ items: Object.fromEntries(changes.map((c) => [c.id, { id: c.id, status: c.status, state: c.inMyWords ? 'Learning' : 'Unseen' }])), before: [] }), fail: (status) => reject(status ? refuse(status) : new Error('offline')) });
  });
  const outbox = createOutbox({ save, storage: () => storage, delay: () => 1 });
  outbox.open(userId);
  return { outbox, requests };
}

test('a reload straight after a change sends it again, and the list shows it meanwhile', async () => {
  const storage = memory();
  const before = server(storage);
  before.outbox.add([{ id: 'a', inMyWords: true }]);
  await tick();
  before.outbox.add([{ id: 'a', inMyWords: false }]); // still waiting for the first one when the page goes away
  before.outbox.add([{ id: 'b', status: 'Known' }]);

  const after = server(storage);
  assert.equal(after.outbox.withPending({ id: 'b', status: 'NotAssessed', state: 'Unseen' }, Date.now()).status, 'Known');
  assert.deepEqual(after.requests[0].changes, [{ id: 'a', inMyWords: false }, { id: 'b', status: 'Known' }]);
  after.requests[0].answer();
  await tick();
  assert.equal(after.outbox.getState().status, 'saved');
  assert.equal(storage.size(), 0);
});

test('quick changes to a word end as the last one, with one request at a time', async () => {
  const { outbox, requests } = server(memory());
  for (let i = 0; i < 9; i += 1) outbox.add([{ id: 'a', inMyWords: i % 2 === 0 }]);
  await tick();
  outbox.add([{ id: 'a', inMyWords: false }]);
  await tick();
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].changes, [{ id: 'a', inMyWords: true }]);
  let shown;
  outbox.onSaved(({ items }) => { shown ??= items.a.state; });
  requests[0].answer();
  await tick();
  assert.equal(shown, 'Unseen'); // an older answer doesn't bring back what was changed since
  assert.deepEqual(requests[1].changes, [{ id: 'a', inMyWords: false }]);
});

test('no connection: changes wait, say so, and are sent later', async () => {
  const { outbox, requests } = server(memory());
  outbox.add([{ id: 'a', status: 'Known' }]);
  await tick();
  requests[0].fail();
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  assert.deepEqual(outbox.getState(), { status: 'waiting', count: 1 });
  await tick(15);
  requests[1].fail(409); // two requests saved the same word at once
  await tick(15);
  requests[2].answer();
  await tick();
  assert.deepEqual(outbox.getState(), { status: 'saved', count: 0 });
});

test('a change the server refuses is reported and does not hold back others', async () => {
  const { outbox, requests } = server(memory());
  const gone = outbox.add([{ id: 'gone', status: 'Known' }]);
  const fine = outbox.add([{ id: 'a', status: 'Known' }]);
  gone.catch(() => {});
  await tick();
  requests[0].fail(404);
  await tick();
  requests[1].fail(404);
  await tick();
  requests[2].answer();
  await assert.rejects(gone);
  await fine;
  assert.deepEqual(requests[2].changes, [{ id: 'a', status: 'Known' }]);
});

test('changes stay with their account and with their tab', async () => {
  const storage = memory();
  const first = server(storage);
  first.outbox.add([{ id: 'a', status: 'Known' }]);
  await tick();
  first.outbox.open('someone-else');
  assert.equal(first.outbox.getState().count, 0);
  first.requests[0].fail();
  await tick(15);
  assert.equal(first.requests.length, 1);

  const second = server(storage); // the owner again
  const tab = server(storage, 'nobody');
  tab.outbox.open('me');
  tab.outbox.add([{ id: 'b', status: 'Known' }]);
  second.requests[0].answer();
  await tick();
  assert.deepEqual(JSON.parse(storage.getItem('vocab-changes:me')).map((e) => e.changes[0].id), ['b']); // the first tab's success doesn't remove the other's change
});

test('undo restores exactly what was changed', () => {
  assert.deepEqual(reverse({ id: 'a', status: 'Familiar', state: 'Unseen' }, { inMyWords: true }), { id: 'a', inMyWords: false });
  assert.deepEqual(reverse({ id: 'a', status: 'Familiar', state: 'Paused' }, { inMyWords: false }), { id: 'a', inMyWords: true, isPaused: true });
  assert.deepEqual(reverse({ id: 'a', status: 'Familiar', state: 'Review' }, { status: 'Known' }), { id: 'a', status: 'Familiar' });
});
