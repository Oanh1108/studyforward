import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PASTED, pastedParagraphs, readMinutes, splitSentences } from './reading.ts';

test('a paragraph splits at sentence ends, keeping decimals and abbreviations inside one', () => {
  assert.deepEqual(splitSentences('Prices rose 3.5 percent. “Why?” she asked. It is e.g. seeds.'), ['Prices rose 3.5 percent.', '“Why?” she asked.', 'It is e.g. seeds.']);
});

test('a very long sentence is cut at spaces and nothing is lost', () => {
  const long = Array.from({ length: 200 }, (_, i) => `word${i}`).join(' ');
  const parts = splitSentences(long, 100);
  assert.ok(parts.every((p) => p.length <= 100));
  assert.equal(parts.join(' '), long);
});

test('pasted text becomes paragraphs, up to the limit', () => {
  assert.deepEqual(pastedParagraphs('  One   line \n\n\n Two\r\n'), ['One line', 'Two']);
  assert.equal(pastedParagraphs('a'.repeat(MAX_PASTED + 50))[0].length, MAX_PASTED);
});

test('reading time is at least a minute', () => {
  assert.equal(readMinutes(['Short.']), 1);
  assert.equal(readMinutes([Array(450).fill('word').join(' ')]), 3);
});
