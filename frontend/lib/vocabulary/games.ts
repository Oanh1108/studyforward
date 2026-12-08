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

/** How many single-letter changes turn one word into the other. */
function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Whether a piece of text would tell the player how the answer is spelled: the word, a form of it, or a near spelling. */
export function givesAway(token: string, answer: string): boolean {
  const t = token.toLowerCase();
  const a = answer.toLowerCase();
  if (t === a) return true;
  if (a.length < 4) return false;
  return t.startsWith(a) || (a.endsWith('e') && t.startsWith(a.slice(0, -1) + 'ing')) || editDistance(t, a) <= 1;
}

/** A clue with the answer blanked out. A bracketed note that mentions the answer goes entirely. */
export function hideAnswer(text: string, answer: string): string {
  const mentions = (part: string) => (part.match(/[a-z]+/gi) ?? []).some((token) => givesAway(token, answer));
  return text
    .replace(/\s*[([][^()[\]]*[)\]]/g, (note) => (mentions(note) ? '' : note))
    .replace(/[a-z]+/gi, (token) => (givesAway(token, answer) ? '_____' : token))
    .trim();
}

/** Points for a word spelled correctly at the first try: longer streaks pay more, every hint costs 20. */
export const scrambleGain = (streak: number, hints: number) => Math.max(0, 100 * streak - 20 * hints);
