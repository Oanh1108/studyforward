import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatLink, mergeMessages, timeLabel } from './messages.ts';

test('a message that arrives twice is shown once, in order', () => {
  const merged = mergeMessages([{ id: 2, t: 'b' }], [{ id: 3, t: 'c' }, { id: 2, t: 'b2' }, { id: 1, t: 'a' }]);
  assert.deepEqual(merged.map((m) => m.t), ['a', 'b2', 'c']);
});

test('the older a message, the more of its date is told', () => {
  const now = new Date(2026, 11, 14, 15);
  assert.equal(timeLabel(new Date(2026, 11, 14, 9, 5).toISOString(), now), '09:05');
  assert.equal(timeLabel(new Date(2026, 11, 12, 9, 5).toISOString(), now), '12/12 09:05');
  assert.equal(timeLabel(new Date(2025, 0, 3).toISOString(), now), '03/01/2025');
});

test('a chat link carries the person and a short picture address, never an inline picture', () => {
  assert.equal(chatLink({ userId: 7, name: 'An Bình' }), '/messages?to=7&name=An+B%C3%ACnh');
  assert.match(chatLink({ userId: 7, name: 'An', avatar: 'https://x.test/a.png' }), /avatar=https%3A%2F%2Fx.test%2Fa.png/);
  assert.doesNotMatch(chatLink({ userId: 7, name: 'An', avatar: 'data:image/png;base64,AAAA' }), /avatar/);
});

test('a sticker is told from text, and only known ones count', async () => {
  const { stickerOf, stickerText, STICKERS } = await import('./stickers.ts');
  assert.equal(stickerOf(stickerText('party'))?.glyph, '🥳');
  assert.equal(stickerOf('sticker:nope'), null);
  assert.equal(stickerOf('chào bạn'), null);
  assert.equal(new Set(STICKERS.map((s) => s.id)).size, STICKERS.length);
});

test('how long ago is said the way people say it', async () => {
  const { agoLabel } = await import('./messages.ts');
  const now = new Date(2026, 11, 14, 15, 0, 0);
  assert.equal(agoLabel(new Date(2026, 11, 14, 14, 59, 40).toISOString(), now), 'Vừa xong');
  assert.equal(agoLabel(new Date(2026, 11, 14, 14, 55, 0).toISOString(), now), '5 phút trước');
  assert.equal(agoLabel(new Date(2026, 11, 14, 14, 1, 0).toISOString(), now), '59 phút trước');
  assert.equal(agoLabel(new Date(2026, 11, 14, 9, 5).toISOString(), now), '09:05');
});
