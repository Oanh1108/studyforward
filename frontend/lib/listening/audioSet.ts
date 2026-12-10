import type { StudyNote } from '../notesApi';

/** The notes tab that keeps a saved word list uses this type, so it never mixes with written notes. */
export const AUDIO_NOTE = 'audio';

/** The most words one file reads (the server's limit). */
export const MAX_FILE_WORDS = 60;

interface NotesStore {
  getMyNotes(): Promise<StudyNote[]>;
  createNote(data: Partial<StudyNote>): Promise<StudyNote>;
}

/**
 * Keeps a word list under "Nghe lại". The same list under the same name is kept once, so pressing it again, or from
 * another lesson screen, does not pile up copies. Returns false when it was already there.
 */
export async function saveAudioSet(store: NotesStore, name: string, words: string[]): Promise<boolean> {
  const content = words.join('\n');
  const targetName = name.slice(0, 200); // the server keeps 200 characters
  const mine = await store.getMyNotes();
  if (mine.some((n) => (n.targetType as string) === AUDIO_NOTE && n.targetName === targetName && n.content === content)) return false;
  await store.createNote({ content, targetType: AUDIO_NOTE as StudyNote['targetType'], targetName });
  return true;
}
