import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claimTabPractice, forgetTabPractice } from './tabOwner.ts';

function storage(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start));
  return {
    data,
    get length() { return data.size; },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}
const signedIn = (id: number) => storage({ user: JSON.stringify({ id }) });

test('a reload by the same account keeps the lesson', () => {
  const tab = storage();
  claimTabPractice(signedIn(1), tab);
  tab.setItem('dictation:youtube-lesson', '{}');
  claimTabPractice(signedIn(1), tab);
  assert.equal(tab.getItem('dictation:youtube-lesson'), '{}');
});

test('another account does not get it', () => {
  const tab = storage();
  claimTabPractice(signedIn(1), tab);
  tab.setItem('dictation:youtube-lesson', '{}');
  tab.setItem('dictation:practice:x', '{}');
  tab.setItem('other', 'kept');
  claimTabPractice(signedIn(2), tab);
  assert.deepEqual([...tab.data.keys()].sort(), ['dictation:owner', 'other']);
});

test('signing out forgets only the practice', () => {
  const tab = storage({ 'dictation:session': '{}', 'dictation:owner': '1', theme: 'dark' });
  forgetTabPractice(tab);
  assert.deepEqual([...tab.data.keys()], ['theme']);
});
