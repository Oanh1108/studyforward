import test from 'node:test';
import assert from 'node:assert/strict';
import { mostlyVietnamese, spokenParts } from './speech.ts';
import { copyText } from './markdown.ts';

const mixed = `Bức ảnh này rất dễ thương! Đây là vài câu để miêu tả nó:
- **This is a cute plush duck.** (Đây là một chú vịt bông.)
- **The duck is holding red tulips.** (Chú vịt đang cầm hoa.)

Bạn thấy sao?`;

test('a mixed answer is read as its English sentences only', () => {
  assert.deepEqual(spokenParts(mixed), [{ lang: 'en', text: 'This is a cute plush duck. The duck is holding red tulips.' }]);
});

test('an answer without real English is read in Vietnamese, in short pieces', () => {
  const parts = spokenParts('Chào bạn, hôm nay mình học gì nhỉ? '.repeat(12));
  assert.ok(parts.length > 1);
  assert.ok(parts.every((p) => p.lang === 'vi' && p.text.length <= 180));
});

test('only an answer mostly in Vietnamese counts as one', () => {
  assert.equal(mostlyVietnamese(mixed), true);
  assert.equal(mostlyVietnamese('Great! The word "phở" is the same in English. What else do you like to eat?'), false);
});

test('copying gives the words and the list, without the Markdown marks', () => {
  assert.equal(copyText('## Title\n\nSome **bold** text.\n\n- one\n- *two*\n\n1. a\n2. b'), 'Title\n\nSome bold text.\n\n- one\n- two\n\n1. a\n2. b');
});
