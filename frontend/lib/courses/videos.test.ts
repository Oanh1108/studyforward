import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byTest, emptyForm, formProblem, isOwnUpload, toPayload } from './videos.ts';

test('says what is still missing', () => {
  const f = emptyForm('ETS 2024 Test 1');
  assert.equal(formProblem(f), 'Chưa đặt tên video.');
  assert.equal(formProblem({ ...f, title: 'x' }), 'Chưa dán link YouTube.');
  assert.equal(formProblem({ ...f, title: 'x', source: 'upload' }), 'Chưa chọn file video.');
  assert.equal(formProblem({ ...f, title: 'x', source: 'link', fileUrl: 'http://a' }), 'Link file video phải bắt đầu bằng https://');
  assert.equal(formProblem({ ...f, title: 'x', youtube: 'https://youtu.be/dQw4w9WgXcQ' }), null);
});

test('only the chosen source is sent', () => {
  const f = { ...emptyForm('t'), title: 'x', youtube: 'abc', fileUrl: 'https://a/b.mp4' };
  assert.equal('fileUrl' in toPayload(f), false);
  assert.equal('youtube' in toPayload({ ...f, source: 'upload' }), false);
});

test('videos are grouped under their test in the given order', () => {
  const groups = byTest([{ testName: 'A', n: 1 }, { testName: 'B', n: 2 }, { testName: 'A', n: 3 }]);
  assert.deepEqual(groups.map((g) => [g.testName, g.videos.length]), [['A', 2], ['B', 1]]);
});

test('only files in our own video folder are ours to delete', () => {
  assert.equal(isOwnUpload('https://abc123.public.blob.vercel-storage.com/course-videos/x.mp4'), true);
  assert.equal(isOwnUpload('https://abc123.public.blob.vercel-storage.com/audio/toeic/a.mp3'), false);
  assert.equal(isOwnUpload('https://example.com/course-videos/x.mp4'), false);
  assert.equal(isOwnUpload(null), false);
});
