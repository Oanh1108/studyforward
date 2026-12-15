import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clock, goalReached, hasWords, lineAt, makeGaps, makeQuiz, sameWord, diffAnswer, mergeWords, transcriptBlocks, songCasing } from './watch.ts';

const lines = [1, 4, 9].map((startTime, i) => ({ id: String(i), startTime, endTime: startTime + 2, text: 'x' }));

test('the current line is the last one that has started', () => {
  assert.equal(lineAt(lines, 0), -1);
  assert.equal(lineAt(lines, 1), 0);
  assert.equal(lineAt(lines, 8.9), 1);
  assert.equal(lineAt(lines, 100), 2);
  assert.equal(lineAt([], 3), -1);
});

test('gaps hide the longest words and keep their punctuation', () => {
  const parts = makeGaps('I love my beautiful, quiet garden.');
  const gaps = parts.filter((p) => p.answer);
  assert.deepEqual(gaps.map((p) => p.answer), ['beautiful']);
  assert.equal(gaps[0].after, ',');
  assert.equal(makeGaps('we should really try to wake up earlier every single morning').filter((p) => p.answer).length, 2);
});

test('a line of small words only has no gap', () => {
  assert.equal(makeGaps('oh it is so').filter((p) => p.answer).length, 0);
});

test('typed words are compared without capitals or apostrophe style', () => {
  assert.ok(sameWord('  Don’t ', "don't"));
  assert.ok(!sameWord('dont', "don't"));
});

test('each question has its own definition among four different options', () => {
  const words = ['a', 'b', 'c', 'd', 'e'].map((w) => ({ word: w, definition: `def ${w}` }));
  const quiz = makeQuiz(words);
  assert.equal(quiz.length, 5);
  for (const q of quiz) {
    assert.equal(new Set(q.options).size, 4);
    assert.equal(q.options[q.correct], `def ${q.word}`);
  }
  assert.deepEqual(makeQuiz(words.slice(0, 3)), []);
});

test('wrong answers come from words of the same kind first', () => {
  const verbs = ['meet', 'go', 'find', 'run'].map((word) => ({ word, pos: 'verb', definition: `to ${word}` }));
  const others = ['nice', 'lovely', 'big', 'small'].map((word) => ({ word, pos: 'adjective', definition: `very ${word}` }));
  for (const q of makeQuiz([...verbs, ...others])) {
    const kind = q.options[q.correct].split(' ')[0];
    assert.ok(q.options.every((option) => option.startsWith(`${kind} `)), q.options.join(' | '));
  }
});

test('a word is found in a line only as a whole word', () => {
  assert.ok(hasWords("How's it going?", 'going'));
  assert.ok(!hasWords("How's it going?", 'go'));
  assert.ok(hasWords('Let’s find out, shall we?', 'find out'));
  assert.ok(!hasWords('Anything', ''));
});

test('the corner opens at the daily goal', () => {
  assert.ok(!goalReached(24, 25));
  assert.ok(goalReached(25, 25));
  assert.ok(goalReached(0, 0));
  assert.equal(clock(93.7), '1:33');
});

test('the part of the answer that was missed is picked out', () => {
  assert.deepEqual(diffAnswer('What', "What's"), ['What', "'s", '']);
  assert.deepEqual(diffAnswer('wether', 'weather'), ['we', 'a', 'ther']);
  assert.deepEqual(diffAnswer('dog', 'Name'), ['', 'Name', '']);
  assert.deepEqual(diffAnswer('', 'name'), ['', 'name', '']);
});

test('a long script is cut between lines into about equal pieces', () => {
  const lines = Array.from({ length: 100 }, (_, i) => `line number ${i} of the video.`);
  const blocks = transcriptBlocks(lines, 1000);
  assert.equal(blocks.join(' '), lines.join(' '));
  assert.ok(blocks.every((b) => b.length <= 1000 && b.length > 500), blocks.map((b) => b.length).join());
  assert.equal(transcriptBlocks(lines, 1000, 2).length, 2);
  assert.deepEqual(transcriptBlocks(['a', 'b']), ['a b']);
  assert.deepEqual(transcriptBlocks([]), []);
});

test('word lists are joined by turns, each word once', () => {
  const list = (...words: string[]) => words.map((word) => ({ word }));
  assert.deepEqual(mergeWords([list('a', 'b', 'c'), list('A', 'd')], 3), list('a', 'b', 'd'));
  assert.deepEqual(mergeWords([]), []);
});

test('two joined lyric lines read as one, keeping I and the start of a sentence', () => {
  assert.equal(songCasing('I found a love For me'), 'I found a love for me');
  assert.equal(songCasing('Darling, just dive right in And follow my lead'), 'Darling, just dive right in and follow my lead');
  assert.equal(songCasing('Well, I found a girl Beautiful and sweet'), 'Well, I found a girl beautiful and sweet');
  assert.equal(songCasing("Oh, I never knew. You were the one I'm waiting for, God"), "Oh, I never knew. You were the one I'm waiting for, God");
});
