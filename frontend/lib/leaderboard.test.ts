import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysLeft } from './leaderboardApi.ts';

test('days left count today, by the day in Vietnam', () => {
  assert.equal(daysLeft('2026-12-13', Date.parse('2026-12-09T05:00:00Z')), 5);
  // 23:30 UTC on the 12th is already the 13th in Vietnam
  assert.equal(daysLeft('2026-12-13', Date.parse('2026-12-12T23:30:00Z')), 1);
});
