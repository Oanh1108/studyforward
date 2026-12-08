import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareWords } from '../speechAudio.ts';
import { explainMistakes } from './mistakes.ts';

const explain = (target: string, typed: string) => explainMistakes(compareWords(target, typed));

test('tells a misspelling from a word never typed', () => {
  // as typed in the screenshot that asked for this
  const out = explain('So, listen carefully and see if you get all of the questions correctly.', 'so lisence care fully and sh');
  assert.deepEqual(out.mistakes, [
    { typed: 'lisence', right: 'listen', split: false },
    { typed: 'care fully', right: 'carefully', split: true },
  ]);
  assert.deepEqual(out.extra, ['sh']);
  assert.deepEqual(out.words.slice(0, 5).map((w) => w.status), ['correct', 'wrong', 'wrong', 'correct', 'missing']);
  assert.ok(out.words.slice(5).every((w) => w.status === 'missing'));
});

test('a perfect answer has nothing to explain', () => {
  const out = explain('Are you ready?', 'are you ready');
  assert.deepEqual([out.mistakes, out.extra], [[], []]);
  assert.ok(out.words.every((w) => w.status === 'correct'));
});

test('unrelated words are extra, not a misspelling', () => {
  const out = explain('Hello there.', 'hello banana there');
  assert.deepEqual([out.mistakes, out.extra], [[], ['banana']]);
});

test('pairs keep the order of the sentence', () => {
  const out = explain('We welcome our American friends naturally.', 'we welcom our merican friends naturaly');
  assert.deepEqual(out.mistakes.map((m) => `${m.typed}>${m.right}`), ['welcom>welcome', 'merican>American', 'naturaly>naturally']);
});
