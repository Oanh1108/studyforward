/** Which words are due, and what a review session contains. */

export interface SrsWord {
  id: number;
  folderId?: number | null;
  listName?: string;
  status?: string;
  lastReviewedAt?: string | null;
  nextReviewAt?: string | null;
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
