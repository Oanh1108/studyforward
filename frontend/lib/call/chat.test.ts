import test from 'node:test';
import assert from 'node:assert/strict';
import { accepts, CHAT_MAX, readPacket, writePacket } from './chat.ts';

test('a chat message survives the trip, trimmed and capped', () => {
  assert.deepEqual(readPacket(writePacket({ type: 'chat', id: 'a-1', text: '  Chào cả nhóm  ' })), { type: 'chat', id: 'a-1', text: 'Chào cả nhóm' });
  const long = readPacket(writePacket({ type: 'chat', id: 'a-2', text: 'a'.repeat(CHAT_MAX + 50) }));
  assert.equal(long?.type === 'chat' && long.text?.length, CHAT_MAX);
});

test('stickers and reactions travel by their own names only', () => {
  assert.deepEqual(readPacket(writePacket({ type: 'chat', id: 'a-3', sticker: 'quyet-thang' })), { type: 'chat', id: 'a-3', sticker: 'quyet-thang' });
  assert.deepEqual(readPacket(writePacket({ type: 'react', mid: '2:a-1', emoji: '👍', on: true })), { type: 'react', mid: '2:a-1', emoji: '👍', on: true });
});

test('bytes that are not ours are dropped', () => {
  for (const raw of ['not json', 'null', '5', '{"type":"chat","id":"a","text":"   "}', '{"type":"chat","id":"a","text":7}', '{"type":"chat","text":"no id"}', '{"type":"chat","id":"a","sticker":"toString"}', '{"type":"react","mid":"2:a","emoji":"<b>","on":true}', '{"type":"react","mid":"2:a","emoji":"👍"}', '{"type":"allow","value":"no"}', '{"type":"other"}']) {
    assert.equal(readPacket(new TextEncoder().encode(raw)), null, raw);
  }
});

test('only the owner switches chat off, and only the owner writes or reacts while it is off', () => {
  const chat = { type: 'chat', id: 'a', text: 'hi' } as const;
  const react = { type: 'react', mid: '2:a', emoji: '👍', on: true } as const;
  assert.equal(accepts({ type: 'allow', value: false }, false, true), false);
  assert.equal(accepts({ type: 'allow', value: false }, true, true), true);
  for (const packet of [chat, react]) {
    assert.equal(accepts(packet, false, true), true);
    assert.equal(accepts(packet, false, false), false);
    assert.equal(accepts(packet, true, false), true);
  }
});
