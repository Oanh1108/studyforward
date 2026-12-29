import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseDistractors, meaningParts, speakOnPick, type OptionLang } from './multiChoice.ts';

const c = (text: string, lang: OptionLang) => ({ text, lang });

test('a meaning is cut into its separate meanings, without repeats', () => {
  assert.deepEqual(meaningParts('trèo, leo'), ['trèo', 'leo']);
  assert.deepEqual(meaningParts('lề đường; Lề đường và vỉa hè'), ['lề đường', 'vỉa hè']);
  assert.deepEqual(meaningParts('a'), []);
});

test('wrong options are written in the language of the right ones', () => {
  const pool = [c('dựa vào', 'vi'), c('trèo', 'vi'), c('leo', 'vi'), c('overdue', 'en'), c('lean', 'en')];
  const viOnly = chooseDistractors(pool, new Set<OptionLang>(['vi']), new Set(), 3);
  assert.equal(viOnly.length, 3);
  assert.ok(viOnly.every((d) => d.lang === 'vi'));
  const both = chooseDistractors(pool, new Set<OptionLang>(['vi', 'en']), new Set(), 5);
  assert.equal(both.length, 5);
});

test('wrong options never repeat a right answer or each other', () => {
  const pool = [c('Lề đường', 'vi'), c('trèo', 'vi'), c('TRÈO', 'vi'), c('leo', 'vi')];
  const out = chooseDistractors(pool, new Set<OptionLang>(['vi']), new Set(['lề đường']), 5);
  assert.deepEqual(out.map((d) => d.text.toLowerCase()).sort(), ['leo', 'trèo']);
});

test('picking a Vietnamese meaning says nothing, an English option is read out', () => {
  assert.equal(speakOnPick({ lang: 'vi', text: 'lề đường', englishWord: 'curb' }), null);
  assert.equal(speakOnPick({ lang: 'en', text: 'overdue', englishWord: 'overdue' }), 'overdue');
});

test('two meanings share one when any listed meaning is the same', async () => {
  const { sharesMeaning } = await import('./multiChoice.ts');
  assert.equal(sharesMeaning('trèo, leo', 'leo'), true);
  assert.equal(sharesMeaning('giá đỡ, giá treo', 'Giá treo'), true);
  assert.equal(sharesMeaning('lề đường', 'quá hạn'), false);
});

test('passes through the pool never repeat a word where one pass meets the next', async () => {
  const { spacedPasses } = await import('./multiChoice.ts');
  for (let n = 0; n < 200; n++) {
    const deck = spacedPasses(['a', 'b', 'c'], 5);
    assert.equal(deck.length, 15);
    for (let i = 1; i < deck.length; i++) assert.notEqual(deck[i], deck[i - 1]);
  }
  assert.deepEqual(spacedPasses(['a'], 3), ['a', 'a', 'a']);
});
