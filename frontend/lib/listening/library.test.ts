import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, LIBRARY, clock, pickVideos } from './library.ts';

test('every video has a proper, unique id', () => {
  assert.ok(LIBRARY.every((v) => /^[\w-]{11}$/.test(v.id) && v.title && v.seconds > 0));
  assert.equal(new Set(LIBRARY.map((v) => v.id)).size, LIBRARY.length);
});

test('the unfiltered list opens with a mix of levels and loses nothing', () => {
  const all = pickVideos('all');
  assert.deepEqual(all.slice(0, 5).map((v) => v.level), LEVELS);
  assert.equal(all.length, LIBRARY.length);
});

test('a level shows only its own videos', () => {
  assert.ok(LEVELS.every((level) => pickVideos(level).length > 0 && pickVideos(level).every((v) => v.level === level)));
});

test('lengths read as a clock', () => {
  assert.equal(clock(305), '5:05');
});
