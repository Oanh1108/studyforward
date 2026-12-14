import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAUSE_LIMIT_MS, boardingOf } from './presence.ts';
import { pause, resume, startRun } from './timer.ts';

const MIN = 60_000;

test('pauses are left out of the time the room is told', () => {
  const run = resume(pause(startRun('cafe', 25, 1000), 1000 + 5 * MIN), 1000 + 8 * MIN);
  const b = boardingOf(run, 'B02', 1000 + 10 * MIN);
  assert.equal(b?.elapsedMs, 7 * MIN);
  assert.equal(b?.startedAt, 1000 + 3 * MIN);
  assert.equal(b?.paused, false);
});

test('a short pause stays in the room, a long one and a finished run leave it', () => {
  const paused = pause(startRun('train', 25, 0), 2 * MIN);
  assert.equal(boardingOf(paused, '', 3 * MIN)?.paused, true);
  assert.equal(boardingOf(paused, '', 2 * MIN + PAUSE_LIMIT_MS + 1), null);
  assert.equal(boardingOf(startRun('train', 25, 0), '', 25 * MIN), null);
  assert.equal(boardingOf(null, '', 0), null);
});
