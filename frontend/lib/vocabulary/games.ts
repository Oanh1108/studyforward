/** What the vocabulary games play with, and which of their answers count towards the review schedule. */

import type { SpacedWordItem } from '../spacedRepetition';

export type GameId = 'match' | 'quiz' | 'scramble' | 'listen' | 'blockblast' | 'multichoice';

export interface SynonymPair {
  w1: string;
  w2: string;
  meaning: string;
  /** The word of the pool the pair came from; absent for built-in practice pairs. */
  itemId?: string;
}

export interface OwnWord {
  id: number;
  word: string;
  meaning?: string | null;
  example?: string | null;
  synonyms?: string | null;
  listName?: string | null;
  lastReviewedAt?: string | null;
  nextReviewAt?: string | null;
}

export const ownId = (id: string): number | null => {
  const match = id.match(/^custom-(\d+)/);
  return match ? Number(match[1]) : null;
};

/** The learner's words as the games take them. Words without a meaning cannot be asked about. */
export function toGameWords(words: OwnWord[]): SpacedWordItem[] {
  return words
    .filter((w) => w.word.trim() && w.meaning?.trim())
    .map((w) => ({
      id: `custom-${w.id}`,
      word: w.word.trim(),
      meaning: w.meaning!.trim(),
      example: w.example ?? '',
      synonyms: w.synonyms ?? undefined,
      topic: w.listName || 'Chưa phân loại',
      lastReviewedAt: w.lastReviewedAt ?? undefined,
      nextReviewAt: w.nextReviewAt ?? undefined,
    }));
}

const splitList = (v: string) => v.split(/[=,;/]+/).map((s) => s.replace(/\([^)]*\)/g, '').trim().toLowerCase()).filter(Boolean);

/** The word itself without "(n)" notes or an "= synonym" tail, and every synonym written for it. */
export function wordAndSynonyms(item: { word: string; synonyms?: string }): { head: string; synonyms: string[] } {
  const [first, ...rest] = item.word.split('=>')[0].split('=');
  const head = first.replace(/\([^)]*\)/g, '').trim().toLowerCase();
  const all = [...splitList(rest.join(',')), ...splitList(item.synonyms ?? '')];
  return { head, synonyms: [...new Set(all)].filter((s) => s !== head) };
}

/**
 * Pairs for the synonym game. No word appears in two pairs, otherwise two identical-looking choices could be
 * "right" with one tile and "wrong" with another.
 */
export function synonymPairs(pool: SpacedWordItem[]): SynonymPair[] {
  const used = new Set<string>();
  const pairs: SynonymPair[] = [];
  for (const item of pool) {
    const { head, synonyms } = wordAndSynonyms(item);
    if (!head || used.has(head)) continue;
    const partner = synonyms.find((s) => !used.has(s));
    if (!partner) continue;
    used.add(head).add(partner);
    pairs.push({ w1: head, w2: partner, meaning: item.meaning, itemId: item.id });
  }
  return pairs;
}

export const MIN_PAIRS = 4;

/** The words a game can actually use: a session is drawn from these, not from the whole list. */
export function eligible(game: GameId, pool: SpacedWordItem[]): SpacedWordItem[] {
  if (game === 'blockblast') return pool.filter((w) => wordAndSynonyms(w).synonyms.length > 0);
  if (game === 'scramble') return pool.filter((w) => /^[a-z]{3,15}$/.test(wordAndSynonyms(w).head));
  return pool;
}

/** Why a game cannot be played with these words, or null when it can. */
export function unavailable(game: GameId, pool: SpacedWordItem[]): string | null {
  const need = (have: number, min: number, what: string) => (have >= min ? null : `Cần thêm ${min - have} ${what}`);
  if (game === 'blockblast') return need(synonymPairs(pool).length, MIN_PAIRS, 'từ có từ đồng nghĩa');
  if (game === 'scramble') return need(eligible('scramble', pool).length, 1, 'từ đơn (3–15 chữ cái)');
  if (game === 'listen') return need(pool.length, 1, 'từ');
  return need(new Set(pool.map((w) => w.meaning.toLowerCase())).size, 4, 'từ khác nghĩa nhau');
}

export const sameDay = (iso: string | undefined, now: Date) => !!iso && new Date(iso).toDateString() === now.toDateString();

/**
 * Whether an answer changes the schedule. Playing the same words again and again must not push them weeks ahead, so a
 * right answer counts once a day; a mistake is always worth knowing, once per game.
 */
export function shouldRecord(item: SpacedWordItem, correct: boolean, answeredThisGame: Map<string, boolean>, now: Date): boolean {
  if (ownId(item.id) === null) return false; // practice words are not the learner's
  const earlier = answeredThisGame.get(item.id);
  if (earlier === undefined) return !correct || !sameDay(item.lastReviewedAt, now);
  return earlier && !correct;
}
