/** How the Notes page sorts notes into its drawers and searches them. */

export const NOTE_CATEGORIES = ['general', 'vocab', 'lesson', 'video'] as const;
export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

/** Notes written beside a dictation or shadowing sentence belong with the listening ones. */
export function categoryOf(type?: string | null): NoteCategory {
  if (type === 'vocab' || type === 'lesson') return type;
  return type === 'video' || type === 'shadowing' || type === 'dictation' ? 'video' : 'general';
}

/** Capitals and Vietnamese marks do not count: "ngu phap" finds "Ngữ pháp". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();

export function searchNotes<T extends { content: string; targetName?: string | null }>(notes: T[], query: string): T[] {
  const wanted = plain(query).trim();
  if (!wanted) return notes;
  return notes.filter((n) => plain(`${n.targetName ?? ''}\n${n.content}`).includes(wanted));
}
