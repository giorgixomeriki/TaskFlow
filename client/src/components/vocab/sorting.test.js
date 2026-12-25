import test from 'node:test';
import assert from 'node:assert/strict';
import { merge as toSend } from './outbox.js';
import { currentId, decide, leaveOut, move, newSession, summary, undo } from './sorting.js';

const item = (id, more = {}) => ({ id, status: 'NotAssessed', state: 'Unseen', ...more });
const start = () => newSession({ ids: ['a', 'b', 'c'], onlyNew: true });

test('a decision moves to the next word and is waiting to be saved', () => {
  const s = decide(start(), item('a'), 'know');
  assert.equal(currentId(s), 'b');
  assert.deepEqual(s.pending, [{ id: 'a', status: 'Known' }]); // My Words isn't mentioned, so it can't change
});

test('only “want to learn” adds a word to My Words', () => {
  assert.deepEqual(decide(start(), item('a'), 'learn').pending, [{ id: 'a', status: 'Learning', inMyWords: true }]);
  assert.deepEqual(decide(start(), item('a', { state: 'Review' }), 'learn').pending, [{ id: 'a', status: 'Learning' }]);
});

test('undo returns to the word and puts back exactly what was there', () => {
  const s = undo(decide(start(), item('a', { status: 'Familiar' }), 'learn'));
  assert.equal(currentId(s), 'a');
  assert.deepEqual(toSend(s.pending), [{ id: 'a', status: 'Familiar', inMyWords: false }]);
  assert.deepEqual(undo(start()), start());
});

test('correcting a decision takes back an automatic add, but not a word that was already there', () => {
  const again = (word) => decide(move(decide(start(), word, 'learn'), -1), word, 'know');
  assert.deepEqual(toSend(again(item('a')).pending), [{ id: 'a', status: 'Known', inMyWords: false }]);
  assert.deepEqual(toSend(again(item('a', { state: 'Learning' })).pending), [{ id: 'a', status: 'Known' }]);
  assert.equal(currentId(undo(again(item('a')))), 'a');
});

test('skipped words are counted apart and assessed elsewhere ones leave the queue', () => {
  let s = move(start(), 1);
  s = leaveOut(s, ['a', 'c']);
  assert.deepEqual(s.ids, ['a', 'b']); // what has been passed stays, so the position holds
  s = decide(s, item('b'), 'difficult');
  assert.equal(currentId(s), null);
  assert.deepEqual(summary(s).skipped, ['a']);
  assert.equal(summary(s).counts.difficult, 1);
  assert.equal(move(s, 5).at, 2);
  assert.equal(move(start(), -1).at, 0);
});
