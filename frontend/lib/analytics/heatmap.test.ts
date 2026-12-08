import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildHeatmap, levelOf, yearsOf, type ActivityDay } from './heatmap.ts';

const now = new Date(2026, 11, 7, 15); // Monday 7 December 2026
const day = (date: string, minutes: number): ActivityDay => ({ date, minutes, wordsLearned: 0, xpEarned: 0 });
const all = (h: ReturnType<typeof buildHeatmap>) => h.weeks.flat().filter((c) => c !== null);

test('colour steps follow the daily goal', () => {
  assert.deepEqual([0, 3, 10, 25, 50].map((v) => levelOf(v, 'minutes')), [0, 1, 2, 3, 4]);
});

test('the last year is 53 weeks ending today, Sunday first', () => {
  const h = buildHeatmap([day('2026-12-07', 3)], 'minutes', 'last', now);
  assert.equal(h.weeks.length, 53);
  assert.equal(new Date(all(h)[0].date + 'T12:00').getDay(), 0);
  assert.equal(all(h).at(-1)?.date, '2026-12-07');
  assert.deepEqual([h.total, h.activeDays], [3, 1]);
  // Tuesday to Saturday of this week have not happened
  assert.equal(h.weeks.at(-1)?.filter(Boolean).length, 2);
});

test('a calendar year starts on 1 January and leaves other years out', () => {
  const h = buildHeatmap([day('2025-12-31', 60), day('2026-01-01', 10)], 'minutes', 2026, now);
  assert.equal(all(h)[0].date, '2026-01-01');
  assert.equal(h.total, 10);
  assert.equal(h.months[0].month, 0);
});

test('month names never sit on top of each other', () => {
  const { months } = buildHeatmap([], 'minutes', 'last', now);
  assert.ok(months.length >= 11);
  assert.ok(months.every((m, i) => i === 0 || m.week - months[i - 1].week >= 3));
});

test('streaks survive a day that is not over yet', () => {
  const history = ['2026-12-01', '2026-12-04', '2026-12-05', '2026-12-06'].map((d) => day(d, 5));
  const h = buildHeatmap(history, 'minutes', 'last', now);
  assert.equal(h.currentStreak, 3);
  assert.equal(h.longestStreak, 3);
  assert.equal(buildHeatmap([...history, day('2026-12-07', 40)], 'minutes', 'last', now).best?.date, '2026-12-07');
});

test('offers the years that have study in them', () => {
  assert.deepEqual(yearsOf([day('2024-03-01', 1), day('2026-01-01', 1)], now), [2026, 2024]);
});

test('looking ahead starts today and keeps the days to come', () => {
  const h = buildHeatmap([day('2026-12-07', 4), day('2027-03-01', 9), day('2026-12-06', 50)], 'minutes', 'next', now);
  assert.equal(h.weeks.length, 53);
  assert.equal(all(h)[0].date, '2026-12-07');
  assert.equal(all(h).at(-1)?.date, '2027-12-11');
  assert.equal(h.total, 13); // yesterday is not part of what is coming
});
