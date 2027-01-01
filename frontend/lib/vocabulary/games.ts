/** What the vocabulary games play with, and which of their answers count towards the review schedule. */

import type { SpacedWordItem } from '../spacedRepetition';
import { isIpaOnly } from './columns.ts';
import { shouldRecordAnswer } from './srs.ts';

export type GameId =
  | 'match'
  | 'quiz'
  | 'scramble'
  | 'listen'
  | 'blockblast'
  | 'synonymlantern'
  | 'synonymduel'
  | 'multichoice'
  | 'wordrain'
  | 'fishshoot'
  | 'typing10'
  | 'savebobi'
  | 'vocabtower'
  | 'voiceflash'
  | 'millionaire'
  | 'magicwheel'
  | 'lightning';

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
  ipa?: string | null;
  reading?: string | null;
  pinyin?: string | null;
  kana?: string | null;
  romaji?: string | null;
  romaja?: string | null;
  thaiReading?: string | null;
  example?: string | null;
  synonyms?: string | null;
  listName?: string | null;
  lastReviewedAt?: string | null;
  nextReviewAt?: string | null;
  fsrsState?: number;
}

export const ownId = (id: string): number | null => {
  const match = id.match(/^custom-(\d+)/);
  return match ? Number(match[1]) : null;
};

/** The learner's words as the games take them. Words need either a meaning or a phonetic reading. */
export function toGameWords(words: OwnWord[]): SpacedWordItem[] {
  return words
    .filter((w) => {
      if (!w.word.trim()) return false;
      const hasMeaning = Boolean(w.meaning?.trim() && !isIpaOnly(w.meaning));
      const hasPhonetic = Boolean(w.ipa?.trim() || w.reading?.trim() || w.pinyin?.trim() || w.kana?.trim() || w.romaji?.trim() || w.romaja?.trim() || w.thaiReading?.trim() || (w.meaning?.trim() && isIpaOnly(w.meaning)));
      return hasMeaning || hasPhonetic;
    })
    .map((w) => {
      const ipaFromMeaning = w.meaning?.trim() && isIpaOnly(w.meaning) ? w.meaning.trim() : undefined;
      const phonetic = (w.ipa || w.reading || w.pinyin || w.kana || w.romaji || w.romaja || w.thaiReading || ipaFromMeaning || '').trim() || undefined;
      const cleanMeaning = w.meaning?.trim() && !isIpaOnly(w.meaning) ? w.meaning.trim() : '';
      return {
        id: `custom-${w.id}`,
        word: w.word.trim(),
        meaning: cleanMeaning || phonetic || '',
        phonetic,
        example: w.example ?? '',
        synonyms: w.synonyms ?? undefined,
        topic: w.listName || 'Chưa phân loại',
        lastReviewedAt: w.lastReviewedAt ?? undefined,
        nextReviewAt: w.nextReviewAt ?? undefined,
        fsrsState: w.fsrsState,
      };
    });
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
  if (game === 'scramble' || game === 'savebobi' || game === 'magicwheel') return pool.filter((w) => /^[a-z]{3,15}$/.test(wordAndSynonyms(w).head));
  // nothing left to type or shoot at once the notes in brackets are taken away
  if (game === 'typing10' || game === 'fishshoot' || game === 'voiceflash') return pool.filter((w) => wordAndSynonyms(w).head !== '');
  return pool;
}

/** Why a game cannot be played with these words, or null when it can. */
export function unavailable(game: GameId, pool: SpacedWordItem[]): string | null {
  const need = (have: number, min: number, what: string) => (have >= min ? null : `Cần thêm ${min - have} ${what}`);
  if (game === 'blockblast') return need(synonymPairs(pool).length, MIN_PAIRS, 'từ có từ đồng nghĩa');
  if (game === 'scramble' || game === 'savebobi' || game === 'magicwheel') return need(eligible(game, pool).length, 1, 'từ đơn (3–15 chữ cái)');
  if (game === 'listen' || game === 'voiceflash') return need(eligible(game, pool).length, 1, 'từ');
  if (game === 'synonymlantern' || game === 'synonymduel') return null;
  return need(new Set(pool.map((w) => w.meaning.toLowerCase())).size, 4, 'từ khác nghĩa nhau');
}

export const sameDay = (iso: string | undefined, now: Date) => !!iso && new Date(iso).toDateString() === now.toDateString();

/** The scheduler's grade for an answer: forgotten 1, partly right ("Khó") 2, right 3. */
export const ratingOf = (correct: boolean, partial = false): 1 | 2 | 3 => (!correct ? 1 : partial ? 2 : 3);

/** Games that test recall. Typing a word that is on screen only trains the fingers, so it never touches the schedule. */
export const recordsSchedule = (game: GameId): boolean => game !== 'typing10';

/**
 * Whether an answer changes the schedule: the same rule as the other practice modes (see shouldRecordAnswer). Words that
 * are new, in their steps or due count; a word that is not due yet counts only when it is forgotten, so playing the same
 * words again and again cannot push them weeks ahead. Within one game a word counts once, unless right is followed by wrong.
 */
export function shouldRecord(item: SpacedWordItem, correct: boolean, answeredThisGame: Map<string, boolean>, now: Date): boolean {
  if (ownId(item.id) === null) return false; // practice words are not the learner's
  const word = { id: 0, lastReviewedAt: item.lastReviewedAt, nextReviewAt: item.nextReviewAt, fsrsState: item.fsrsState };
  return shouldRecordAnswer(word, correct, answeredThisGame.get(item.id), now);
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
