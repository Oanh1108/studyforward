import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getWordMeaning, progressOf, normalizeInputString } from './vocabStudy.ts';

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

test('progress counts mastered, learning and unreviewed words apart', () => {
  const at = '2026-12-01T00:00:00Z';
  assert.deepEqual(
    progressOf([
      { status: 'mastered', stage: 1, lastReviewedAt: at },
      { status: 'learning', stage: 4, lastReviewedAt: at },
      { status: 'learning', stage: 2, lastReviewedAt: at },
      { status: 'new', stage: 1, lastReviewedAt: null },
    ]),
    { total: 4, mastered: 2, learning: 1, fresh: 1 },
  );
});
