/** "dưới 1 phút", "5 phút", "1 giờ 05 phút", "2 ngày 3 giờ": a length of time for the admin's roster. */
export function formatSpan(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 1) return 'dưới 1 phút';
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest ? `${hours} giờ ${String(rest).padStart(2, '0')} phút` : `${hours} giờ`;
  }
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return restHours ? `${days} ngày ${restHours} giờ` : `${days} ngày`;
}

export interface SpanInput {
  status: 'studying' | 'online' | 'offline';
  sessionStartedAt: string;
  lastSeenAt: string;
}

/** What to show for one person at `now`: how long they have been here, or how long they have been gone. */
export function spans(entry: SpanInput, now: number): { here: string | null; gone: string | null; lastVisit: string | null } {
  const started = Date.parse(entry.sessionStartedAt);
  const seen = Date.parse(entry.lastSeenAt);
  if (entry.status !== 'offline') return { here: formatSpan(now - started), gone: null, lastVisit: null };
  return { here: null, gone: formatSpan(now - seen), lastVisit: formatSpan(seen - started) };
}

const VIETNAM_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;

/** Midnight in Vietnam (UTC+7) of the day that holds `at`, in epoch milliseconds. */
export function startOfVietnamDayMs(at: number): number {
  const local = at + VIETNAM_OFFSET_MS;
  return local - (((local % DAY_MS) + DAY_MS) % DAY_MS) - VIETNAM_OFFSET_MS;
}
