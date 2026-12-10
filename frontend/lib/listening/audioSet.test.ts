import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDIO_NOTE, saveAudioSet } from './audioSet.ts';
import type { StudyNote } from '../notesApi';

const store = (existing: Partial<StudyNote>[] = []) => {
  const created: Partial<StudyNote>[] = [];
  return {
    created,
    getMyNotes: async () => existing as StudyNote[],
    createNote: async (data: Partial<StudyNote>) => {
      created.push(data);
      return { id: 1, ...data } as StudyNote;
    },
  };
};

test('a new list is kept as an audio set', async () => {
  const s = store();
  assert.equal(await saveAudioSet(s, 'Bài 1', ['apple', 'banana']), true);
  assert.deepEqual(s.created, [{ content: 'apple\nbanana', targetType: AUDIO_NOTE, targetName: 'Bài 1' }]);
});

test('the same list under the same name is not kept twice', async () => {
  const s = store([{ targetType: AUDIO_NOTE as StudyNote['targetType'], targetName: 'Bài 1', content: 'apple\nbanana' }]);
  assert.equal(await saveAudioSet(s, 'Bài 1', ['apple', 'banana']), false);
  assert.equal(s.created.length, 0);
});

test('another list, another name, or a written note with the same words is a different set', async () => {
  const s = store([
    { targetType: AUDIO_NOTE as StudyNote['targetType'], targetName: 'Bài 1', content: 'apple' },
    { targetType: 'lesson', targetName: 'Bài 2', content: 'apple\nbanana' },
  ]);
  assert.equal(await saveAudioSet(s, 'Bài 1', ['apple', 'banana']), true);
  assert.equal(await saveAudioSet(s, 'Bài 2', ['apple', 'banana']), true);
});

test('a long name is compared the way the server keeps it', async () => {
  const long = 'x'.repeat(250);
  const s = store([{ targetType: AUDIO_NOTE as StudyNote['targetType'], targetName: long.slice(0, 200), content: 'apple' }]);
  assert.equal(await saveAudioSet(s, long, ['apple']), false);
});
