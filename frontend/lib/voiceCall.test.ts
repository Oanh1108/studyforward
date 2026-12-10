import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEndpointer, speechChunks } from './voiceCall.ts';

const run = (levels: Array<[number, number]>) => {
  const e = createEndpointer();
  return levels.map(([level, t]) => e.update(level, t));
};

test('silence alone never ends a turn', () => {
  assert.ok(run([[0, 0], [0.02, 3000], [0.01, 9000], [0, 25_000]]).every((d) => d === 'wait'));
});

test('a sentence ends after enough quiet, not before', () => {
  const out = run([[0.5, 0], [0.6, 400], [0.5, 800], [0.05, 1200], [0.05, 2000], [0.05, 2300]]);
  assert.deepEqual(out, ['wait', 'wait', 'wait', 'wait', 'wait', 'stop']);
});

test('a pause that is not fully quiet stays inside the sentence', () => {
  const out = run([[0.5, 0], [0.5, 500], [0.15, 1000], [0.15, 2000], [0.15, 3000]]);
  assert.ok(out.every((d) => d === 'wait'));
});

test('a click or cough is not a sentence', () => {
  const out = run([[0.9, 0], [0.02, 100], [0.02, 3000], [0.02, 6000]]);
  assert.ok(out.every((d) => d === 'wait'));
});

test('a very long turn is cut off', () => {
  const e = createEndpointer();
  assert.equal(e.update(0.5, 0), 'wait');
  assert.equal(e.update(0.5, 29_000), 'wait');
  assert.equal(e.update(0.5, 31_000), 'stop');
});

test('heardSpeech tells whether anyone spoke yet', () => {
  const e = createEndpointer();
  e.update(0.02, 0);
  assert.equal(e.heardSpeech, false);
  e.update(0.5, 100);
  assert.equal(e.heardSpeech, true);
});

test('long replies are spoken in pieces that never cut a sentence in half', () => {
  const text = 'Hello there. ' + 'This is a longer second sentence about grammar. ' + 'And a third one!';
  assert.deepEqual(speechChunks(text, 60), ['Hello there. This is a longer second sentence about grammar.', 'And a third one!']);
  assert.deepEqual(speechChunks(''), []);
  assert.deepEqual(speechChunks('no punctuation at all'), ['no punctuation at all']);
  assert.ok(speechChunks('x'.repeat(450), 200).every((c) => c.length <= 200));
});
