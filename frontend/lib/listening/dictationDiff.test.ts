import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanWord, computeDictationDiff, renderHint, wordSimilarity } from './dictationDiff.ts';

const statuses = (expected: string, typed: string) => computeDictationDiff(expected, typed).items.map((i) => i.status);

test('cleanWord ignores case and punctuation but keeps apostrophes', () => {
  assert.equal(cleanWord('Hotel,'), 'hotel');
  assert.equal(cleanWord("Don't!"), "don't");
});

test('wordSimilarity is 1 for the same word, 0 against nothing, and between for a near miss', () => {
  assert.equal(wordSimilarity('Hotel', 'hotel.'), 1);
  assert.equal(wordSimilarity('hotel', ''), 0);
  const near = wordSimilarity('vacation', 'vacasion');
  assert.ok(near > 0.5 && near < 1);
});

test('renderHint keeps the first letter of each word and hides the rest', () => {
  assert.equal(renderHint('At the Riverview Hotel'), 'A_ t__ R________ H____');
  assert.equal(renderHint('a I'), 'a I'); // one-letter words are shown as they are
});

test('a perfect answer is 100 percent', () => {
  const result = computeDictationDiff('At the Riverview Hotel.', 'at the riverview hotel');
  assert.equal(result.accuracy, 100);
  assert.equal(result.correctWords, 4);
  assert.equal(result.totalWords, 4);
  assert.deepEqual(statuses('At the Riverview Hotel.', 'at the riverview hotel'), ['correct', 'correct', 'correct', 'correct']);
});

test('a misspelt word is a typo, and the others stay correct', () => {
  assert.deepEqual(statuses('three day vacation', 'three day vacasion'), ['correct', 'correct', 'typo']);
  assert.equal(computeDictationDiff('three day vacation', 'three day vacasion').accuracy, 67);
});

test('a skipped word is missing without throwing off the words after it', () => {
  assert.deepEqual(statuses('a three day vacation', 'a day vacation'), ['correct', 'missing', 'correct', 'correct']);
});

test('an added word is extra', () => {
  assert.deepEqual(statuses('three day vacation', 'three long day vacation'), ['correct', 'extra', 'correct', 'correct']);
});

test('nothing typed marks every word missing; nothing expected gives an empty result', () => {
  assert.deepEqual(statuses('two words', ''), ['missing', 'missing']);
  assert.deepEqual(computeDictationDiff('', 'anything'), { items: [], accuracy: 0, totalWords: 0, correctWords: 0 });
});
