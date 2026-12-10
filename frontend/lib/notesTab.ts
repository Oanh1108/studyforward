/** Set before opening the Notes page to land on one of its tabs: "audio" is the saved listening files. */
export const NOTES_TAB_KEY = 'sf:notes-tab';

export type NotesTab = 'notes' | 'audio';

/** The tab a link asked for (read once), or null. */
export function takeNotesTab(storage: Pick<Storage, 'getItem' | 'removeItem'>): NotesTab | null {
  try {
    const raw = storage.getItem(NOTES_TAB_KEY);
    storage.removeItem(NOTES_TAB_KEY);
    return raw === 'audio' || raw === 'notes' ? raw : null;
  } catch {
    return null;
  }
}
