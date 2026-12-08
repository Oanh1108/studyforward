import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COVER_COLORS, colorOfCover, colorOfTest, isAutoCover, otherColor } from './videos.ts';

test('the colour is read back from a drawn cover only', () => {
  const drawn = 'https://x.public.blob.vercel-storage.com/course-covers/auto-c3-AbC12.jpeg';
  assert.equal(isAutoCover(drawn), true);
  assert.equal(colorOfCover(drawn), 3);
  assert.equal(colorOfCover('https://x.public.blob.vercel-storage.com/course-covers/bia-c3.png'), null);
});

test('videos of one test share a colour', () => {
  assert.equal(colorOfTest('2023 - TEST 3'), colorOfTest(' 2023 - test 3 '));
  assert.ok(COVER_COLORS[colorOfTest('bất kỳ')]);
});

test('a random colour is never the one already there', () => {
  for (let current = 0; current < COVER_COLORS.length; current++) {
    for (const pick of [0, 0.3, 0.7, 0.999]) assert.notEqual(otherColor(current, pick), current);
  }
});
