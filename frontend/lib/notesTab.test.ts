import test from 'node:test';
import assert from 'node:assert/strict';
import { NOTES_TAB_KEY, takeNotesTab } from './notesTab.ts';

const store = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return { getItem: (k: string) => data[k] ?? null, removeItem: (k: string) => void delete data[k], data };
};

test('the tab a link asked for is read once, then forgotten', () => {
  const s = store({ [NOTES_TAB_KEY]: 'audio' });
  assert.equal(takeNotesTab(s), 'audio');
  assert.equal(takeNotesTab(s), null);
});

test('anything else is ignored', () => {
  assert.equal(takeNotesTab(store({ [NOTES_TAB_KEY]: 'admin' })), null);
  assert.equal(takeNotesTab(store()), null);
  assert.equal(takeNotesTab({ getItem: () => { throw new Error('no storage'); }, removeItem: () => {} }), null);
});
