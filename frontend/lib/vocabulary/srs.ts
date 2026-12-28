/** Which words are due, and what a review session contains. */

export interface SrsWord {
  id: number;
  folderId?: number | null;
  listName?: string;
  status?: string;
  lastReviewedAt?: string | null;
  nextReviewAt?: string | null;
  /** The scheduler's state: 0 new, 1 learning, 2 review, 3 relearning. */
  fsrsState?: number;
  /** Times the word was forgotten while in review. */
  fsrsLapses?: number;
}

/** A word still going through its short steps (minutes) rather than being scheduled in days. */
export const inSteps = (w: SrsWord) => w.fsrsState === 1 || w.fsrsState === 3;

/** Cards due within this long of now are shown early when nothing else is left, as Anki's "learn ahead" does. */
export const LEARN_AHEAD_MS = 20 * 60 * 1000;

/** How many new words and reviews to take per day. */
export interface Limits {
  fresh: number;
  reviews: number;
}

/** Per day, as Anki's defaults. */
export const DAILY_LIMITS: Limits = { fresh: 20, reviews: 200 };

export const LIMIT_MAX = 9999;

/** A whole number from 0 to LIMIT_MAX; anything else falls back to `fallback`. */
export function clampLimit(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(LIMIT_MAX, Math.max(0, Math.floor(n)));
}

const LIMITS_KEY = 'sf-srs-limits-v1';

/** The learner's own limits for a language, or the defaults. */
export function loadLimits(storage: { getItem(key: string): string | null } | undefined, language: string): Limits {
  try {
    const all = JSON.parse(storage?.getItem(LIMITS_KEY) || '{}') as Record<string, Partial<Limits>>;
    const mine = all[language];
    return {
      fresh: clampLimit(mine?.fresh, DAILY_LIMITS.fresh),
      reviews: clampLimit(mine?.reviews, DAILY_LIMITS.reviews),
    };
  } catch {
    return { ...DAILY_LIMITS };
  }
}

export function saveLimits(
  storage: { getItem(key: string): string | null; setItem(key: string, value: string): void } | undefined,
  language: string,
  limits: Limits,
): Limits {
  const next = { fresh: clampLimit(limits.fresh, DAILY_LIMITS.fresh), reviews: clampLimit(limits.reviews, DAILY_LIMITS.reviews) };
  try {
    const all = JSON.parse(storage?.getItem(LIMITS_KEY) || '{}') as Record<string, Limits>;
    storage?.setItem(LIMITS_KEY, JSON.stringify({ ...all, [language]: next }));
  } catch {
    /* storage blocked: the change lasts until the page is closed */
  }
  return next;
}

/** The last moment of the day `days` from `now`, in the learner's own time zone. */
export function endOfDay(now: Date, days = 0): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 23, 59, 59, 999).getTime();
}

/** Never reviewed: shown when the learner asks for new words, not counted as overdue. */
export const isNew = (w: SrsWord) => !w.lastReviewedAt;

/** Reviewed before and scheduled for today or earlier. */
export const isDue = (w: SrsWord, now: Date) => !isNew(w) && (!w.nextReviewAt || new Date(w.nextReviewAt).getTime() <= endOfDay(now));

export function overview(words: SrsWord[], now: Date) {
  const due = words.filter((w) => isDue(w, now));
  const fresh = words.filter(isNew);
  const mastered = words.filter((w) => !isNew(w) && w.status === 'mastered');
  return {
    due: due.length,
    fresh: fresh.length,
    learning: words.length - fresh.length - mastered.length,
    mastered: mastered.length,
  };
}

/** Reviews falling on each of the next `days` days; everything overdue is counted today. */
export function forecast(words: SrsWord[], now: Date, days = 7): { date: Date; count: number }[] {
  const buckets = Array.from({ length: days }, (_, i) => ({
    date: new Date(now.getFullYear(), now.getMonth(), now.getDate() + i),
    count: 0,
  }));
  for (const w of words) {
    if (isNew(w)) continue;
    const at = w.nextReviewAt ? new Date(w.nextReviewAt).getTime() : 0;
    const index = buckets.findIndex((_, i) => at <= endOfDay(now, i));
    if (index >= 0) buckets[index].count += 1;
  }
  return buckets;
}

