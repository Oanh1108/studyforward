import { describe, expect, it, vi } from 'vitest';
import { creditStudy } from './award-study.js';
import { dayKey } from './day.js';
import { User } from '../users/user.entity.js';
import { UserActivityLog } from '../users/user-activity-log.entity.js';

const learner = (over: object = {}) => ({ id: 1, totalHours: 0, todayMinutes: 0, xpPoints: 0, streakDays: 0, lastActiveDate: '', stars: 0, starMinutes: 0, ...over });
const logRepo = () => {
  let row: any = null;
  return { findOne: async () => row, create: (x: any) => x, save: async (x: any) => { row = x; return x; } };
};

describe('creditStudy', () => {
  it("the first study of a new day starts from zero, not from yesterday's minutes", async () => {
    const user = learner({ todayMinutes: 40, lastActiveDate: dayKey(Date.now() - 86400000), streakDays: 3 });
    const users = { findOne: async () => user, save: async (u: unknown) => u };
    await creditStudy(users as never, logRepo() as never, 1, { minutes: 5, xp: 10 });
    expect(user.todayMinutes).toBe(5);
    expect(user.streakDays).toBe(4);
    const again = await creditStudy(users as never, logRepo() as never, 1, { minutes: 2, xp: 0 });
    expect(again?.todayMinutes).toBe(7);
  });

  it('can credit study without stars, and adds nothing to the log for an empty credit', async () => {
    const user = learner();
    const logs = { findOne: vi.fn(async () => null), create: vi.fn(), save: vi.fn() };
    await creditStudy({ findOne: async () => user, save: async () => {} } as never, logs as never, 1, { minutes: 0, xp: 0, stars: false });
    expect(logs.save).not.toHaveBeenCalled();
    expect(user.streakDays).toBe(1);
    const star = learner();
    await creditStudy({ findOne: async () => star, save: async () => {} } as never, logRepo() as never, 1, { minutes: 20, xp: 0, stars: false });
    expect(star.stars).toBe(0);
  });

  it('reads and writes the account inside one transaction, with the row locked', async () => {
    const user = learner();
    const seen: Array<{ target: unknown; lock?: unknown }> = [];
    const manager = {
      transaction: async (work: (m: unknown) => Promise<unknown>) =>
        work({
          getRepository: (target: unknown) =>
            target === User
              ? { findOne: async (q: { lock?: unknown }) => (seen.push({ target, lock: q.lock }), user), save: async (u: unknown) => (seen.push({ target: 'save-user' }), u) }
              : target === UserActivityLog
                ? logRepo()
                : (undefined as never),
        }),
    };
    const users = { manager } as never;
    await creditStudy(users, logRepo() as never, 1, { minutes: 1, xp: 3 });
    expect(seen[0]).toEqual({ target: User, lock: { mode: 'pessimistic_write' } });
    expect(seen[1]).toEqual({ target: 'save-user' });
    expect(user.xpPoints).toBe(3);
  });

  it('returns null for an account that does not exist', async () => {
    expect(await creditStudy({ findOne: async () => null } as never, logRepo() as never, 9, { minutes: 1, xp: 1 })).toBeNull();
  });
});
