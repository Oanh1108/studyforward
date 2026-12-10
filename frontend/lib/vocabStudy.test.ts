import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getWordMeaning, normalizeInputString } from './vocabStudy.ts';

const word = (extra: object) => ({ word: 'x', ...extra }) as never;

test('getWordMeaning prefers meaning, then the older field names, and trims', () => {
  assert.equal(getWordMeaning(word({ meaning: ' xin chào ' })), 'xin chào');
  assert.equal(getWordMeaning(word({ vietnameseMeaning: 'a', definition: 'b' })), 'a');
  assert.equal(getWordMeaning(word({ definition: 'b', translation: 'c' })), 'b');
  assert.equal(getWordMeaning(word({ translation: 'c' })), 'c');
});

test('getWordMeaning is empty when there is nothing', () => {
  assert.equal(getWordMeaning(null), '');
  assert.equal(getWordMeaning(undefined), '');
  assert.equal(getWordMeaning(word({})), '');
});

test('normalizeInputString ignores case and extra spaces', () => {
  assert.equal(normalizeInputString('  Ice   Cream '), 'ice cream');
  assert.equal(normalizeInputString(''), '');
  assert.equal(normalizeInputString(undefined as never), '');
});
