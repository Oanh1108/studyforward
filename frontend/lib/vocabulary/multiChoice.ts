/** The pieces of a multiple-answer question that must not give the answer away. */

import { shuffle } from '../shuffle.ts';

/** What language an option is written in. The label on an option follows this, never whether the option is right. */
export type OptionLang = 'vi' | 'en';

/** A written meaning cut into the separate meanings it lists: "trèo, leo" is two. */
export function meaningParts(meaning: string): string[] {
  const seen = new Set<string>();
  return meaning
    .split(/[,;/]|\s+hoặc\s+|\s+và\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2)
    .filter((p) => {
      const key = p.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/**
 * Wrong options for a question. They are written in the languages the right ones are written in, or the odd one out
 * would be the answer: a question whose only right answer is a Vietnamese meaning gets Vietnamese meanings, not English words.
 * Nothing that equals a right answer is offered, and no text twice.
 */
export function chooseDistractors<T extends { text: string; lang: OptionLang }>(
  candidates: T[],
  rightLangs: ReadonlySet<OptionLang>,
  rightTexts: ReadonlySet<string>,
  needed: number,
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const c of shuffle(candidates)) {
    if (out.length >= needed) break;
    const text = c.text.trim().toLowerCase();
    if (!text || seen.has(text) || rightTexts.has(text) || !rightLangs.has(c.lang)) continue;
    seen.add(text);
    out.push(c);
  }
  return out;
}

/**
 * What to read aloud when an option is picked. Saying the word of a Vietnamese meaning would tell the player which
 * meaning belongs to the question; English options are words in their own right and can be heard.
 */
export const speakOnPick = (opt: { lang: OptionLang; text: string; englishWord: string }): string | null =>
  opt.lang === 'en' ? opt.englishWord || opt.text : null;

/** Whether two written meanings list a meaning in common: "trèo, leo" and "leo" both answer for "climb". */
export function sharesMeaning(a: string, b: string): boolean {
  const mine = new Set(meaningParts(a).map((p) => p.toLowerCase()));
  return meaningParts(b).some((p) => mine.has(p.toLowerCase()));
}

/**
 * The words of a timed game, `passes` times through the pool, each pass in a new order. The same word never comes twice
 * in a row where one pass meets the next (only possible to avoid with at least two words).
 */
export function spacedPasses<T>(pool: readonly T[], passes: number, same: (a: T, b: T) => boolean = (a, b) => a === b): T[] {
  const out: T[] = [];
  for (let p = 0; p < passes; p++) {
    const round = shuffle(pool);
    const last = out[out.length - 1];
    if (round.length > 1 && last !== undefined && same(round[0], last)) {
      const at = 1 + Math.floor(Math.random() * (round.length - 1));
      [round[0], round[at]] = [round[at], round[0]];
    }
    out.push(...round);
  }
  return out;
}
