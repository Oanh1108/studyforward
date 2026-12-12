import test from 'node:test';
import assert from 'node:assert/strict';
import { SCAFFOLD, addScaffold, hasScaffold, withoutScaffold } from './summaryScaffold.ts';

test('a starter goes on its own line after what is already written', () => {
  assert.equal(addScaffold('', 'Chuyện gì', 4000), 'Chuyện gì: ');
  assert.equal(addScaffold('Hai người đặt bàn.', 'Chuyện gì', 4000), 'Hai người đặt bàn.\nChuyện gì: ');
  assert.equal(addScaffold('Dòng trước\n', 'Chuyện gì', 4000), 'Dòng trước\nChuyện gì: ');
});

test('a starter is never added twice, nor past the length limit', () => {
  const once = addScaffold('', 'Chuyện gì', 4000);
  assert.equal(addScaffold(once, 'Chuyện gì', 4000), once);
  assert.equal(addScaffold('x'.repeat(3995), 'Chuyện gì', 4000), 'x'.repeat(3995));
  assert.ok(hasScaffold(once, 'Chuyện gì'));
});

test('the words a starter adds do not count towards the minimum', () => {
  const draft = SCAFFOLD.vi.reduce((d, l) => addScaffold(d, l, 4000), '');
  assert.equal(withoutScaffold(draft).trim(), '');
  assert.equal(withoutScaffold('Ai nói với ai: hai bạn\nChuyện gì: đặt bàn').replace(/\s+/g, ' ').trim(), 'hai bạn đặt bàn');
});
