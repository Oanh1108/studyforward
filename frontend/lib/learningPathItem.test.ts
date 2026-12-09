import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookLessonLevel, pathItemLabel, pathItemTarget } from './learningPathItem.ts';

test('each kind of step opens its own part of the site', () => {
  assert.deepEqual(pathItemTarget({ type: 'vocab' }), { tab: 'vocabulary' });
  assert.deepEqual(pathItemTarget({ type: 'dictation' }), { tab: 'dictation' });
  assert.deepEqual(pathItemTarget({ type: 'shadowing' }), { tab: 'dictation' });
  assert.deepEqual(pathItemTarget({ type: 'youtube' }), { tab: 'courses' });
  assert.deepEqual(pathItemTarget({ type: 'communication' }), { tab: 'communication' });
  assert.equal(pathItemLabel({ type: 'communication' }), 'Luyện hội thoại AI');
  assert.equal(pathItemLabel({ type: 'vocab' }), 'Mở kho từ vựng');
});

test('a step with a web link opens the link, and nothing else counts as one', () => {
  assert.deepEqual(pathItemTarget({ type: 'youtube', referenceId: 'https://example.com/a' }), { url: 'https://example.com/a' });
  assert.deepEqual(pathItemTarget({ type: 'youtube', referenceId: 'javascript:alert(1)' }), { tab: 'courses' });
});

test('a lesson step opens that lesson of the course, and only a plain lesson id counts', () => {
  assert.deepEqual(pathItemTarget({ type: 'lesson', referenceId: 'gt-a2-03' }), { tab: 'courses', lessonId: 'gt-a2-03' });
  assert.equal(pathItemLabel({ type: 'lesson', referenceId: 'gt-a2-03' }), 'Học bài này');
  assert.deepEqual(pathItemTarget({ type: 'lesson', referenceId: 'a b/../c' }), { tab: 'courses' });
  assert.deepEqual(pathItemTarget({ type: 'lesson' }), { tab: 'courses' });
  assert.equal(bookLessonLevel('gt-a2-03'), 'A2');
  assert.equal(bookLessonLevel('gt-b2-28'), 'B2');
  assert.equal(bookLessonLevel('les-1'), null);
});
