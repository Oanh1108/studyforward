/** Pure helpers for the shared study room: who is studying, grouped by place, with how long they have been at it. */
export interface RoomLearner {
  userId: number;
  mode?: string;
  startedAt: number;
  targetMinutes: number;
  paused?: boolean;
  elapsedMs?: number;
}

/** The moment a learner's time is counted up to: now, or where they paused. */
export const countedTo = (l: { startedAt: number; paused?: boolean; elapsedMs?: number }, now: number) =>
  l.paused ? l.startedAt + (l.elapsedMs ?? 0) : now;

/** Whole minutes since `startedAt`, never negative. */
export function minutesSince(startedAt: number, now: number): number {
  return Math.max(0, Math.floor((now - startedAt) / 60000));
}

/** "12 phút", "1 giờ 05 phút". */
export function formatStudied(minutes: number): string {
  if (minutes < 60) return `${minutes} phút`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} giờ` : `${h} giờ ${String(m).padStart(2, '0')} phút`;
}

/** Groups learners by place, the busiest place first; a learner with no known place counts as the flight. */
export function groupByMode<T extends RoomLearner>(learners: T[]): { mode: string; learners: T[] }[] {
  const map = new Map<string, T[]>();
  for (const l of learners) {
    const key = l.mode ?? 'flight';
    map.set(key, [...(map.get(key) ?? []), l]);
  }
  return [...map.entries()]
    .map(([mode, list]) => ({ mode, learners: [...list].sort((a, b) => a.startedAt - b.startedAt) }))
    .sort((a, b) => b.learners.length - a.learners.length || a.mode.localeCompare(b.mode));
}

/** How far along the learner's own target they are, 0 to 1. */
export function progressOf(startedAt: number, targetMinutes: number, now: number): number {
  if (targetMinutes <= 0) return 0;
  return Math.min(1, minutesSince(startedAt, now) / targetMinutes);
}

/** Total minutes the whole room has studied so far. */
export function totalMinutes(learners: { startedAt: number; paused?: boolean; elapsedMs?: number }[], now: number): number {
  return learners.reduce((sum, l) => sum + minutesSince(l.startedAt, countedTo(l, now)), 0);
}
