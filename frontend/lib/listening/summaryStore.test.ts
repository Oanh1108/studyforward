import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_SUMMARY, SUMMARY_KEY, memoryStore, sanitizeSummary, summaryStore } from './summaryStore.ts';

const tab = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};
const result = { score: 70, verdict: 'Khá', coveredPoints: [], missedPoints: [], idealSummary: '' };

test('a draft and a mark are still there for the next screen, and after a reload', () => {
  const storage = tab();
  const store = summaryStore(() => storage);
  store.set((s) => ({ part: 4, drafts: { ...s.drafts, a: 'đang viết dở' } }));
  store.set((s) => ({ results: { ...s.results, a: result } }));
  const reloaded = summaryStore(() => storage).get();
  assert.equal(reloaded.part, 4);
  assert.equal(reloaded.drafts.a, 'đang viết dở');
  assert.deepEqual(reloaded.results.a, result);
});

test('tells the screen, and keeps the same object until something changes', () => {
  const storage = tab();
  const store = summaryStore(() => storage);
  let told = 0;
  const stop = store.subscribe(() => told++);
  assert.equal(store.get(), store.get());
  store.set(() => ({ pasted: 'x' }));
  stop();
  store.set(() => ({ pasted: 'y' }));
  assert.equal(told, 1);
});

test('forgets everything once the tab storage is cleared for another account', () => {
  const storage = tab();
  const store = summaryStore(() => storage);
  store.set(() => ({ drafts: { a: 'của người trước' } }));
  storage.data.delete(SUMMARY_KEY);
  assert.deepEqual(store.get(), EMPTY_SUMMARY);
});

test('damaged data is repaired instead of breaking the screen', () => {
  assert.deepEqual(sanitizeSummary('nonsense'), EMPTY_SUMMARY);
  const repaired = sanitizeSummary({ part: 9, itemIndex: -2, clips: [{ start: 'x' }], drafts: { a: 5, b: 'ok' }, results: { a: { score: 'high' }, b: result } });
  assert.deepEqual([repaired.part, repaired.itemIndex, repaired.clips], [3, 0, []]);
  assert.deepEqual(repaired.drafts, { b: 'ok' });
  assert.deepEqual(Object.keys(repaired.results), ['b']);
  const storage = tab();
  storage.setItem(SUMMARY_KEY, '{broken');
  assert.deepEqual(summaryStore(() => storage).get(), EMPTY_SUMMARY);
});

test('still works when storage refuses to write', () => {
  const store = summaryStore(() => ({ getItem: () => null, setItem: () => { throw new Error('full'); } }));
  store.set(() => ({ pasted: 'giữ trong bộ nhớ' }));
  assert.equal(store.get().pasted, 'giữ trong bộ nhớ');
});

test('memory is emptied when the account changes', () => {
  let who = 'an';
  const store = memoryStore({ file: '' }, () => who);
  store.set(() => ({ file: 'bai.mp3' }));
  assert.equal(store.get().file, 'bai.mp3');
  who = 'binh';
  assert.equal(store.get().file, '');
});
