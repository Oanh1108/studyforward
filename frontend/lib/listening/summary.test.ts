import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkLines, clipText, clock, countWords, itemClip, keepBest, loadScores } from './summary.ts';

const line = (start: number, text = 'And then.') => ({ start, end: start + 10, text });

test('captions are cut into stretches of about the given length, at the end of a sentence', () => {
  const lines = Array.from({ length: 30 }, (_, i) => line(i * 10, i === 23 ? 'we go on' : 'Done.'));
  const clips = chunkLines(lines, 120);
  assert.deepEqual(clips.map((c) => [c.start, c.end]), [[0, 120], [120, 250], [250, 300]]);
  assert.equal(clips.flatMap((c) => c.lines).length, 30);
});

test('captions with no punctuation are still cut, and a tiny tail is not left alone', () => {
  const endless = Array.from({ length: 38 }, (_, i) => line(i * 10, 'and then'));
  const clips = chunkLines(endless, 120);
  assert.ok(clips.every((c) => c.end - c.start <= 200));
  assert.equal(clips[clips.length - 1].end, 380);
  assert.deepEqual(chunkLines([], 120), []);
});

test('a conversation becomes one clip with its speakers', () => {
  const clip = itemClip([
    { text: 'Hello.', speaker: 'M', clip: { start: 5, end: 7 } },
    { text: 'Hi.', speaker: 'W', clip: { start: 7, end: 9 } },
  ]);
  assert.deepEqual([clip?.start, clip?.end], [5, 9]);
  assert.equal(clipText(clip!), 'M: Hello.\nW: Hi.');
  assert.equal(itemClip([{ text: 'No place.' }]), null);
});

test('only the best score is kept, per account', () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
  keepBest(storage, 'a', 'x', 70);
  keepBest(storage, 'a', 'x', 40);
  assert.deepEqual(loadScores(storage, 'a'), { x: 70 });
  assert.deepEqual(loadScores(storage, 'b'), {});
});

test('times and words are counted', () => {
  assert.equal(clock(125.9), '2:05');
  assert.equal(countWords('  một hai   ba '), 3);
});
