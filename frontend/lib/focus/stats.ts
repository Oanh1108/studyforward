import type { FocusMode } from './modes.ts';

export interface SessionRow {
  mode?: string | null;
  actualMinutes: number;
  createdAt: string;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** Minutes studied today (the device's day), in any place. */
export function todayMinutes(rows: SessionRow[], now: Date): number {
  const today = dayKey(now);
  return rows.reduce((sum, r) => (dayKey(new Date(r.createdAt)) === today ? sum + Math.max(0, r.actualMinutes) : sum), 0);
}

/**
 * Days in a row with at least one minute studied. Today may still be empty: the streak is kept until the day ends,
 * so it counts back from yesterday in that case.
 */
export function streakDays(rows: SessionRow[], now: Date): number {
  const days = new Set(rows.filter((r) => r.actualMinutes > 0).map((r) => dayKey(new Date(r.createdAt))));
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(cursor))) {
    n++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return n;
}

/** Total minutes per place; rows from before the places existed are flights. */
export function minutesByMode(rows: SessionRow[]): Record<FocusMode, number> {
  const out: Record<FocusMode, number> = { flight: 0, train: 0, cafe: 0, library: 0, free: 0 };
  for (const r of rows) {
    const mode = (r.mode as FocusMode) in out ? (r.mode as FocusMode) : 'flight';
    out[mode] += Math.max(0, r.actualMinutes);
  }
  return out;
}
