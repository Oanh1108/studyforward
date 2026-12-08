import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectWords, wordsInNote } from './noteWords.ts';

test('takes the English word at the start of each line', () => {
  const note = 'schedule: lịch trình\n- quarterly report = báo cáo quý\n2) vendor - nhà cung cấp\nrefund\nsupervisor /ˈsuːpərvaɪzər/';
  assert.deepEqual(wordsInNote(note), ['schedule', 'quarterly report', 'vendor', 'refund', 'supervisor']);
});

test('leaves out Vietnamese remarks and whole long sentences', () => {
  assert.deepEqual(wordsInNote('Chỗ này nghe nhầm\nI would like to know where the report is kept: câu hỏi\n: '), []);
});

test('each word appears once across notes', () => {
  assert.deepEqual(collectWords([{ content: 'Refund: hoàn tiền' }, { content: 'refund\nvendor' }]), ['Refund', 'vendor']);
  assert.equal(collectWords([{ content: 'a\nb\nc' }], 2).length, 2);
});
