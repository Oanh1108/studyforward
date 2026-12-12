import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupsCompletedBy, loadResume, saveResume, clearResume } from './session.ts';
import { claimProgress, saveProgress } from './progress.ts';

const spec = {
  title: 't',
  segments: [{ id: 'a', text: 'a' }, { id: 'b', text: 'b' }, { id: 'c', text: 'c' }],
  groups: [{ id: 'q1', segmentIds: ['a', 'b'] }, { id: 'q2', segmentIds: ['c'] }],
};
const o = (segmentId: string, score: number) => ({ segmentId, score });

test('an item is reported once, when its last sentence is answered', () => {
  assert.deepEqual(groupsCompletedBy(spec, [], [o('a', 100)]), []);
  assert.deepEqual(groupsCompletedBy(spec, [o('a', 100)], [o('a', 100), o('b', 50)]), [{ id: 'q1', score: 75 }]);
  // checking the same sentence again (after a reload) does not count a second attempt
  assert.deepEqual(groupsCompletedBy(spec, [o('a', 100), o('b', 50)], [o('a', 100), o('b', 60)]), []);
});

test('redoing only the weak sentence scores the item with the others kept', () => {
  assert.deepEqual(groupsCompletedBy(spec, [o('a', 100)], [o('a', 100), o('b', 100)]), [{ id: 'q1', score: 100 }]);
});

test('a sentence the learner marked themselves does not count towards an item', () => {
  const self = (segmentId: string, score: number) => ({ segmentId, score, selfRated: true });
  assert.deepEqual(groupsCompletedBy(spec, [], [self('c', 100)]), []);
  assert.deepEqual(groupsCompletedBy(spec, [o('a', 100)], [o('a', 100), self('b', 100)]), []);
  // scored for real afterwards, it completes the item
  assert.deepEqual(groupsCompletedBy(spec, [o('a', 100), self('b', 100)], [o('a', 100), o('b', 80)]), [{ id: 'q1', score: 90 }]);
});

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

test('an unfinished session is offered to the same account only', () => {
  const storage = memory();
  saveResume(storage, { owner: '1', spec, state: { queueIds: ['a'], index: 0, input: '', outcomes: [], finished: false } });
  assert.equal(loadResume(storage, '1')?.spec.title, 't');
  assert.equal(loadResume(storage, '2'), null);
  clearResume(storage);
  assert.equal(loadResume(storage, '1'), null);
});

test('results of one account are not handed to the next one', () => {
  const storage = memory();
  saveProgress(storage, { x: { best: 97, last: 97, attempts: 1, updatedAt: 1 } });
  assert.equal(claimProgress(storage, '1').x.best, 97); // made before sign-in: goes to the first account
  assert.equal(claimProgress(storage, '1').x.best, 97);
  assert.deepEqual(claimProgress(storage, '2'), {});
});