/** The words of one session: the most overdue first, or new words when asked for those. `size` 0 means all. */
export function buildQueue<T extends SrsWord>(words: T[], kind: 'due' | 'new', size: number, now: Date): T[] {
  const picked =
    kind === 'new'
      ? words.filter(isNew)
      : words
          .filter((w) => isDue(w, now))
          .sort((a, b) => new Date(a.nextReviewAt ?? 0).getTime() - new Date(b.nextReviewAt ?? 0).getTime());
  return size > 0 ? picked.slice(0, size) : picked;
}

/**
 * Whether an answer in a practice mode changes the schedule. Practising must not push words weeks ahead, so, as in
 * Anki, only what is on the schedule counts: new words, words in their steps and words that are due. A word that is not
 * due yet only counts when it is forgotten. Within one run a word counts once, unless a right answer is followed by a
 * wrong one.
 */
export function shouldRecordAnswer(word: SrsWord, correct: boolean, earlierRight: boolean | undefined, now: Date): boolean {
  if (earlierRight !== undefined) return earlierRight && !correct;
  if (!correct) return true;
  return isNew(word) || inSteps(word) || isDue(word, now);
}

/** The four answers, as the server's scheduler numbers them. */
export const RATINGS = [
  { value: 1, label: 'Quên', hint: 'Ôn lại trong buổi này' },
  { value: 2, label: 'Khó', hint: 'Nhớ chật vật' },
  { value: 3, label: 'Nhớ', hint: 'Nhớ được' },
  { value: 4, label: 'Dễ', hint: 'Nhớ ngay' },
] as const;

