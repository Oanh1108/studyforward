/** Live feedback while a sentence is being typed: which written words cannot be right, and what to say when someone is stuck. */

import { canonicalWords } from './text.ts';

export interface TypedPiece {
  text: string;
  /** A word that is not in the sentence (or cannot become one by typing on). */
  wrong: boolean;
}

/**
 * Cuts what was typed into words and spaces and marks the words that are spelled wrongly: a finished word must be one
 * of the sentence's words, and the word still being typed must at least be the start of one.
 */
export function markTyped(target: string, typed: string): TypedPiece[] {
  const known = new Set(canonicalWords(target));
  const pieces = typed.split(/(\s+)/).filter((part) => part !== '');
  return pieces.map((text, i) => {
    if (/^\s+$/.test(text)) return { text, wrong: false };
    const words = canonicalWords(text);
    if (words.length === 0) return { text, wrong: false };
    const typing = i === pieces.length - 1;
    const wrong = words.some((w, k) => {
      if (known.has(w)) return false;
      // the last letters of the word under the cursor are still to come
      return !(typing && k === words.length - 1 && [...known].some((t) => t.startsWith(w)));
    });
    return { text, wrong };
  });
}

/** The first word of the sentence that has not been typed yet, as written there, or null when all are in. */
export function missingWord(target: string, typed: string): string | null {
  const left = new Map<string, number>();
  for (const w of canonicalWords(typed)) left.set(w, (left.get(w) ?? 0) + 1);
  for (const token of target.split(/\s+/).filter(Boolean)) {
    const words = canonicalWords(token);
    if (words.length === 0) continue;
    const found = words.every((w) => (left.get(w) ?? 0) > 0);
    if (found) {
      for (const w of words) left.set(w, (left.get(w) ?? 0) - 1);
      continue;
    }
    return token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  }
  return null;
}

/** A first nudge that gives the shape of the word, not the word: "E _ _ _ _". */
export const shapeOf = (word: string) => [...word].map((c, i) => (i === 0 || !/[\p{L}\p{N}]/u.test(c) ? c : '_')).join(' ');
