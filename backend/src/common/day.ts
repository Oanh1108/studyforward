/** Vietnam is 7 hours ahead of UTC all year round. */
const OFFSET_MS = 7 * 3600 * 1000;

/**
 * The calendar day of a moment for the learners, as "2026-12-08". The server's own clock runs on UTC, which would put
 * everything studied between midnight and 7 in the morning on the day before.
 */
export const dayKey = (at: number = Date.now()): string => new Date(at + OFFSET_MS).toISOString().slice(0, 10);

/** The seven days, Monday first, of the week that holds this day. */
export function weekOf(day: string): string[] {
  const noon = Date.parse(`${day}T12:00:00Z`);
  const sinceMonday = (new Date(noon).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => new Date(noon + (i - sinceMonday) * 86400000).toISOString().slice(0, 10));
}

/** The first moment of the learners' current calendar day, as a Date. */
export const startOfDay = (at: number = Date.now()): Date => new Date(`${dayKey(at)}T00:00:00+07:00`);
