import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yearOf, yearsOf } from './videos.ts';

test('the year is read from the test name', () => {
  assert.equal(yearOf('2026 - TEST 1'), '2026');
  assert.equal(yearOf('ETS 2024 Test 3'), '2024');
  assert.equal(yearOf('Mẹo làm bài'), 'Khác');
});

test('years come newest first, with the unnamed ones last', () => {
  const videos = ['2023 - TEST 3', 'Mẹo', '2026 - TEST 1', '2024 - TEST 1', '2026 - TEST 2'].map((testName) => ({ testName }));
  assert.deepEqual(yearsOf(videos), ['2026', '2024', '2023', 'Khác']);
});
