/**
 * The saved video lessons, kept in this browser so a visit does not download every lesson's captions again:
 * only what changed since the newest copy held here is asked for (see the server's getUserVideosSince).
 */

export interface SavedLessonRow {
  id: number;
  /** ISO time the server gave. */
  updatedAt: string;
}

/** The newest `updatedAt` held, to ask the server for what changed after it; null when nothing is held. */
export function newestUpdate(rows: SavedLessonRow[]): string | null {
  let newest: string | null = null;
  for (const row of rows) if (newest === null || Date.parse(row.updatedAt) > Date.parse(newest)) newest = row.updatedAt;
  return newest;
}

/**
 * What is held, brought up to date: lessons the server sent replace the held ones, lessons that no longer exist
 * (`ids` are all that do) are dropped. Newest first, as the server lists them.
 */
export function mergeSavedLessons<T extends SavedLessonRow>(held: T[], ids: number[], changed: T[]): T[] {
  const byId = new Map(held.map((row) => [row.id, row]));
  for (const row of changed) byId.set(row.id, row);
  const alive = new Set(ids);
  return [...byId.values()].filter((row) => alive.has(row.id)).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const key = (owner: string) => `youtube:saved-lessons:v1:${owner}`;

const usable = (row: unknown): row is SavedLessonRow & { youtubeVideoId: string } => {
  const r = row as Record<string, unknown> | null;
  return !!r && typeof r.id === 'number' && typeof r.updatedAt === 'string' && !Number.isNaN(Date.parse(r.updatedAt)) && typeof r.youtubeVideoId === 'string';
};

/** The held copy; empty when there is none, it is damaged, or nobody is signed in. */
export function loadSavedLessons<T extends SavedLessonRow>(storage: Storage, owner: string): T[] {
  if (!owner) return [];
  try {
    const raw: unknown = JSON.parse(storage.getItem(key(owner)) ?? '[]');
    return Array.isArray(raw) && raw.every(usable) ? (raw as unknown as T[]) : [];
  } catch {
    return [];
  }
}

export function keepSavedLessons(storage: Storage, owner: string, rows: SavedLessonRow[]): void {
  if (!owner) return;
  try {
    storage.setItem(key(owner), JSON.stringify(rows));
  } catch {
    // full or blocked: drop the copy, so the next visit asks for everything instead of trusting a stale one
    try {
      storage.removeItem(key(owner));
    } catch {
      /* nothing more to do */
    }
  }
}
