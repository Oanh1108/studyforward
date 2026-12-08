import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessonProgress, toContinue } from './progress.ts';

test('tells a new, a half done and a finished lesson apart', () => {
  assert.equal(lessonProgress(0, 20).state, 'new');
  assert.deepEqual(lessonProgress(5, 20, 20), { state: 'running', done: 5, total: 20, percent: 25 });
  assert.equal(lessonProgress(0, 20, 20).state, 'done');
  // a run ended early is not finished
  assert.equal(lessonProgress(0, 20, 8).state, 'running');
  // more answers recorded than there are sentences now (split differently since)
  assert.equal(lessonProgress(0, 10, 30).percent, 100);
});

test('carries on with the lesson opened last, else the first unfinished one', () => {
  const lessons = [{ youtubeVideoId: 'done', n: 0 }, { youtubeVideoId: 'a', n: 1 }, { youtubeVideoId: 'b', n: 2 }];
  const of = (l: { n: number }) => (l.n === 0 ? lessonProgress(0, 5, 5) : lessonProgress(l.n, 5));
  assert.equal(toContinue(lessons, of, 'b')?.youtubeVideoId, 'b');
  assert.equal(toContinue(lessons, of, 'done')?.youtubeVideoId, 'a');
  assert.equal(toContinue([lessons[0]], of, null), null);
});
