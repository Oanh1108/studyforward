import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCENARIOS, applyReply, corrections, emptyConversation, loadConversation, saveConversation, spokenTurns, toApiMessages,
  type Conversation, type Message,
} from './conversation.ts';

const msg = (role: 'user' | 'model', text: string, extra: Partial<Message> = {}): Message => ({ id: text, role, text, time: 0, ...extra });
const talking = (): Conversation => ({ ...emptyConversation(), messages: [msg('model', 'Hi'), msg('user', 'I want latte')] });

test('the history ends with the new message, once', () => {
  const sent = toApiMessages(talking().messages);
  assert.deepEqual(sent.map((m) => m.text), ['Hi', 'I want latte']);
});

test('only the recent turns are sent', () => {
  const many = Array.from({ length: 50 }, (_, i) => msg(i % 2 ? 'user' : 'model', String(i)));
  assert.equal(toApiMessages(many).length, 20);
});

test('a correction goes under the learner message, and goals, words and XP add up', () => {
  let c = applyReply(talking(), { reply: 'Sure', feedback: { correction: 'I would like a latte' }, goalsDone: [0], xpEarned: 2, vocabulary: [{ word: 'latte', ipa: '', meaning: 'x' }] }, 'a', 1);
  assert.equal(c.messages[1].feedback?.correction, 'I would like a latte');
  assert.equal(c.messages[2].feedback, undefined);
  c = applyReply({ ...c, messages: [...c.messages, msg('user', 'Large')] }, { reply: 'Ok', goalsDone: [1, 0], xpEarned: 2, vocabulary: [{ word: 'Latte', ipa: '', meaning: 'y' }] }, 'b', 2);
  assert.deepEqual(c.goals, [0, 1]);
  assert.equal(c.xp, 4);
  assert.equal(c.words.length, 1);
  assert.equal(spokenTurns(c), 2);
  assert.equal(corrections(c).length, 1);
});

test('a message that failed does not count as spoken', () => {
  const c = { ...emptyConversation(), messages: [msg('user', 'x', { failed: true })] };
  assert.equal(spokenTurns(c), 0);
});

test('a conversation is kept once the learner joins in, and only for that account', () => {
  const m = new Map<string, string>();
  const storage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  saveConversation(storage, '1', 'hotel', { ...emptyConversation(), messages: [msg('model', 'Hi')] });
  assert.equal(loadConversation(storage, '1', 'hotel'), null);
  saveConversation(storage, '1', 'hotel', talking());
  assert.equal(loadConversation(storage, '1', 'hotel')?.messages.length, 2);
  assert.equal(loadConversation(storage, '2', 'hotel'), null);
});

test('every scenario has three goals', () => {
  assert.equal(SCENARIOS.length, 40);
  assert.equal(new Set(SCENARIOS.map((s) => s.id)).size, SCENARIOS.length);
  assert.ok(SCENARIOS.every((s) => s.group));
  assert.ok(SCENARIOS.every((s) => s.goals.length === 3));
});
