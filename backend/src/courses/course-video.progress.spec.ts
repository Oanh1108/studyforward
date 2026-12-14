import { describe, expect, it, vi } from 'vitest';
import { CourseVideoService } from './course-video.service.js';

// video 3 belongs to "Test A", granted to user 7; it lasts 600s once someone has set that
function setup(durationSeconds: number | null = 600) {
  const videos = { findOne: vi.fn(async () => ({ id: 3, testName: 'Test A', durationSeconds })), update: vi.fn() };
  const watches = { upsert: vi.fn(), delete: vi.fn() };
  const access = { find: vi.fn(async ({ where }: any) => (where.some((w: any) => w.userId === 7) ? [{ testName: 'Test A' }] : [])) };
  const progress = { upsert: vi.fn(), delete: vi.fn() };
  const service = new CourseVideoService(videos as never, watches as never, access as never, progress as never);
  return { service, videos, watches, progress };
}

describe('saving where a learner is', () => {
  it('keeps the place', async () => {
    const { service, progress, watches } = setup();
    await expect(service.saveProgress(7, 3, { positionSeconds: 120 })).resolves.toEqual({ watched: false });
    expect(progress.upsert).toHaveBeenCalledWith({ userId: 7, videoId: 3, positionSeconds: 120, durationSeconds: 600 }, ['userId', 'videoId']);
    expect(watches.upsert).not.toHaveBeenCalled();
  });

  it('counts the last five percent as watched and forgets the place', async () => {
    const { service, progress, watches } = setup();
    await expect(service.saveProgress(7, 3, { positionSeconds: 571 })).resolves.toEqual({ watched: true });
    expect(watches.upsert).toHaveBeenCalled();
    expect(progress.delete).toHaveBeenCalledWith({ userId: 7, videoId: 3 });
    expect(progress.upsert).not.toHaveBeenCalled();
  });

  it('does not keep a few seconds', async () => {
    const { service, progress } = setup();
    await service.saveProgress(7, 3, { positionSeconds: 3 });
    expect(progress.upsert).not.toHaveBeenCalled();
  });

  it('lets only an admin set the length everyone sees', async () => {
    const learner = setup(null);
    await learner.service.saveProgress(7, 3, { positionSeconds: 60, durationSeconds: 61 }, false);
    expect(learner.videos.update).not.toHaveBeenCalled();
    const admin = setup(null);
    await admin.service.saveProgress(1, 3, { positionSeconds: 0, durationSeconds: 900 }, true);
    expect(admin.videos.update).toHaveBeenCalledWith(3, { durationSeconds: 900 });
  });

  it('refuses a video the account was not granted', async () => {
    const { service, progress, watches } = setup();
    await expect(service.saveProgress(8, 3, { positionSeconds: 120 })).rejects.toMatchObject({ status: 404 });
    expect(progress.upsert).not.toHaveBeenCalled();
    expect(watches.upsert).not.toHaveBeenCalled();
  });
});
