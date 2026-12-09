import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepSavedLessons, loadSavedLessons, mergeSavedLessons, newestUpdate } from './savedLessons.ts';

const row = (id: number, updatedAt: string, title = `t${id}`) => ({ id, updatedAt, youtubeVideoId: `video${id}`, title });
const tab = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};

test('asks for what changed after the newest lesson held', () => {
  assert.equal(newestUpdate([]), null);
  assert.equal(newestUpdate([row(1, '2026-12-01T00:00:00.000Z'), row(2, '2026-12-05T00:00:00.000Z'), row(3, '2026-12-03T00:00:00.000Z')]), '2026-12-05T00:00:00.000Z');
});

test('brings the held lessons up to date: changed ones replace, deleted ones go, newest first', () => {
  const held = [row(1, '2026-12-01T00:00:00.000Z'), row(2, '2026-12-02T00:00:00.000Z'), row(3, '2026-12-03T00:00:00.000Z')];
  const merged = mergeSavedLessons(held, [1, 3, 4], [row(1, '2026-12-09T00:00:00.000Z', 'renamed'), row(4, '2026-12-08T00:00:00.000Z')]);
  assert.deepEqual(merged.map((r) => [r.id, r.title]), [[1, 'renamed'], [4, 't4'], [3, 't3']]);
});

test('nothing changed leaves the lessons as they were', () => {
  const held = [row(2, '2026-12-02T00:00:00.000Z'), row(1, '2026-12-01T00:00:00.000Z')];
  assert.deepEqual(mergeSavedLessons(held, [1, 2], []), held);
});

test('the held copy belongs to one account and survives only if it is sound', () => {
  const storage = tab();
  keepSavedLessons(storage, 'an', [row(1, '2026-12-01T00:00:00.000Z')]);
  assert.equal(loadSavedLessons(storage, 'an').length, 1);
  assert.deepEqual(loadSavedLessons(storage, 'binh'), []);
  assert.deepEqual(loadSavedLessons(storage, ''), []);
  storage.data.set('youtube:saved-lessons:v1:an', '[{"id":"x"}]');
  assert.deepEqual(loadSavedLessons(storage, 'an'), []);
  storage.data.set('youtube:saved-lessons:v1:an', '{broken');
  assert.deepEqual(loadSavedLessons(storage, 'an'), []);
});

test('a full storage drops the copy instead of keeping a stale one', () => {
  const storage = tab();
  keepSavedLessons(storage, 'an', [row(1, '2026-12-01T00:00:00.000Z')]);
  const full = { ...storage, setItem: () => { throw new Error('quota'); } };
  keepSavedLessons(full, 'an', [row(2, '2026-12-02T00:00:00.000Z')]);
  assert.deepEqual(loadSavedLessons(storage, 'an'), []);
});
