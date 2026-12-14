import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findMistakes } from './mistakes.ts';

const wrong = (list: { word: string; wrong: boolean }[]) => list.filter((w) => w.wrong).map((w) => w.word);

test('nothing to fix without a correction, or when only punctuation differs', () => {
  assert.equal(findMistakes('I like tea', ''), null);
  assert.equal(findMistakes('I like tea', undefined), null);
  assert.equal(findMistakes('hello how are you', 'Hello, how are you?'), null);
});

test('marks the wrong words on both sides and offers the right ones to practise', () => {
  const found = findMistakes('Yesterday I go to school', 'Yesterday, I went to school.');
  assert.ok(found);
  assert.equal(found.score, 80);
  assert.deepEqual(wrong(found.said), ['go']);
  assert.deepEqual(wrong(found.better), ['went']);
  assert.deepEqual(found.practise, ['went']);
});

test('a word that should not be there lowers the score', () => {
  const found = findMistakes('I am agree', 'I agree');
  assert.ok(found);
  assert.deepEqual(wrong(found.said), ['am']);
  assert.deepEqual(found.practise, []);
  assert.equal(found.score, 67);
});

test('a Vietnamese sentence gets the English one and no score', () => {
  const found = findMistakes('Tôi muốn đặt bàn', 'I would like to book a table.');
  assert.ok(found);
  assert.equal(found.score, null);
  assert.deepEqual(wrong(found.said), []);
});
