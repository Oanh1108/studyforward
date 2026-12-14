import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENE_VIDEOS, endSecondsFor, nextVideo, videosAbout, videosFor, withWatched } from './sceneVideos.ts';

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
  assert.ok(videosFor('train', 90).every((v) => v.minutes >= 90));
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

test('each finished session on the train brings a video not watched yet, whatever its length', () => {
  let watched: string[] = [];
  const seen = new Set<string>();
  for (const minutes of [25, 90, 25, 50, 90, 25, 25, 90]) {
    const video = nextVideo(videosAbout('train', minutes), watched)!;
    assert.ok(video.minutes >= minutes && !seen.has(video.id), video.id);
    seen.add(video.id);
    watched = withWatched(watched, video.id);
  }
});

test('when all have been watched the oldest comes back, and a broken one is passed over', () => {
  const [a, b, c] = SCENE_VIDEOS.train;
  assert.equal(nextVideo([a, b, c], [b.id, c.id, a.id])!.id, b.id);
  assert.equal(nextVideo([a, b, c], [], [a.id])!.id, b.id);
  assert.equal(nextVideo([a], [], [a.id]), undefined);
});

test('the train video is about as long as the chosen time, with several to take turns', () => {
  for (const minutes of [15, 25, 45, 60, 90]) {
    const list = videosAbout('train', minutes);
    assert.ok(list.length >= 5, `${minutes}: ${list.length}`);
    assert.ok(list.every((v) => v.minutes >= minutes && v.minutes <= minutes * 1.2 + 5), `${minutes}`);
  }
});

test('a length nothing comes close to takes the shortest of the longer videos', () => {
  assert.ok(videosAbout('train', 3).every((v) => v.minutes <= 20));
  assert.ok(videosAbout('train', 3).length > 0 && videosAbout('train', 170).length > 0);
});

test('the draw picks among the videos not watched yet', () => {
  const [a, b, c] = SCENE_VIDEOS.library;
  assert.equal(nextVideo([a, b, c], [a.id], [], 0)!.id, b.id);
  assert.equal(nextVideo([a, b, c], [a.id], [], 1)!.id, c.id);
  assert.equal(nextVideo([a, b, c], [a.id, b.id, c.id], [], 7)!.id, a.id);
});

test('every place has several videos of exactly each length on offer', () => {
  for (const mode of ['flight', 'train', 'cafe', 'library'] as const) {
    for (const minutes of [15, 25, 45, 60, 90]) {
      const list = videosAbout(mode, minutes);
      assert.ok(list.length >= 3, `${mode} ${minutes}: ${list.length}`);
      assert.ok(list.every((v) => v.minutes === minutes || v.minutes === minutes + 1), `${mode} ${minutes}`);
    }
  }
});
