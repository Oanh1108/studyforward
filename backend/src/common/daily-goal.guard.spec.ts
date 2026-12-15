import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { DailyGoalGuard } from './daily-goal.guard.js';
import { UsersService } from '../users/users.service.js';
import { dayKey } from './day.js';

const context = (user: unknown) => ({ switchToHttp: () => ({ getRequest: () => ({ user }) }) }) as ExecutionContext;
const guard = (reached: boolean) => new DailyGoalGuard({ reachedDailyGoal: vi.fn().mockResolvedValue(reached) } as never);

/** The real rule, over a user row and today's log. */
const reached = (user: object | null, log: object | null) =>
  UsersService.prototype.reachedDailyGoal.call(
    { repo: { findOne: vi.fn().mockResolvedValue(user) }, activityRepo: { findOne: vi.fn().mockResolvedValue(log) } } as never,
    7,
  );

describe('daily goal guard', () => {
  it('lets through who has done the goal, and admins', async () => {
    await expect(guard(true).canActivate(context({ id: 7, role: 'user' }))).resolves.toBe(true);
    await expect(guard(false).canActivate(context({ id: 7, role: 'admin' }))).resolves.toBe(true);
    await expect(guard(false).canActivate(context({ id: 7, role: 'user' }))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('counts today minutes the way the statistics do', async () => {
    expect(await reached({ dailyGoalMinutes: 25 }, { minutes: 25 })).toBe(true);
    expect(await reached({ dailyGoalMinutes: 25 }, { minutes: 24 })).toBe(false);
    expect(await reached({ dailyGoalMinutes: 25, lastActiveDate: dayKey(), todayMinutes: 30 }, null)).toBe(true);
    // yesterday's minutes still sit on the account until something is studied today
    expect(await reached({ dailyGoalMinutes: 25, lastActiveDate: '2000-01-01', todayMinutes: 90 }, null)).toBe(false);
    expect(await reached(null, null)).toBe(false);
  });
});
