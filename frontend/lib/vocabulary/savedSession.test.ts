import { test } from 'node:test';
import assert from 'node:assert/strict';
import { savedProgress, vocabSessionKey } from './savedSession.ts';

const saved = (over: object = {}) => JSON.stringify({ language: 'en', deck: [1, 2, 3], currentIndex: 1, timestamp: 5, ...over });

test('a session left half way tells how far it got', () => {
  assert.deepEqual(savedProgress(saved(), 'en'), { done: 1, total: 3, savedAt: 5 });
});

test('nothing to carry on: none saved, broken, another language, finished or without cards', () => {
  for (const raw of [null, '{', saved({ language: 'zh' }), saved({ currentIndex: 3 }), saved({ deck: [] }), saved({ currentIndex: undefined })]) {
    assert.equal(savedProgress(raw, 'en'), null, String(raw));
  }
});

test('each account and language has its own place', () => {
  assert.equal(vocabSessionKey({ id: 7 }, 'en'), 'sf_active_vocab_session_7_en');
  assert.equal(vocabSessionKey(null, 'zh'), 'sf_active_vocab_session_guest_zh');
});
