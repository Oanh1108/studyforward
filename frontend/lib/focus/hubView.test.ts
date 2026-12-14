import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalStatus, groupByDay, highlightedMode, lastUsedMode, ranFull, recentDays } from './hubView.ts';

test('a goal not yet reached shows the count and what is left', () => {
  assert.deepEqual(goalStatus(10, 25), { reached: false, label: '10/25 phút', detail: 'còn 15 phút', percent: 40 });
});

test('a goal that is met says so instead of 56/25', () => {
  const s = goalStatus(56, 25);
  assert.equal(s.reached, true);
  assert.equal(s.label, 'Đạt mục tiêu');
  assert.equal(s.detail, 'vượt 31 phút');
  assert.equal(s.percent, 100);
  assert.equal(goalStatus(25, 25).detail, '25/25 phút');
});

test('an empty or odd goal never divides by zero', () => {
  assert.equal(goalStatus(0, 0).reached, false);
  assert.equal(goalStatus(5, 0).reached, true);
});

test('the highlighted card is the running one, else the last used, else none', () => {
  assert.deepEqual(highlightedMode('cafe', [{ mode: 'train' }]), { mode: 'cafe', why: 'running' });
  assert.deepEqual(highlightedMode(null, [{ mode: 'train' }, { mode: 'cafe' }]), { mode: 'train', why: 'last' });
  assert.deepEqual(highlightedMode(null, [{}]), { mode: 'flight', why: 'last' });
  assert.equal(highlightedMode(null, []), null);
  assert.equal(lastUsedMode([]), null);
});

test('the log is gathered by day with words a person uses', () => {
  const now = new Date(2026, 11, 14, 10);
  const at = (y: number, m: number, d: number) => ({ createdAt: new Date(y, m, d, 9).toISOString() });
  const groups = groupByDay([at(2026, 11, 14), at(2026, 11, 14), at(2026, 11, 13), at(2026, 11, 12), at(2025, 11, 28)], now);
  assert.deepEqual(groups.map((g) => [g.label, g.rows.length]), [['Hôm nay', 2], ['Hôm qua', 1], ['Thứ 7, 12/12', 1], ['Chủ nhật, 28/12/2025', 1]]);
});

test('a full-length session is never called stopped early', () => {
  assert.equal(ranFull({ status: 'aborted', actualMinutes: 25, targetMinutes: 25 }), true);
  assert.equal(ranFull({ status: 'aborted', actualMinutes: 16, targetMinutes: 25 }), false);
  assert.equal(ranFull({ status: 'completed', actualMinutes: 25, targetMinutes: 25 }), true);
});

test('recent days are whole: the total covers the hidden sessions and says how many there are', () => {
  const now = new Date(2026, 11, 14, 10);
  const at = (d: number, actualMinutes: number) => ({ createdAt: new Date(2026, 11, d, 9).toISOString(), actualMinutes });
  const days = recentDays([at(14, 25), at(12, 25), at(12, 15), at(12, 15), at(11, 25)], now, 2, 2);
  assert.deepEqual(days.map((d) => [d.label, d.total, d.rows.length, d.hidden]), [['Hôm nay', 25, 1, 0], ['Thứ 7, 12/12', 55, 2, 1]]);
});
