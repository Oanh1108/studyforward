/** Which English words a learner wrote down in their notes, to be read out for listening later. */

/** Vietnamese letters, or Vietnamese typed without accents next to them, mark a line as the explanation. */
const NOT_ENGLISH = /[^\x20-\x7e‘’“”–—…]/;
const MAX_WORDS_IN_PHRASE = 6;

/**
 * A note line is usually "word: meaning" or just "word". Takes the part before the colon, dash or equals sign,
 * and keeps it when it is a short English word or phrase.
 */
export function wordsInNote(content: string): string[] {
  return content.split(/\r?\n/).flatMap((line) => {
    const head = line
      .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '')
      .split(/\s*(?::|=|\s[-–—]\s|\/(?=[^/]*\/))/)[0]
      .replace(/[“”"]/g, '')
      .replace(/[‘’]/g, "'")
      .replace(/[.,;!?]+$/, '')
      .trim();
    if (!head || NOT_ENGLISH.test(head) || !/^[A-Za-z][A-Za-z0-9 ',.?!()-]*$/.test(head)) return [];
    const words = head.split(/\s+/);
    return words.length <= MAX_WORDS_IN_PHRASE && head.length <= 80 ? [head] : [];
  });
}

/** Every noted word once, in the order first written. */
export function collectWords(notes: { content: string }[], limit = 60): string[] {
  const seen = new Map<string, string>();
  for (const note of notes) {
    for (const word of wordsInNote(note.content)) {
      if (!seen.has(word.toLowerCase())) seen.set(word.toLowerCase(), word);
    }
  }
  return [...seen.values()].slice(0, limit);
}
