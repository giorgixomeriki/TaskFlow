import assert from 'node:assert/strict';
import { test } from 'node:test';
import { grade, isNearMiss, matches } from './grading.js';

// The same cases as TextAnswerCheckerTests on the server.
test('differences that are not mistakes', () => {
  for (const [given, expected] of [["I don't know", 'I do not know.'], ['i do not know', "I don't know."], ['I don’t know', 'I do not know'], ["  She's   working ", 'She is working.'], ["He's worked here for two years", 'He has worked here for two years.'],
    ["I can't come", 'I cannot come'], ["They won't agree", 'They will not agree'], ["Look, it's raining!", 'Look! It is raining.'], ["I'd like that", 'I would like that'], ["weren't", 'were not']]) assert.ok(matches(given, expected), given);
});
test('differences that are', () => {
  for (const [given, expected] of [["I didn't went", 'I did not go'], ['its broken', 'It is broken'], ['He is worked here', 'He has worked here'], ['She work here', 'She works here'], ['the meeting is at 3.5', 'the meeting is at 35'], ["John's here", 'Johns here'], ['', 'anything'], ['...', 'anything'], [null, 'anything']]) assert.ok(!matches(given, expected), String(given));
});
test('one typo', () => {
  for (const [given, expected, near] of [['I recieved it', 'I received it', true], ['I receivd it', 'I received it', true], ['I sent it', 'I received it', false], ['an book', 'a book', false], ['I received it', 'I received it', false]]) assert.equal(isNearMiss(given, expected), near, given);
});
test('a form from the sentence counts only in the sentence', () => {
  const accepted = { word: ['go'], inSentences: ['went'] };
  assert.equal(grade(accepted, { exercise: 'FillGap', response: 'went' }).isCorrect, true);
  assert.equal(grade(accepted, { exercise: 'TypeWord', response: 'went' }).isCorrect, false);
  assert.equal(grade(accepted, { exercise: 'Flashcard', rating: 'Again' }).isCorrect, false);
});
