import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeMessages, timeLabel } from './messages.ts';

test('a message that arrives twice is shown once, in order', () => {
  const merged = mergeMessages([{ id: 2, t: 'b' }], [{ id: 3, t: 'c' }, { id: 2, t: 'b2' }, { id: 1, t: 'a' }]);
  assert.deepEqual(merged.map((m) => m.t), ['a', 'b2', 'c']);
});

test('the older a message, the more of its date is told', () => {
  const now = new Date(2026, 11, 14, 15);
  assert.equal(timeLabel(new Date(2026, 11, 14, 9, 5).toISOString(), now), '09:05');
  assert.equal(timeLabel(new Date(2026, 11, 12, 9, 5).toISOString(), now), '12/12 09:05');
  assert.equal(timeLabel(new Date(2025, 0, 3).toISOString(), now), '03/01/2025');
});
