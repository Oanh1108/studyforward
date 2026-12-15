/** Pure helpers for the reading tab of the entertainment corner. */

/** A sentence longer than this is cut at a space: the translator takes no more in one line. */
export const MAX_SENTENCE = 300;
/** As much of a pasted text as is read. */
export const MAX_PASTED = 20_000;

/** A paragraph as the sentences a reader taps in and the translator reads. */
export function splitSentences(paragraph: string, max = MAX_SENTENCE): string[] {
  const out: string[] = [];
  for (let rest of paragraph.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…]["”’')\]]?) (?=["“‘'(\[]?[A-Z0-9À-Ý])/)) {
    while (rest.length > max) {
      const space = rest.lastIndexOf(' ', max);
      const cut = space > 0 ? space : max;
      out.push(rest.slice(0, cut));
      rest = rest.slice(cut).trimStart();
    }
    if (rest) out.push(rest);
  }
  return out;
}

/** The paragraphs of a text the learner pasted: one to a line, empty lines dropped. */
export const pastedParagraphs = (text: string): string[] =>
  text
    .slice(0, MAX_PASTED)
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

/** Minutes to read at a learner's pace, at least one. */
export const readMinutes = (paragraphs: readonly string[]) =>
  Math.max(1, Math.round(paragraphs.join(' ').split(/\s+/).filter(Boolean).length / 150));
