import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scriptChunks, scriptLines } from './script.ts';

test('the speaker marks are left out of the lines', () => {
  assert.deepEqual(scriptLines('W: Hey, Oliver.\n\nM1: Yes.\nPlain line'), ['Hey, Oliver.', 'Yes.', 'Plain line']);
});

test('lines are kept whole, in stretches the server will take', () => {
  const chunks = scriptChunks(['aaaa', 'bbbb', 'cccc'], 9);
  assert.deepEqual(chunks, ['aaaa bbbb', 'cccc']);
  const long = scriptChunks(['one two three four five six'], 10);
  assert.ok(long.every((c) => c.length <= 10));
  assert.equal(long.join(' '), 'one two three four five six');
  assert.deepEqual(scriptChunks([]), []);
});
