import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hear, newTurn, type TurnState } from './turn.ts';

/** Feeds levels 100 ms apart and returns when the turn stopped listening. */
function run(levels: number[]): { state: TurnState; after: number } {
  let turn = newTurn(0);
  for (let i = 0; i < levels.length; i++) {
    const next = hear(turn, levels[i], (i + 1) * 100);
    turn = next.turn;
    if (next.state !== 'listening') return { state: next.state, after: (i + 1) * 100 };
  }
  return { state: 'listening', after: levels.length * 100 };
}

const times = (n: number, level: number) => Array<number>(n).fill(level);
const talk = (n: number) => Array.from({ length: n }, (_, i) => (i % 4 === 3 ? 0.04 : 0.5));

test('the turn ends a moment after the learner stops talking', () => {
  const { state, after } = run([...times(5, 0.02), ...talk(20), ...times(40, 0.02)]);
  assert.equal(state, 'done');
  assert.ok(after >= 3900 && after <= 4100, String(after));
});

test('a pause to think in the middle of a sentence does not end the turn', () => {
  assert.equal(run([...talk(10), ...times(12, 0.02), ...talk(10)]).state, 'listening');
});

test('silence, or a single knock, is given up on without sending', () => {
  assert.deepEqual(run(times(200, 0.02)), { state: 'silent', after: 15000 });
  assert.equal(run([...times(5, 0.02), 0.9, ...times(200, 0.02)]).state, 'silent');
});

test('a steady fan is not taken for speech', () => {
  assert.equal(run([0, ...times(200, 0.1)]).state, 'silent');
  assert.equal(run([...times(10, 0.1), ...talk(20), ...times(30, 0.1)]).state, 'done');
});

test('a quiet voice is still heard', () => {
  assert.equal(run([...times(5, 0.01), ...times(10, 0.12), ...times(30, 0.01)]).state, 'done');
});

test('talking without an end is cut off and sent', () => {
  assert.deepEqual(run(Array.from({ length: 600 }, (_, i) => talk(600)[i])), { state: 'done', after: 45000 });
});
