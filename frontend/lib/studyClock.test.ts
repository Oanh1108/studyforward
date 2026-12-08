import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDLE_SECONDS, TICK_SECONDS, tick } from './studyClock.ts';

test('a minute of practice counts once', () => {
  let seconds = 0;
  let minutes = 0;
  for (let i = 0; i < 120 / TICK_SECONDS; i++) {
    const next = tick(seconds, true, 0);
    seconds = next.seconds;
    if (next.minute) minutes++;
  }
  assert.equal(minutes, 2);
});

test('a hidden tab or a learner who walked away counts nothing', () => {
  assert.deepEqual(tick(55, false, 0), { seconds: 55, minute: false });
  assert.deepEqual(tick(55, true, IDLE_SECONDS + 1), { seconds: 55, minute: false });
});
