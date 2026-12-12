import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENE_VIDEOS, endSecondsFor, videosFor } from './sceneVideos.ts';

test('every video offered is at least as long as the session', () => {
  for (const mode of ['flight', 'train', 'cafe', 'library'] as const) {
    for (const minutes of [15, 25, 45, 60, 90]) {
      const list = videosFor(mode, minutes);
      assert.ok(list.length > 0, `${mode} ${minutes}`);
      for (const v of list) assert.ok(v.minutes >= minutes, `${mode} ${minutes}: ${v.id} is only ${v.minutes} min`);
    }
  }
});

test('the familiar scene stays first and only videos that fit are kept', () => {
  assert.deepEqual(videosFor('train', 90).map((v) => v.minutes), [121, 240, 300]);
  assert.equal(videosFor('cafe', 25)[0].id, 'vDlKWF3Qti4');
  assert.equal(videosFor('flight', 25)[0].id, '1aUd91YCKNI');
  // 58 minutes is too short for a 90 minute flight, so the next familiar scene leads
  assert.equal(videosFor('flight', 90)[0].id, 'JLieBjGe5Pc');
});

test('a session longer than every video gets the longest videos instead of an empty list', () => {
  const list = videosFor('library', 600);
  assert.equal(list[0].minutes, 180);
  assert.ok(list.length > 0);
});

test('free mode has no catalogue', () => {
  assert.deepEqual(videosFor('free', 25), []);
});

test('the video stops when the session does, never past its own end', () => {
  const v = SCENE_VIDEOS.flight[3];
  assert.equal(endSecondsFor(v, 25), 1500);
  assert.equal(endSecondsFor(v, 90), 60 * 60);
  assert.equal(endSecondsFor(undefined, 25), undefined);
});

test('ids are unique and well formed', () => {
  const ids = Object.values(SCENE_VIDEOS).flat().map((v) => v.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[\w-]{11}$/);
});
