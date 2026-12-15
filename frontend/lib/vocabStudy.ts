import type { MyVocabularyWord } from './myVocabApi.ts';

/** Types and small helpers shared by the two vocabulary study screens (full page and modal). */

export type StudyMode = 'flashcard' | 'quiz' | 'typing' | 'listening';
export type StudyScope = 'all' | 'new' | 'learning' | 'due';
export type WordCountOption = '10' | '20' | '30' | 'all';
export type QuizType = 'meaning' | 'synonym' | 'antonym' | 'mixed';

/** The meaning of a word, trying the field names older data used; empty when there is none. */
export function getWordMeaning(item?: MyVocabularyWord | null): string {
  if (!item) return '';
  const w = item as MyVocabularyWord & {
    vietnameseMeaning?: string;
    definition?: string;
    translation?: string;
  };
  const val = w.meaning || w.vietnameseMeaning || w.definition || w.translation;
  return typeof val === 'string' ? val.trim() : '';
}

export interface VocabProgress {
  total: number;
  mastered: number;
  learning: number;
  fresh: number;
}

/** Where the words stand: known well, being learnt, or not reviewed yet. */
export function progressOf(words: readonly Pick<MyVocabularyWord, 'status' | 'stage' | 'lastReviewedAt'>[]): VocabProgress {
  const count = { total: words.length, mastered: 0, learning: 0, fresh: 0 };
  for (const w of words) {
    if (w.status === 'mastered' || (w.stage || 1) >= 4) count.mastered++;
    else if (w.status === 'new' || (!w.lastReviewedAt && (w.stage || 1) <= 1)) count.fresh++;
    else count.learning++;
  }
  return count;
}

/** Typed answers are compared ignoring case, outer spaces and repeated spaces. */
export function normalizeInputString(str: string): string {
  return (str || '').trim().replace(/\s+/g, ' ').toLowerCase();
}
