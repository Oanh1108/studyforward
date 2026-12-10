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

/** Typed answers are compared ignoring case, outer spaces and repeated spaces. */
export function normalizeInputString(str: string): string {
  return (str || '').trim().replace(/\s+/g, ' ').toLowerCase();
}
