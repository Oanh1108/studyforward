import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadAnswers, loadRun, resumePosition, sanitizeYouTubeLesson, saveRun, tally, toLessonSegments } from './youtubeLessonState.ts';

const seg = (n: number) => ({ id: `s${n}`, startTime: n * 5, endTime: n * 5 + 5, text: `Line ${n}` });

test('a running lesson is restored with its position and results', () => {
  const saved = sanitizeYouTubeLesson(
    { practiceType: 'shadowing', videoUrl: 'https://youtu.be/x', videoId: 'LGqxqxDysO4', segments: [seg(0), seg(1), seg(2)], lessonTitle: 'Cruise', mode: 'practice', queue: [0, 1, 2], position: 2, results: { 0: 100, 1: 0 } },
    'dictation',
  );
  assert.equal(saved?.mode, 'practice');
  assert.equal(saved?.position, 2);
  assert.deepEqual(saved?.results, { 0: 100, 1: 0 });
  assert.equal(saved?.practiceType, 'shadowing');
});

test('sentences from the server, which have no id, survive a reload', () => {
  const fromServer = [{ startTime: 1, endTime: 3, text: 'Hello there.' }];
  const saved = sanitizeYouTubeLesson({ mode: 'practice', videoId: 'abc', segments: fromServer }, 'dictation');
  assert.equal(saved?.mode, 'practice');
  assert.equal(saved?.segments[0].id, 'seg-0');
});

test('saved subtitles that are not readable give no sentences instead of an error', () => {
  assert.deepEqual(toLessonSegments('not json'), []);
  assert.deepEqual(toLessonSegments('{"a":1}'), []);
  assert.equal(toLessonSegments(JSON.stringify([seg(0), { text: 'no times' }])).length, 1);
});

test('a running lesson that lost its video or sentences goes back to setup', () => {
  assert.equal(sanitizeYouTubeLesson({ mode: 'practice', videoId: null, segments: [seg(0)] }, 'dictation')?.mode, 'setup');
  assert.equal(sanitizeYouTubeLesson({ mode: 'practice', videoId: 'abc', segments: [] }, 'dictation')?.mode, 'setup');
});

test('an out-of-range position and queue entries are put right', () => {
  const saved = sanitizeYouTubeLesson({ mode: 'practice', videoId: 'abc', segments: [seg(0), seg(1)], queue: [1, 9], position: 50 }, 'dictation');
  assert.deepEqual(saved?.queue, [1]);
  assert.equal(saved?.position, 0);
});

test('the score counts every answered sentence, including the last one', () => {
  assert.deepEqual(tally({ 0: 100, 1: 80, 2: 100 }), { correct: 2, total: 3 });
});

test('an unfinished run is picked up at the first unanswered sentence, per account', () => {
  const m = new Map<string, string>();
  const storage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  saveRun(storage, '1', 'vid', { 0: 100, 1: 50 });
  assert.equal(resumePosition(loadRun(storage, '1', 'vid', 4), 4), 2);
  assert.deepEqual(loadRun(storage, '2', 'vid', 4), {});
  saveRun(storage, '1', 'vid', {});
  assert.deepEqual(loadRun(storage, '1', 'vid', 4), {});
});

test('nothing usable saved gives undefined; missing fields get defaults', () => {
  assert.equal(sanitizeYouTubeLesson(undefined, 'dictation'), undefined);
  assert.equal(sanitizeYouTubeLesson('x', 'dictation'), undefined);
  const saved = sanitizeYouTubeLesson({}, 'shadowing');
  assert.equal(saved?.practiceType, 'shadowing');
  assert.equal(saved?.lessonTitle, '');
  assert.equal(saved?.mode, 'setup');
});

test('what was typed is kept with the scores of an unfinished run, and goes with them', () => {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  saveRun(storage, '1', 'vid', { 0: 50 }, { 0: 'the woman', 3: 'no score yet' });
  assert.deepEqual(loadAnswers(storage, '1', 'vid', { 0: 50 }), { 0: 'the woman' });
  assert.deepEqual(loadAnswers(storage, '2', 'vid', { 0: 50 }), {});
  // a sentence about to be typed again does not get its old text back
  assert.deepEqual(loadAnswers(storage, '1', 'vid', {}), {});
  saveRun(storage, '1', 'vid', {});
  assert.equal(data.size, 0);
});
