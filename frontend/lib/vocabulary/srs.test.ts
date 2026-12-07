import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildQueue, forecast, isDue, overview, whenAgain, type SrsWord } from './srs.ts';

const now = new Date(2026, 11, 7, 10, 0);
const at = (days: number, hour = 12) => new Date(2026, 11, 7 + days, hour).toISOString();
const word = (id: number, extra: Partial<SrsWord> = {}): SrsWord => ({ id, folderId: null, ...extra });
const reviewed = (id: number, due: number, status = 'learning') => word(id, { lastReviewedAt: at(-3), nextReviewAt: at(due), status });

const words = [word(1), reviewed(2, -2), reviewed(3, 0), reviewed(4, 1), reviewed(5, 3, 'mastered'), word(6, { nextReviewAt: at(-1) })];

test('due means reviewed before and scheduled for today or earlier', () => {
  assert.equal(isDue(words[1], now), true);
  assert.equal(isDue(words[2], now), true); // later today still counts
  assert.equal(isDue(words[3], now), false);
  assert.equal(isDue(words[5], now), false); // never reviewed: new, not overdue
});

test('the overview adds up to all the words', () => {
  const o = overview(words, now);
  assert.deepEqual(o, { due: 2, fresh: 2, learning: 3, mastered: 1 });
  assert.equal(o.fresh + o.learning + o.mastered, words.length);
});

test('overdue words are forecast today, later ones on their day', () => {
  assert.deepEqual(forecast(words, now, 4).map((d) => d.count), [2, 1, 0, 1]);
});

test('a session starts with the most overdue and respects the size', () => {
  assert.deepEqual(buildQueue(words, 'due', 0, now).map((w) => w.id), [2, 3]);
  assert.deepEqual(buildQueue(words, 'due', 1, now).map((w) => w.id), [2]);
  assert.deepEqual(buildQueue(words, 'new', 10, now).map((w) => w.id), [1, 6]);
});

test('says when a word comes back', () => {
  assert.equal(whenAgain(at(0, 23), now), 'hôm nay');
  assert.equal(whenAgain(at(1, 1), now), 'ngày mai');
  assert.equal(whenAgain(at(6), now), 'sau 6 ngày');
  assert.equal(whenAgain(null, now), '');
});
