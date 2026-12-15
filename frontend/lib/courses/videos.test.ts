import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byTest, emptyForm, formProblem, isOwnUpload, toPayload, coverText, partLabel, inTestOrder, questionRange, skillLine, testHeading, lessonLabel } from './videos.ts';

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
  assert.equal(isOwnUpload('https://abc123.public.blob.vercel-storage.com/library-audio/a.mp3'), true);
  assert.equal(isOwnUpload('https://abc123.public.blob.vercel-storage.com/library-files/a.pdf'), true);
  assert.equal(isOwnUpload(null), false);
});

test('a theory video is grouped by topic and labelled its own way', () => {
  const form = { ...emptyForm('', 'theory'), title: 'Mệnh đề quan hệ', youtube: 'https://youtu.be/eJp_i0XxeB4' };
  assert.equal(formProblem(form), 'Chưa nhập chủ đề.');
  assert.equal(formProblem({ ...form, testName: 'Ngữ pháp' }), null);
  assert.equal(toPayload({ ...form, testName: 'Ngữ pháp' }).kind, 'theory');
  assert.equal(partLabel(0, 'theory'), 'Chung');
  assert.equal(coverText({ ...form, testName: 'Ngữ pháp' }).part, 'Lý thuyết');
  assert.equal(coverText({ ...form, part: 5 }).part, 'Part 5');
});

test('videos stand test by test, then by part, then by question number', () => {
  const v = (testName: string, part: number, title: string) => ({ testName, part, title });
  const out = inTestOrder([v('B', 7, 'Câu 176'), v('A', 2, 'Câu 7'), v('B', 7, 'Câu 2'), v('B', 1, 'Câu 1')]);
  assert.deepEqual(out.map((x) => [x.testName, x.title]), [['B', 'Câu 1'], ['B', 'Câu 2'], ['B', 'Câu 176'], ['A', 'Câu 7']]);
});

test('the cover shows the question range written in the title', () => {
  assert.equal(questionRange('Chữa câu 161 - 175'), '161–175');
  assert.equal(questionRange('Chữa câu 7'), '7');
  assert.equal(questionRange('Ngữ pháp 2024'), null);
});

test('a title that only repeats the cover gives way to the part and its skill', () => {
  assert.equal(skillLine({ title: 'Chữa câu 161 - 175', part: 7 }), 'Part 7');
  assert.equal(skillLine({ title: 'Mẹo làm câu 1 - 6', part: 1 }), null);
  assert.equal(skillLine({ title: 'Chữa câu 1 - 6', part: 0 }), null);
});

test('writes test headings one way and leaves other names alone', () => {
  assert.equal(testHeading('2023 - TEST 3'), '2023 · Test 3');
  assert.equal(testHeading('2023 - Test 6'), '2023 · Test 6');
  assert.equal(testHeading('Mệnh đề quan hệ'), 'Mệnh đề quan hệ');
  assert.equal(testHeading('ETS 2023 - Test 1'), 'ETS 2023 - Test 1');
});

test('a lesson does not repeat its topic under the topic heading', () => {
  assert.equal(lessonLabel('Mệnh đề quan hệ (Part 2)', 'Mệnh đề quan hệ'), 'Phần 2');
  assert.equal(lessonLabel('Mệnh đề quan hệ - rút gọn', 'Mệnh đề quan hệ'), 'rút gọn');
  assert.equal(lessonLabel('Mệnh đề quan hệ', 'Mệnh đề quan hệ'), 'Mệnh đề quan hệ');
  assert.equal(lessonLabel('Câu bị động', 'Thì'), 'Câu bị động');
});

test('driveFileId reads the file id from Google Drive share links only', async () => {
  const { driveFileId } = await import('./videos.ts');
  assert.equal(driveFileId('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing'), '1AbCdEfGhIjKlMnOp');
  assert.equal(driveFileId('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp'), '1AbCdEfGhIjKlMnOp');
  assert.equal(driveFileId('https://example.test/a.mp4'), null);
  assert.equal(driveFileId(null), null);
});

test('viewsLabel counts like YouTube', async () => {
  const { viewsLabel } = await import('./videos.ts');
  assert.equal(viewsLabel(undefined), '0 lượt xem');
  assert.equal(viewsLabel(982), '982 lượt xem');
  assert.equal(viewsLabel(1234), '1,2 N lượt xem');
  assert.equal(viewsLabel(3000), '3 N lượt xem');
});
