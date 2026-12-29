import { describe, expect, it } from 'vitest';
import { awardStudy } from '../common/award-study.js';
import { dayKey } from '../common/day.js';
import { UsersService } from '../users/users.service.js';
import { MINUTES_PER_STAR, STREAK_BONUS_STARS } from './companion.logic.js';

const learner = (over: object = {}) => ({ id: 1, totalHours: 0, todayMinutes: 0, xpPoints: 0, streakDays: 0, lastActiveDate: '', stars: 0, starMinutes: 0, ...over });
const logRepo = () => {
  let row: any = null;
  return { findOne: async () => row, create: (x: any) => x, save: async (x: any) => { row = x; } };
};
const usersService = (user: object) => {
  const service = Object.create(UsersService.prototype) as any;
  Object.assign(service, { repo: { findOne: async () => user, save: async () => {} }, activityRepo: logRepo(), findById: async () => user });
  return service;
};

describe('stars from studying', () => {
  it('awardStudy: one star for every few minutes of practice', async () => {
    const user = learner();
    const users = { findOne: async () => user, save: async () => {} };
    const logs = logRepo();
    for (let i = 0; i < MINUTES_PER_STAR * 3; i++) await awardStudy(users as never, logs as never, 1, 1);
    expect(user.stars).toBe(3);
    expect(user.starMinutes).toBe(0);
    expect(user.xpPoints).toBe(MINUTES_PER_STAR * 3); // stars are separate: XP is untouched
  });

  it('logActivity: the minutes reported by the browser add up the same way', async () => {
    const user = learner();
    const service = usersService(user);
    for (let i = 0; i < MINUTES_PER_STAR; i++) await service.logActivity(1, 1, 0);
    expect(user.stars).toBe(1);
    await service.logActivity(1, 2, 0);
    expect(user.stars).toBe(1);
    expect(user.starMinutes).toBe(2);
  });

  it('gives the streak bonus on the first study of a day, once', async () => {
    const yesterday = dayKey(Date.now() - 86400000);
    const user = learner({ streakDays: 2, lastActiveDate: yesterday }); // today makes it 3
    const service = usersService(user);
    await service.logActivity(1, 1, 0);
    expect(user.streakDays).toBe(3);
    expect(user.stars).toBe(STREAK_BONUS_STARS);
    await service.logActivity(1, 1, 0);
    expect(user.stars).toBe(STREAK_BONUS_STARS); // the second minute of the same day gets no bonus
  });

  it('gives no bonus to someone who has just started', async () => {
    const user = learner();
    await usersService(user).logActivity(1, 1, 0);
    expect(user.stars).toBe(0);
  });

  it('does not touch an account created before stars existed', async () => {
    const user = learner({ stars: undefined, starMinutes: undefined });
    await usersService(user).logActivity(1, MINUTES_PER_STAR, 0);
    expect(user.stars).toBe(1);
  });
});