/** "ngày mai", "sau 6 ngày": when the scheduler will bring a word back. */
export function whenAgain(nextReviewAt: string | null | undefined, now: Date): string {
  if (!nextReviewAt) return '';
  const target = new Date(nextReviewAt);
  const days = Math.round(
    (new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000,
  );
  return days <= 0 ? 'hôm nay' : days === 1 ? 'ngày mai' : `sau ${days} ngày`;
}

/** Anki's short form of a wait: "<1m", "10m", "3h", "8d", "1.5mo", "1.2y". */
export function formatInterval(ms: number): string {
  const minutes = ms / 60000;
  if (minutes < 1) return '<1m';
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)}h`;
  const days = hours / 24;
  if (days < 30) return `${Math.round(days)}d`;
  const trim = (n: number) => String(Math.round(n * 10) / 10);
  if (days < 365) return `${trim(days / 30)}mo`;
  return `${trim(days / 365)}y`;
}

export type CardKind = 'new' | 'learning' | 'review';

/** What a word is today: not studied yet, in its minute-long steps, or waiting for its day. */
export const kindOf = (w: SrsWord): CardKind => (isNew(w) ? 'new' : inSteps(w) ? 'learning' : 'review');

/** How many new words and reviews were done today on this device. */
export interface Daily {
  date: string;
  fresh: number;
  reviews: number;
}

const DAILY_KEY = 'sf-srs-daily-v1';
const dayOf = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadDaily(storage: StorageLike | undefined, language: string, now: Date): Daily {
  const empty = { date: dayOf(now), fresh: 0, reviews: 0 };
  try {
    const all = JSON.parse(storage?.getItem(DAILY_KEY) || '{}') as Record<string, Daily>;
    const mine = all[language];
    return mine && mine.date === empty.date ? mine : empty;
  } catch {
    return empty;
  }
}

/** Counts one answered word; learning steps and repeats of the same word do not count again. */
export function bumpDaily(storage: StorageLike | undefined, language: string, kind: CardKind, now: Date): Daily {
  const today = loadDaily(storage, language, now);
  const next = { ...today, fresh: today.fresh + (kind === 'new' ? 1 : 0), reviews: today.reviews + (kind === 'review' ? 1 : 0) };
  try {
    const all = JSON.parse(storage?.getItem(DAILY_KEY) || '{}') as Record<string, Daily>;
    storage?.setItem(DAILY_KEY, JSON.stringify({ ...all, [language]: next }));
  } catch {
    /* storage full or blocked: the limit simply does not carry over */
  }
  return next;
}

/** Takes back the count of one answered word, when its answer is undone. */
export function unbumpDaily(storage: StorageLike | undefined, language: string, kind: CardKind, now: Date): Daily {
  const today = loadDaily(storage, language, now);
  const next = { ...today, fresh: Math.max(0, today.fresh - (kind === 'new' ? 1 : 0)), reviews: Math.max(0, today.reviews - (kind === 'review' ? 1 : 0)) };
  try {
    const all = JSON.parse(storage?.getItem(DAILY_KEY) || '{}') as Record<string, Daily>;
    storage?.setItem(DAILY_KEY, JSON.stringify({ ...all, [language]: next }));
  } catch {
    /* storage blocked */
  }
  return next;
}

/** Which folder the review page works on: every word, the ones in no folder, or one folder by id. */
export type FolderChoice = 'all' | 'none' | number;

export function inFolder<T extends SrsWord>(words: T[], choice: FolderChoice): T[] {
  if (choice === 'all') return words;
  if (choice === 'none') return words.filter((w) => w.folderId == null);
  return words.filter((w) => w.folderId === choice);
}

const FOLDER_KEY = 'sf-srs-folder-v1';

export function loadFolder(storage: { getItem(key: string): string | null } | undefined, language: string): FolderChoice {
  try {
    const raw = (JSON.parse(storage?.getItem(FOLDER_KEY) || '{}') as Record<string, unknown>)[language];
    return raw === 'none' || (typeof raw === 'number' && Number.isInteger(raw)) ? (raw as FolderChoice) : 'all';
  } catch {
    return 'all';
  }
}

export function saveFolder(storage: { getItem(key: string): string | null; setItem(key: string, value: string): void } | undefined, language: string, choice: FolderChoice): void {
  try {
    const all = JSON.parse(storage?.getItem(FOLDER_KEY) || '{}') as Record<string, FolderChoice>;
    storage?.setItem(FOLDER_KEY, JSON.stringify({ ...all, [language]: choice }));
  } catch {
    /* storage blocked: the choice lasts until the page is closed */
  }
}

/**
 * Anki's "custom study": extra work beyond today's plan.
 * - new: more new words than today's limit allows (those already in today's plan are left out)
 * - ahead: reviews that fall due in the next `amount` days, soonest first
 * - forgotten: words forgotten in the last `amount` days, most recent first
 */
export type CustomKind = 'new' | 'ahead' | 'forgotten';

export function customStudy<T extends SrsWord>(words: T[], kind: CustomKind, amount: number, now: Date, alreadyPlanned: ReadonlySet<number> = new Set()): T[] {
  const n = Math.max(0, Math.floor(amount));
  if (n === 0) return [];
  if (kind === 'new') return words.filter((w) => isNew(w) && !alreadyPlanned.has(w.id)).slice(0, n);
  if (kind === 'ahead') {
    const from = endOfDay(now);
    const to = endOfDay(now, n);
    const at = (w: T) => new Date(w.nextReviewAt ?? 0).getTime();
    return words
      .filter((w) => !isNew(w) && !inSteps(w) && !alreadyPlanned.has(w.id) && w.nextReviewAt && at(w) > from && at(w) <= to)
      .sort((a, b) => at(a) - at(b));
  }
  const since = now.getTime() - n * 86400000;
  const seen = (w: T) => new Date(w.lastReviewedAt ?? 0).getTime();
  return words
    .filter((w) => !isNew(w) && ((w.fsrsLapses ?? 0) > 0 || w.fsrsState === 3) && seen(w) >= since)
    .sort((a, b) => seen(b) - seen(a));
}

export interface Today {
  /** Waiting in their minute-long steps. */
  learning: number;
  /** Due reviews, within what is left of today's limit. */
  reviews: number;
  /** New words, within what is left of today's limit. */
  fresh: number;
}

/** The three numbers Anki shows on a deck, after today's limits. */
export function todayCounts(words: SrsWord[], now: Date, daily: Daily, limits = DAILY_LIMITS): Today {
  const due = words.filter((w) => isDue(w, now));
  const learning = due.filter(inSteps).length;
  const reviews = due.length - learning;
  const fresh = words.filter(isNew).length;
  return {
    learning,
    reviews: Math.min(reviews, Math.max(0, limits.reviews - daily.reviews)),
    fresh: Math.min(fresh, Math.max(0, limits.fresh - daily.fresh)),
  };
}

/** The words of one study session, in the order Anki shows them: steps first, then reviews, then new words. */
export function buildSession<T extends SrsWord>(words: T[], now: Date, daily: Daily, limits = DAILY_LIMITS): { learning: T[]; base: T[] } {
  const byDue = (a: T, b: T) => new Date(a.nextReviewAt ?? 0).getTime() - new Date(b.nextReviewAt ?? 0).getTime();
  const due = words.filter((w) => isDue(w, now)).sort(byDue);
  const learning = due.filter(inSteps);
  const reviews = due.filter((w) => !inSteps(w)).slice(0, Math.max(0, limits.reviews - daily.reviews));
  const fresh = words.filter(isNew).slice(0, Math.max(0, limits.fresh - daily.fresh));
  return { learning, base: [...reviews, ...fresh] };
}

/** A word waiting for the next step of a session. */
export interface Waiting<T> {
  word: T;
  dueAt: number;
}

export interface Engine<T> {
  base: T[];
  learning: Waiting<T>[];
}

/**
 * The next card, as Anki chooses it: a word whose step has come due, else the next review or new word, else, when
 * only waiting words are left and they come due soon enough, the one due first. Null when the session is done.
 */
export function pickNext<T>(engine: Engine<T>, now: number): { word: T; from: 'learning' | 'base'; engine: Engine<T> } | null {
  const without = (gone: Waiting<T>) => ({ ...engine, learning: engine.learning.filter((w) => w !== gone) });
  const ready = engine.learning.filter((w) => w.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt)[0];
  if (ready) return { word: ready.word, from: 'learning', engine: without(ready) };
  if (engine.base.length > 0) return { word: engine.base[0], from: 'base', engine: { ...engine, base: engine.base.slice(1) } };
  const soonest = [...engine.learning].sort((a, b) => a.dueAt - b.dueAt)[0];
  if (soonest && soonest.dueAt <= now + LEARN_AHEAD_MS) return { word: soonest.word, from: 'learning', engine: without(soonest) };
  return null;
}

/** Puts a just-answered word back among the waiting ones when its next step is soon; otherwise it is done for today. */
export function afterAnswer<T>(engine: Engine<T>, word: T, next: { due: number; state: number } | null, now: number): Engine<T> {
  const stepsAgain = next ? next.state === 1 || next.state === 3 : false;
  if (!next || !stepsAgain || next.due > now + LEARN_AHEAD_MS) return engine;
  return { ...engine, learning: [...engine.learning, { word, dueAt: next.due }] };
}

/** Words not yet answered in the session, by kind, for the three numbers over the card. */
export function remaining<T extends SrsWord>(engine: Engine<T>): Today {
  return {
    learning: engine.learning.length,
    reviews: engine.base.filter((w) => kindOf(w) === 'review').length,
    fresh: engine.base.filter((w) => kindOf(w) === 'new').length,
  };
}
