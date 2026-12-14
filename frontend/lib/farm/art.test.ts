import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARACTER_ART, PET_ART } from '../companion/artData.ts';
import { characterSvg, petSvg, withBlink } from '../companion/art.ts';
import { bedSvg, ownIds } from './art.ts';

test('every bed stage has a drawing, and an unknown crop borrows the carrot', () => {
  for (const stage of ['empty', 'locked', 'sprout', 'growing', 'ripe'] as const) assert.match(bedSvg(stage, 'strawberry'), /^<svg /);
  assert.equal(bedSvg('ripe', 'mango'), bedSvg('ripe', 'carrot'));
});

test('two beds with the same picture do not share gradient ids', () => {
  const one = ownIds(bedSvg('ripe'), 'bed1');
  const two = ownIds(bedSvg('ripe'), 'bed2');
  const ids = (s: string) => [...s.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids(one).length > 0);
  assert.equal(ids(one).filter((id) => ids(two).includes(id)).length, 0);
  for (const [, ref] of one.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids(one).includes(ref), ref);
});

test('both open eyes of every character and pet can blink', () => {
  const drawings = [...Object.keys(CHARACTER_ART).map((p) => characterSvg(p, {}, 'ok')), ...Object.keys(PET_ART).map((k) => petSvg(k, 'ok'))];
  for (const svg of drawings) {
    // the drawing carries the "ok" and "hungry" faces, two eyes each
    assert.equal(withBlink(svg).split('class="cmp-blink"').length - 1, 4);
  }
});
