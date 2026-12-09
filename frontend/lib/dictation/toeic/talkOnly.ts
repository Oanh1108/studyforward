import type { TimedWord } from '../align.ts';

const bare = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * A Part 3 or 4 recording reads the directions, then for each group an introduction, the talk and three questions.
 * Some questions repeat a sentence of the talk ("Why does the speaker say, ...?"), so a sentence could be located in
 * the question instead. This keeps only the words from each introduction ("... refer to the following talk.") up to
 * the first "Number 71". Returns the words unchanged if no introduction is recognised.
 */
export function talkOnly(words: TimedWord[]): TimedWord[] {
  const kept: TimedWord[] = [];
  let inTalk = false;
  let introductions = 0;
  for (let i = 0; i < words.length; i++) {
    const word = bare(words[i].text);
    if (inTalk) {
      const next = Number.parseInt(bare(words[i + 1]?.text ?? ''), 10);
      if (word === 'number' && next >= 32 && next <= 100) inTalk = false;
      else kept.push(words[i]);
    } else if (word === 'following' && bare(words[i - 1]?.text ?? '') === 'the') {
      // skip the rest of the introduction: it ends with a full stop, or with "speakers" if the stop was not heard
      while (i < words.length - 1 && !/[.?!]$/.test(words[i].text.trim()) && bare(words[i].text) !== 'speakers') i++;
      inTalk = true;
      introductions++;
    }
  }
  return introductions ? kept : words;
}
