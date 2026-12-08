import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jumpFor, lessonSentence, noteSeconds, sentenceForNote } from './noteJump.ts';
import { splitSegments } from '../listening/split.ts';
import { TOEIC_TESTS } from './toeic/index.ts';
import { progressKey } from './toeic/practice.ts';

const source = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `seg-${n}`, startTime: n * 4, endTime: n * 4 + 3, text: `This is sentence number ${n}.` }));

test('only notes tied to a sentence can be jumped to', () => {
  assert.deepEqual(jumpFor({ targetType: 'video', targetId: 'abcdefghijk', timestamp: 19 }), { type: 'video', videoId: 'abcdefghijk', at: 19 });
  assert.equal(jumpFor({ targetType: 'video' }), null);
  assert.equal(jumpFor({ targetType: 'general', targetId: 'abcdefghijk' }), null);
  assert.equal(jumpFor({ targetType: 'lesson', targetId: 'no/such/sentence' }), null);
});

test('a TOEIC note leads to its own test and sentence', () => {
  for (const t of TOEIC_TESTS.slice(0, 2)) {
    const item = t.items[0];
    const found = lessonSentence(`${progressKey(t, item)}/${item.segments[1].id}`);
    assert.equal(found?.spec.title, t.title);
    assert.equal(found?.spec.segments[found.index].id, item.segments[1].id);
  }
});

test('sentences starting in the same second still get their own', () => {
  assert.deepEqual(noteSeconds([{ startTime: 1.1 }, { startTime: 1.8 }, { startTime: 2.5 }]), [1, 2, 3]);
});

test('finds the sentence a video note was written on', () => {
  const segments = splitSegments(source, 'short');
  const at = noteSeconds(segments)[3];
  const found = sentenceForNote(source, 'short', at);
  assert.equal(found.split, 'short');
  assert.equal(found.index, 3);
});

test('finds it again after the video is cut differently', () => {
  const at = noteSeconds(splitSegments(source, 'short'))[3];
  const found = sentenceForNote(source, '20s', at);
  assert.equal(noteSeconds(found.segments)[found.index], at);
});

test('a second no sentence starts at gives the one playing then', () => {
  const found = sentenceForNote(source, 'short', 10);
  assert.ok(noteSeconds(found.segments)[found.index] <= 10);
  assert.equal(sentenceForNote(source, 'short', 0).index, 0);
});
