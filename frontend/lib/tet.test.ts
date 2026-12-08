import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tetCountdown, tetSeason } from './tet.ts';

test('counts down the calendar days to Tet, whatever the hour', () => {
  assert.deepEqual(tetSeason(new Date(2026, 11, 8, 23, 59)), { name: 'Đinh Mùi', daysLeft: 60 });
  assert.equal(tetSeason(new Date(2027, 1, 5, 0, 1))?.daysLeft, 1);
});

test('decorates only around Tet', () => {
  assert.equal(tetSeason(new Date(2026, 10, 1)), null);
  assert.equal(tetSeason(new Date(2027, 1, 20))?.daysLeft, -14);
  assert.equal(tetSeason(new Date(2027, 1, 21)), null);
  assert.equal(tetSeason(new Date(2027, 5, 1)), null);
});

test('says the right thing before, on and after the day', () => {
  assert.equal(tetCountdown({ name: 'Đinh Mùi', daysLeft: 60 }), 'Còn 60 ngày đến Tết Đinh Mùi');
  assert.equal(tetCountdown({ name: 'Đinh Mùi', daysLeft: 0 }), 'Chúc mừng năm mới Đinh Mùi!');
  assert.equal(tetCountdown({ name: 'Đinh Mùi', daysLeft: -3 }), 'Xuân Đinh Mùi an khang');
});
