import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, LIBRARY, MUSIC, clock, pickVideos } from './library.ts';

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

test('the admin\'s changes are applied to the ready-made list and added videos come last', async () => {
  const { mergeLibrary, parseDuration, LIBRARY } = await import('./library.ts');
  const first = LIBRARY[0];
  const merged = mergeLibrary(LIBRARY, [
    { id: first.id, title: 'Renamed', series: first.series, level: 'C1', seconds: 10, hidden: false },
    { id: LIBRARY[1].id, title: LIBRARY[1].title, series: '', level: 'A1', seconds: 5, hidden: true },
    { id: 'abcdefghijk', title: 'Mine', series: 'Mine', level: 'B2', seconds: 0, hidden: false },
  ]);
  assert.equal(merged.length, LIBRARY.length + 1);
  assert.deepEqual([merged[0].title, merged[0].level, merged[0].changed], ['Renamed', 'C1', true]);
  assert.equal(merged[1].hidden, true);
  assert.equal(merged[2].changed, false);
  assert.deepEqual([merged.at(-1)!.id, merged.at(-1)!.custom], ['abcdefghijk', true]);
  assert.deepEqual(['4:17', '4.07', '257', '', 'abc'].map(parseDuration), [257, 247, 257, 0, 0]);
});

test('music and library videos all have valid fields and unique ids', () => {
  const all = [...LIBRARY, ...MUSIC];
  assert.ok(MUSIC.length > 0);
  assert.ok(all.every((v) => /^[\w-]{11}$/.test(v.id) && v.title && v.seconds > 0));
  assert.equal(new Set(all.map((v) => v.id)).size, all.length);
});
