import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runId, splitSegments, withoutOverlap } from './split.ts';

const piece = (startTime: number, endTime: number, text: string) => ({ id: `x${startTime}`, startTime, endTime, text });
const source = [piece(0, 6, 'In this video we are going'), piece(6, 9, 'to listen.'), piece(9, 15, 'Ready?'), piece(15, 22, 'Let us start')];

test('whole sentences are joined from their pieces', () => {
  const out = splitSegments(source, 'sentence');
  assert.deepEqual(out.map((s) => s.text), ['In this video we are going to listen.', 'Ready?', 'Let us start']);
  assert.deepEqual([out[0].startTime, out[0].endTime, out[0].id], [0, 10, 'seg-0']);
});

test('a line ends when the next one starts, not when it leaves the screen', () => {
  const rolling = [piece(0, 6.96, 'where you learn'), piece(4, 8.68, 'naturally.'), piece(6.96, 14, 'In this video.')];
  assert.deepEqual(withoutOverlap(rolling).map((s) => s.endTime), [4, 6.96, 14]);
  assert.equal(splitSegments(rolling, 'sentence')[0].endTime, 7.96);
});

test('a full stop in the middle of a line ends the sentence there', () => {
  // as YouTube really cuts "Ordering fast food"
  const lines = [
    piece(19.12, 24.2, 'So, listen carefully and see if you get'),
    piece(21.04, 28.04, 'all of the questions correctly. Also, be sure to stay with us until the end of'),
    piece(25.76, 32.52, 'the video.'),
  ];
  const out = splitSegments(lines, 'sentence');
  assert.deepEqual(out.map((s) => s.text), ['So, listen carefully and see if you get all of the questions correctly.', 'Also, be sure to stay with us until the end of the video.']);
  // the first stop falls inside the second line, a little over a third of the way
  assert.ok(out[0].endTime > 22.5 && out[0].endTime < 25, String(out[0].endTime));
  assert.ok(out[1].startTime > 22.5 && out[1].startTime <= out[0].endTime);
});

test('titles and prices do not end a sentence', () => {
  const out = splitSegments([piece(0, 5, 'Mr. Smith paid 3.50 dollars to Dr. Lee.')], 'sentence');
  assert.equal(out.length, 1);
});

test('by time, pieces are gathered up to the length and never cut', () => {
  const out = splitSegments(source, '10s');
  assert.deepEqual(out.map((s) => [s.startTime, s.endTime]), [[0, 9], [9, 15], [15, 22]]);
  assert.equal(splitSegments(source, '20s')[0].endTime, 15);
});

test('captions without punctuation still stop', () => {
  const endless = Array.from({ length: 20 }, (_, i) => piece(i * 5, i * 5 + 5, 'and then'));
  assert.ok(splitSegments(endless, 'sentence').every((s) => s.endTime - s.startTime <= 31 + 1e-9));
});

test('a sentence plays a little past its caption, and speaker marks take no time', () => {
  const out = splitSegments([piece(0, 10, '>> Hi. I am Mike.')], 'sentence');
  assert.equal(out.length, 2);
  assert.ok(out[0].endTime > 0.25 + 1 - 1e-9 && out[0].endTime < 5, String(out[0].endTime));
  assert.ok(Math.abs(out[1].endTime - 11) < 1e-9);
});

test('short keeps the pieces and the old saved runs', () => {
  assert.deepEqual(splitSegments(source, 'short'), source);
  assert.equal(runId('abc', 'short'), 'abc');
  assert.equal(runId('abc', 'sentence'), 'abc@v2-sentence');
});

test('with the time of every word a sentence stops where its last word ends, before the next one starts', () => {
  const lines = [
    { ...piece(4.08, 7.52, '>> Quick question. Do you make mistakes in English?'), words: [[4.08, '>> Quick'], [4.36, 'question.'], [5.2, 'Do'], [5.36, 'you'], [5.64, 'make'], [5.92, 'mistakes'], [6.48, 'in'], [6.72, 'English?']] as [number, string][] },
    { ...piece(31.4, 34, 'I am Mike.'), words: [[31.64, 'I'], [31.8, 'am'], [32.0, 'Mike.'], [32.85, 'Dr.'], [33.1, 'Lee']] as [number, string][] },
  ];
  const out = splitSegments(lines, 'sentence');
  assert.deepEqual(out.map((s) => s.text), ['Quick question.', 'Do you make mistakes in English?', 'I am Mike.', 'Dr. Lee']);
  assert.ok(out[0].endTime > 4.36 && out[0].endTime <= 5.2, String(out[0].endTime));
  assert.ok(out[2].endTime > 32.0 && out[2].endTime <= 32.85, String(out[2].endTime));
  assert.ok(out.every((s) => s.words === undefined));
});

test('speaker marks are not shown, and a sentence that is only a mark keeps its place', () => {
  const lines = [
    { id: 'a', startTime: 0, endTime: 2, text: '>> Quick question.' },
    { id: 'b', startTime: 2, endTime: 4, text: '>>' },
    { id: 'c', startTime: 4, endTime: 6, text: 'Sure >> go on.' },
  ];
  assert.deepEqual(splitSegments(lines, 'short').map((s) => s.text), ['Quick question.', '>>', 'Sure go on.']);
});
