import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDictation, levenshtein } from './dictationCheck.ts';

const S = 'Could you send me the invoice before Friday?';
const statuses = (r: ReturnType<typeof checkDictation>) => r.cells.map((c) => c.status);

test('an exact answer is all correct', () => {
  const r = checkDictation(S, 'Could you send me the invoice before Friday?');
  assert.equal(r.correct, 8);
  assert.deepEqual(r.extra, []);
  assert.ok(statuses(r).every((s) => s === 'ok'));
});

test('case, punctuation and extra spaces do not matter', () => {
  const r = checkDictation(S, '  could you SEND me the invoice before friday  ');
  assert.equal(r.correct, 8);
});

test("apostrophes are ignored: it's = its", () => {
  const r = checkDictation("It's on the third floor.", 'its on the third floor');
  assert.equal(r.correct, 5);
});

test('one typo is matched to its word, not reported as missing plus extra', () => {
  const r = checkDictation(S, 'Could you send me the invoise before Friday');
  assert.equal(r.correct, 7);
  assert.equal(r.cells[5].status, 'wrong');
  assert.equal(r.cells[5].typed, 'invoise');
  assert.deepEqual(r.extra, []);
});

test('a skipped word is reported as missing in the right place', () => {
  const r = checkDictation(S, 'Could you send me the invoice Friday');
  assert.equal(r.cells[6].word, 'before');
  assert.equal(r.cells[6].status, 'missing');
  assert.equal(r.correct, 7);
});

test('a typo and a skipped word together are told apart (the earlier bug)', () => {
  const r = checkDictation(S, 'Could you send me the invoise Friday');
  assert.equal(r.cells[5].status, 'wrong');
  assert.equal(r.cells[5].typed, 'invoise');
  assert.equal(r.cells[6].status, 'missing');
  assert.equal(r.correct, 6);
});

test('words that are not in the sentence are listed as extra', () => {
  const r = checkDictation('Where is the report?', 'Where is the big report');
  assert.equal(r.correct, 4);
  assert.deepEqual(r.extra, ['big']);
});

test('an empty answer marks every word missing', () => {
  const r = checkDictation('Hello there', '');
  assert.deepEqual(statuses(r), ['missing', 'missing']);
  assert.equal(r.correct, 0);
});

test('levenshtein basics', () => {
  assert.equal(levenshtein('invoice', 'invoise'), 1);
  assert.equal(levenshtein('', 'abc'), 3);
  assert.equal(levenshtein('same', 'same'), 0);
});
