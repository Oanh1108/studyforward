import assert from 'node:assert/strict';
import test from 'node:test';
import { parseInline, parseMarkdown, plainText } from './markdown.ts';

test('headings, lists, tables and code become blocks', () => {
  const blocks = parseMarkdown('## Khác nhau\n\n- **affect**: động từ\n- effect: danh từ\n\n| Từ | Loại |\n|---|---|\n| affect | verb |\n\n1. một\n2. hai\n```\ncode');
  assert.deepEqual(blocks.map((b) => b.type), ['heading', 'list', 'table', 'list', 'code']);
  assert.deepEqual(blocks[2], { type: 'table', head: ['Từ', 'Loại'], rows: [['affect', 'verb']] });
});

test('inline marks are read, and only web links become links', () => {
  assert.deepEqual(parseInline('a **b** `c`').map((p) => p.type), ['text', 'bold', 'text', 'code']);
  assert.equal(parseInline('[x](javascript:alert(1))')[0].type, 'text');
  assert.equal(parseInline('[x](https://example.com)')[0].type, 'link');
});

test('reading aloud drops the marks', () => {
  assert.equal(plainText('## Hi\n- **one**\n- two'), 'Hi\none. two');
});
