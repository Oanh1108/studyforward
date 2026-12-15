import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categoryOf, searchNotes } from './notesFilter.ts';

test('sentence notes go to the listening drawer, unknown types to the general one', () => {
  assert.deepEqual(['vocab', 'lesson', 'video', 'dictation', 'shadowing', 'other', null].map(categoryOf), ['vocab', 'lesson', 'video', 'video', 'video', 'general', 'general']);
});

test('search looks at title and text, without capitals or Vietnamese marks', () => {
  const notes = [
    { content: 'Phân biệt Since và For', targetName: 'Ngữ pháp' },
    { content: 'Đường đi: go along the road', targetName: null },
  ];
  assert.deepEqual(searchNotes(notes, 'ngu PHAP'), [notes[0]]);
  assert.deepEqual(searchNotes(notes, 'since'), [notes[0]]);
  assert.deepEqual(searchNotes(notes, 'duong'), [notes[1]]);
  assert.deepEqual(searchNotes(notes, '  '), notes);
  assert.deepEqual(searchNotes(notes, 'xyz'), []);
});
