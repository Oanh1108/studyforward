import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markTyped, missingWord, shapeOf } from './typing.ts';

const wrongOf = (target: string, typed: string) => markTyped(target, typed).filter((p) => p.wrong).map((p) => p.text);

test('a finished word that is not in the sentence is wrong, even by one letter', () => {
  assert.deepEqual(wrongOf('Do you make mistakes in English?', 'Do yuo make '), ['yuo']);
  assert.deepEqual(wrongOf('Do you make mistakes in English?', 'Do you make mistakes in English?'), []);
});

test('the word still being typed is only wrong once it cannot become a word of the sentence', () => {
  assert.deepEqual(wrongOf('Do you make mistakes', 'Do you mis'), []);
  assert.deepEqual(wrongOf('Do you make mistakes', 'Do you misx'), ['misx']);
});

test('capitals, punctuation and equivalent spellings are not mistakes', () => {
  assert.deepEqual(wrongOf("It's an e-mail, OK?", "its an email, ok? "), []);
});

test('the spaces are kept so the text can be drawn exactly as typed', () => {
  assert.equal(markTyped('a b', 'a  b').map((p) => p.text).join(''), 'a  b');
});

test('the missing word is the first one not typed yet', () => {
  assert.equal(missingWord('Do you make mistakes?', ''), 'Do');
  assert.equal(missingWord('Do you make mistakes?', 'do you'), 'make');
  assert.equal(missingWord('Do you make mistakes?', 'do you make mistakes'), null);
});

test('a hint can give the shape of the word first', () => {
  assert.equal(shapeOf('mistakes'), 'm _ _ _ _ _ _ _');
});
