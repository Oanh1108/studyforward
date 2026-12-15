import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromStored, joinStored, quizDone, toStored, withChanges, type Marks } from './practice.ts';

const lines = (...texts: string[]) => texts.map((text) => ({ text }));
const marksOf = (some: Partial<Marks>): Marks => ({ reads: {}, hard: {}, fill: {}, quiz: null, ...some });

test('brings marks back, also onto a line that is said twice', () => {
  const song = lines('La la.', 'Go now.', 'La la.');
  const marks = marksOf({ reads: { 1: 80, 2: null }, hard: { 0: false, 2: true } });
  const back = fromStored(song, JSON.parse(JSON.stringify(toStored(song, marks))));
  assert.deepEqual(back, marksOf({ reads: { 1: 80, 2: null }, hard: { 2: true } }));
});

test('follows the words when the captions are cut differently, and keeps what is not shown', () => {
  const first = toStored(lines('One.', 'Two.'), marksOf({ reads: { 0: 90, 1: 50 }, hard: { 1: true } }));
  const cut = lines('New.', 'Two.');
  assert.deepEqual(fromStored(cut, first), marksOf({ reads: { 1: 50 }, hard: { 1: true } }));
  const saved = toStored(cut, marksOf({ reads: { 1: 50 } }), first);
  assert.deepEqual(fromStored(lines('One.', 'Two.'), saved), marksOf({ reads: { 0: 90, 1: 50 } }));
});

test('takes nothing from a damaged record', () => {
  const none = marksOf({});
  for (const raw of [null, 'x', { reads: { '1:One.': 'bad' }, hard: 5, fill: { '1:One.': 'yes' }, quiz: { right: '1' } }]) assert.deepEqual(fromStored(lines('One.'), raw), none);
});

test('joins marks made while offline with the server ones', () => {
  const joined = joinStored({ reads: { '1:A': 40, '1:B': 70 }, hard: ['1:A'] }, { reads: { '1:A': 90 }, hard: ['1:B'] });
  assert.deepEqual(joined, { reads: { '1:A': 90, '1:B': 70 }, hard: ['1:A', '1:B'], fill: {}, quiz: null });
});

test('keeps what was done on screen while the server was still answering', () => {
  const opened = marksOf({ reads: { 0: 50 }, hard: { 1: true } });
  const now = marksOf({ reads: { 0: 50, 2: 80 }, hard: { 1: false } });
  const server = marksOf({ reads: { 0: 95 }, hard: { 1: true, 3: true } });
  assert.deepEqual(withChanges(server, opened, now), marksOf({ reads: { 0: 95, 2: 80 }, hard: { 1: false, 3: true } }));
});

test('keeps the first try on a gap and the best of the quiz', () => {
  const song = lines('One.', 'Two.');
  const kept = toStored(song, marksOf({ fill: { 1: false }, quiz: quizDone(null, 5, 6) }));
  assert.deepEqual(fromStored(song, kept), marksOf({ fill: { 1: false }, quiz: { right: 5, total: 6, best: 83 } }));
  assert.deepEqual(quizDone(kept.quiz, 2, 6), { right: 2, total: 6, best: 83 });
  const joined = joinStored(kept, { fill: { '1:Two.': true, '1:One.': true }, quiz: { right: 1, total: 6, best: 17 } });
  assert.deepEqual(joined.fill, { '1:Two.': false, '1:One.': true });
  assert.deepEqual(joined.quiz, { right: 1, total: 6, best: 83 });
});
