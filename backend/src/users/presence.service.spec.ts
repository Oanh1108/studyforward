import { describe, expect, it } from 'vitest';
import { PresenceService, startOfVietnamDay } from './presence.service.js';

/** Stands in for the table; understands the "at or after" filter the service uses. */
function table() {
  const rows = new Map<number, { userId: number; studying: boolean; lastSeenAt: Date }>();
  return {
    upsert: async (row: { userId: number; studying: boolean; lastSeenAt: Date }) => void rows.set(row.userId, row),
    count: async ({ where }: any) =>
      [...rows.values()].filter((r) => r.lastSeenAt >= where.lastSeenAt.value && (where.studying === undefined || r.studying === where.studying)).length,
  };
}

describe('PresenceService', () => {
  const noon = new Date('2026-12-08T05:00:00Z'); // 12:00 in Vietnam
  const minutes = (n: number) => new Date(noon.getTime() + n * 60_000);

  it('counts each user once, drops the ones who left, and keeps them in today', async () => {
    const service = new PresenceService(table() as any);
    await service.checkIn(1, true, noon);
    await service.checkIn(1, true, noon);
    expect(await service.checkIn(2, false, noon)).toEqual({ online: 2, studying: 1, today: 2 });
    expect(await service.checkIn(2, false, minutes(10))).toEqual({ online: 1, studying: 0, today: 2 });
  });

  it('starts the day at midnight in Vietnam', () => {
    expect(startOfVietnamDay(noon).toISOString()).toBe('2026-12-07T17:00:00.000Z');
    expect(startOfVietnamDay(new Date('2026-12-07T17:00:00Z')).toISOString()).toBe('2026-12-07T17:00:00.000Z');
  });
});
