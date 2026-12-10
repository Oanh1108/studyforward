import { describe, expect, it } from 'vitest';
import { PresenceService } from './presence.service.js';

type Row = { userId: number; studying: boolean; lastSeenAt: Date; sessionStartedAt: Date | null };

/** Stands in for the table; understands the "at or after" filter the service uses. */
function table() {
  const rows = new Map<number, Row>();
  const since = (w: any) => w.lastSeenAt.value as Date;
  return {
    rows,
    findOne: async ({ where }: any) => rows.get(where.userId) ?? null,
    upsert: async (row: Row) => void rows.set(row.userId, row),
    find: async ({ where }: any) =>
      [...rows.values()].filter((r) => r.lastSeenAt >= since(where)).sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime()),
  };
}

describe('PresenceService', () => {
  const noon = new Date('2026-12-08T05:00:00Z'); // 12:00 in Vietnam
  const minutes = (n: number) => new Date(noon.getTime() + n * 60_000);

  it('keeps the visit start while check-ins keep coming and restarts it after a gap', async () => {
    const t = table();
    const service = new PresenceService(t as any);
    await service.touch(1, false, noon);
    await service.touch(1, false, minutes(1));
    await service.touch(1, false, minutes(2));
    expect(t.rows.get(1)!.sessionStartedAt).toEqual(noon);
    await service.touch(1, false, minutes(30)); // away for 28 minutes
    expect(t.rows.get(1)!.sessionStartedAt).toEqual(minutes(30));
  });

  it('adopts the last seen time as the start for a row saved before visits were tracked', async () => {
    const t = table();
    t.rows.set(1, { userId: 1, studying: false, lastSeenAt: noon, sessionStartedAt: null });
    await new PresenceService(t as any).touch(1, false, minutes(1));
    expect(t.rows.get(1)!.sessionStartedAt).toEqual(noon);
  });

  it('lists online people first with their status, and leaves out deleted accounts', async () => {
    const t = table();
    const users = [
      { id: 1, name: 'An', email: 'an@x.vn', role: 'user' },
      { id: 2, name: 'Bình', email: 'b@x.vn', role: 'user' },
      { id: 3, name: 'Chi', email: 'c@x.vn', role: 'admin' },
    ];
    const service = new PresenceService(
      t as any,
      { find: async () => users } as any,
      { find: async () => [{ userId: 1, minutes: 25 }] } as any,
    );
    await service.touch(1, false, minutes(-60)); // left an hour ago
    await service.touch(2, true, minutes(-1));
    await service.touch(3, false, minutes(-1));
    await service.touch(4, false, minutes(-1)); // account deleted
    await service.touch(1, false, minutes(-60)); // (same row, still old)

    const { entries } = await service.roster(noon);
    expect(entries.map((e) => [e.userId, e.status])).toEqual([
      [2, 'studying'],
      [3, 'online'],
      [1, 'offline'],
    ]);
    expect(entries.find((e) => e.userId === 1)).toMatchObject({ studyMinutesToday: 25 });
    expect(entries.find((e) => e.userId === 2)!.sessionStartedAt).toBe(minutes(-1).toISOString());
  });
});
