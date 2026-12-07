import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opening, scoreReading, splitBold, summarize } from './practice.ts';

test('an exact reading scores 100, ignoring case and punctuation', () => {
  assert.equal(scoreReading('Could we have the bill, please?', 'could we have the bill please').score, 100);
});

test('missed and wrong words are named', () => {
  const r = scoreReading('Could we have the bill, please?', 'could we have bell');
  assert.ok(r.score < 100);
  assert.match(r.feedback, /bill/);
  assert.match(r.feedback, /please/);
});

test('the hint gives only the start of the sentence', () => {
  assert.equal(opening('Could you drop me off right outside that bank?'), 'Could you drop …');
  assert.equal(opening('Thank you.'), 'Thank …');
});

test('asterisks become bold parts', () => {
  assert.deepEqual(splitBold('Đổi **near** thành *nearest*.'), [
    { text: 'Đổi ', bold: false },
    { text: 'near', bold: true },
    { text: ' thành ', bold: false },
    { text: 'nearest', bold: true },
    { text: '.', bold: false },
  ]);
});

test('summary keeps the newest attempt of each sentence', () => {
  const s = summarize([
    { promptId: 'a', sentence: 'x', score: 90 },
    { promptId: 'b', sentence: 'y', score: 70 },
    { promptId: 'a', sentence: 'x', score: 10 },
  ]);
  assert.equal(s.items.length, 2);
  assert.equal(s.average, 80);
  assert.equal(summarize([]).average, null);
});
