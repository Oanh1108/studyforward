import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eligible, shouldRecord, synonymPairs, toGameWords, unavailable, wordAndSynonyms } from './games.ts';

const own = (id: number, word: string, extra: Record<string, string> = {}) => ({ id, word, meaning: `nghĩa ${word}`, ...extra });
const now = new Date(2026, 11, 7, 10);

test('only words with a meaning are played', () => {
  assert.equal(toGameWords([own(1, 'a'), { id: 2, word: 'b', meaning: ' ' }]).length, 1);
});

test('synonyms come from the word and its field', () => {
  assert.deepEqual(wordAndSynonyms({ word: 'opening (n) = vacancy', synonyms: 'job opportunity, opening' }), { head: 'opening', synonyms: ['vacancy', 'job opportunity'] });
});

test('no word is used in two pairs, and pairs remember their word', () => {
  const pool = toGameWords([own(1, 'opening', { synonyms: 'vacancy' }), own(2, 'chance', { synonyms: 'opening, opportunity' }), own(3, 'lonely')]);
  assert.deepEqual(synonymPairs(pool).map((p) => [p.w1, p.w2, p.itemId]), [['opening', 'vacancy', 'custom-1'], ['chance', 'opportunity', 'custom-2']]);
});

test('says what is missing before a game can start', () => {
  const pool = toGameWords([own(1, 'cat'), own(2, 'dog', { synonyms: 'hound' })]);
  assert.equal(unavailable('match', pool), 'Cần thêm 2 từ khác nghĩa nhau');
  assert.equal(unavailable('blockblast', pool), 'Cần thêm 3 từ có từ đồng nghĩa');
  assert.equal(unavailable('listen', pool), null);
  assert.equal(unavailable('scramble', pool), null);
});

test('a right answer counts once a day, a mistake once per game', () => {
  const [fresh] = toGameWords([own(1, 'a')]);
  const [today] = toGameWords([own(2, 'b', { lastReviewedAt: new Date(2026, 11, 7, 8).toISOString() })]);
  const none = new Map<string, boolean>();
  assert.equal(shouldRecord(fresh, true, none, now), true);
  assert.equal(shouldRecord(today, true, none, now), false);
  assert.equal(shouldRecord(today, false, none, now), true);
  assert.equal(shouldRecord(fresh, false, new Map([[fresh.id, true]]), now), true);
  assert.equal(shouldRecord(fresh, true, new Map([[fresh.id, false]]), now), false);
  assert.equal(shouldRecord(fresh, false, new Map([[fresh.id, false]]), now), false);
});

test('answers about practice words never reach the account', () => {
  const sample = { id: 'preset-1', word: 'x', meaning: 'y', example: '' };
  assert.equal(shouldRecord(sample, false, new Map(), now), false);
});

test('a session is drawn only from words the game can use', () => {
  const pool = toGameWords([own(1, 'cat'), own(2, 'give up'), own(3, 'dog', { synonyms: 'hound' })]);
  assert.deepEqual(eligible('scramble', pool).map((w) => w.word), ['cat', 'dog']);
  assert.deepEqual(eligible('blockblast', pool).map((w) => w.word), ['dog']);
  assert.equal(eligible('match', pool).length, 3);
});
