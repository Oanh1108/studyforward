import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatStudied, groupByMode, minutesSince } from './studyRoom.ts';

test('minutesSince floors and never goes negative', () => {
  assert.equal(minutesSince(0, 125_000), 2);
  assert.equal(minutesSince(10_000, 0), 0);
});

test('formatStudied', () => {
  assert.equal(formatStudied(7), '7 phút');
  assert.equal(formatStudied(60), '1 giờ');
  assert.equal(formatStudied(65), '1 giờ 05 phút');
});

test('groupByMode puts the busiest place first and the longest-studying learner first', () => {
  const g = groupByMode([
    { userId: 1, mode: 'cafe', startedAt: 5, targetMinutes: 25 },
    { userId: 2, mode: 'train', startedAt: 9, targetMinutes: 25 },
    { userId: 3, mode: 'train', startedAt: 2, targetMinutes: 25 },
    { userId: 4, startedAt: 1, targetMinutes: 25 },
  ]);
  assert.deepEqual(g.map((x) => x.mode), ['train', 'cafe', 'flight']);
  assert.deepEqual(g[0].learners.map((l) => l.userId), [3, 2]);
});

import { progressOf, totalMinutes } from './studyRoom.ts';

test('progressOf is capped at 1 and safe with no target', () => {
  assert.equal(progressOf(0, 10, 300_000), 0.5);
  assert.equal(progressOf(0, 10, 3_600_000), 1);
  assert.equal(progressOf(0, 0, 60_000), 0);
});

test('totalMinutes adds everyone up', () => {
  assert.equal(totalMinutes([{ startedAt: 0 }, { startedAt: 60_000 }], 180_000), 5);
});

test('a paused learner stops gaining minutes', () => {
  assert.equal(totalMinutes([{ startedAt: 0, paused: true, elapsedMs: 120_000 }], 600_000), 2);
});
