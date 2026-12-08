import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathItemLabel, pathItemTarget } from './learningPathItem.ts';

test('each kind of step opens its own part of the site', () => {
  assert.deepEqual(pathItemTarget({ type: 'vocab' }), { tab: 'vocabulary' });
  assert.deepEqual(pathItemTarget({ type: 'dictation' }), { tab: 'dictation' });
  assert.deepEqual(pathItemTarget({ type: 'shadowing' }), { tab: 'dictation' });
  assert.deepEqual(pathItemTarget({ type: 'youtube' }), { tab: 'courses' });
  assert.equal(pathItemLabel({ type: 'vocab' }), 'Mở kho từ vựng');
});

test('a step with a web link opens the link, and nothing else counts as one', () => {
  assert.deepEqual(pathItemTarget({ type: 'youtube', referenceId: 'https://example.com/a' }), { url: 'https://example.com/a' });
  assert.deepEqual(pathItemTarget({ type: 'youtube', referenceId: 'javascript:alert(1)' }), { tab: 'courses' });
});
