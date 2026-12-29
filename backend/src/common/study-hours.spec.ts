import { describe, expect, it } from 'vitest';
import { addStudyMinutes, shownHours } from './study-hours.js';
import { UsersService } from '../users/users.service.js';
import { awardStudy } from './award-study.js';

const learner = () => ({ id: 1, totalHours: 0, todayMinutes: 0, xpPoints: 0, streakDays: 0, lastActiveDate: '' });
const logRepo = () => {
  let row: any = null;
  return { findOne: async () => row, create: (x: any) => x, save: async (x: any) => { row = x; } };
};

describe('study hours', () => {
  it('adds up single minutes without losing or inflating them', () => {
    let total = 0;
    for (let i = 0; i < 600; i++) total = addStudyMinutes(total, 1);
    expect(total).toBe(10);
    expect(addStudyMinutes(1.2, 1)).toBe(73 / 60);
    expect(addStudyMinutes(null, 90)).toBe(1.5);
  });

  it('shows one decimal without rounding up', () => {
    expect(shownHours(299 / 60)).toBe(4.9);
    expect(shownHours(300 / 60)).toBe(5);
    expect(shownHours(undefined)).toBe(0);
  });

  it('counts sixty one-minute reports from practice as one hour', async () => {
    const user = learner();
    const service = Object.create(UsersService.prototype) as any;
    Object.assign(service, { repo: { findOne: async () => user, save: async () => {} }, activityRepo: logRepo(), findById: async () => user });
    let answer: any;
    for (let i = 0; i < 60; i++) answer = await service.logActivity(1, 1, 2);
    expect(user.totalHours).toBe(1);
    expect(answer.totalHours).toBe(1);
  });

  it('counts sixty awarded minutes as one hour', async () => {
    const user = learner();
    const users = { findOne: async () => user, save: async () => {} };
    const logs = logRepo();
    for (let i = 0; i < 60; i++) await awardStudy(users as never, logs as never, 1, 1);
    expect(user.totalHours).toBe(1);
  });
});
