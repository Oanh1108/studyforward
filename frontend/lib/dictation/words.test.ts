import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseForms, bareWord, pickPronunciation, sentenceWords } from './words.ts';

test('lists the words worth learning, once, without punctuation', () => {
  assert.deepEqual(
    sentenceWords('Hello, welcome to the Learn American English channel, where you learn naturally.'),
    ['hello', 'welcome', 'Learn', 'American', 'English', 'channel', 'where', 'naturally'],
  );
  assert.deepEqual(sentenceWords('It costs 25 dollars, you’re right!'), ['costs', 'dollars', "you're", 'right']);
});

test('keeps apostrophes inside a word', () => {
  assert.equal(bareWord('"don’t,"'), "don't");
});

test('offers base words for endings the dictionary may miss', () => {
  assert.deepEqual(baseForms('conversations'), ['conversation']);
  assert.ok(baseForms('cities').includes('city'));
  assert.deepEqual(baseForms('glass'), []);
});

test('prefers the American recording', () => {
  const answer = [{ phonetic: '/old/', phonetics: [{ text: '/uk/', audio: 'x-uk.mp3' }, { text: '/us/', audio: 'x-us.mp3' }] }];
  assert.deepEqual(pickPronunciation(answer), { ipa: '/us/', audio: 'x-us.mp3' });
  assert.deepEqual(pickPronunciation([{ phonetic: '/p/' }]), { ipa: '/p/' });
  assert.deepEqual(pickPronunciation({ title: 'No Definitions Found' }), { ipa: '' });
});
