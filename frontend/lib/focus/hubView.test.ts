import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalStatus, highlightedMode, lastUsedMode } from './hubView.ts';

test('a goal not yet reached shows the count and what is left', () => {
  assert.deepEqual(goalStatus(10, 25), { reached: false, label: '10/25 phút', detail: 'còn 15 phút', percent: 40 });
});

test('a goal that is met says so instead of 56/25', () => {
  const s = goalStatus(56, 25);
  assert.equal(s.reached, true);
  assert.equal(s.label, 'Đạt mục tiêu');
  assert.equal(s.detail, 'vượt 31 phút');
  assert.equal(s.percent, 100);
  assert.equal(goalStatus(25, 25).detail, 'vừa đủ');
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
