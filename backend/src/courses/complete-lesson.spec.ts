import { describe, it, expect, vi } from 'vitest';
import { CoursesService } from './courses.service.js';

/** A service whose repositories keep their rows in memory. */
function setup(progress: Record<string, unknown> | null) {
  const user: Record<string, any> = { id: 1, xpPoints: 0, todayMinutes: 0, totalHours: 0, streakDays: 0, lastActiveDate: '', stars: 0 };
  const activity: Record<string, any>[] = [];
  const progressRepo = {
    findOne: vi.fn(async () => progress),
    create: vi.fn((x) => x),
    save: vi.fn(async (x) => x),
  };
  const service = new CoursesService(
    { findOne: async () => ({ id: 'l1', durationMin: 12, xpReward: 30 }) } as never,
    progressRepo as never,
    { findOne: async () => user, save: async (u: unknown) => u } as never,
    {
      findOne: async () => activity[0] ?? null,
      create: (x: Record<string, any>) => x,
      save: async (x: Record<string, any>) => {
        if (!activity.includes(x)) activity.push(x);
        return x;
      },
    } as never,
  );
  return { service, user, activity };
}

describe('completeLesson', () => {
  it('credits XP and study time the first time a lesson is finished', async () => {
    const { service, user, activity } = setup(null);
    const res = await service.completeLesson(1, 'l1');
    expect(res.isFirstTimeCompleted).toBe(true);
    expect(user.xpPoints).toBe(30);
    expect(user.todayMinutes).toBe(12);
    expect(activity[0]).toMatchObject({ minutes: 12, xpEarned: 30 });
  });

  it('finishing a lesson again takes no study time and no XP, so it cannot fill the daily goal', async () => {
    const { service, user, activity } = setup({ userId: 1, lessonId: 'l1', status: 'completed', score: 100, stars: 3, progress: 100, completedAt: new Date() });
    const res = await service.completeLesson(1, 'l1');
    expect(res.isFirstTimeCompleted).toBe(false);
    expect(user.xpPoints).toBe(0);
    expect(user.todayMinutes).toBe(0);
    expect(user.totalHours).toBe(0);
    expect(activity).toHaveLength(0);
  });

  it('keeps the reported score and stars within range', async () => {
    const row: Record<string, any> = { userId: 1, lessonId: 'l1', status: 'in_progress', score: 0, stars: 0, progress: 50 };
    const { service } = setup(row);
    await service.completeLesson(1, 'l1', 99999, 77);
    expect(row.score).toBe(100);
    expect(row.stars).toBe(3);
  });
});
