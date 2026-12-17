import { describe, expect, it, vi } from 'vitest';
import { FocusService } from './focus.service.js';

const make = () => {
  const repo = { create: vi.fn((v: object) => v), save: vi.fn(async (v: object) => v) };
  const users = { logActivity: vi.fn() };
  return { repo, users, service: new FocusService(repo as never, users as never) };
};

describe('FocusService.createSession', () => {
  it('never takes an id or an owner from the request', async () => {
    const { service } = make();
    const saved = await service.createSession(7, { id: 1, userId: 2, departure: 'Hà Nội', destination: 'Tokyo', targetMinutes: 25, actualMinutes: 25, status: 'completed' } as never);
    expect(saved).not.toHaveProperty('id');
    expect(saved).toMatchObject({ userId: 7 });
  });

  it('counts the minutes flown as study time, no more than were planned', async () => {
    const { service, users } = make();
    await service.createSession(7, { targetMinutes: 25, actualMinutes: 9999, status: 'completed' } as never);
    expect(users.logActivity).toHaveBeenCalledWith(7, 25);
  });

  it('records nothing for a flight left before the first minute', async () => {
    const { service, users } = make();
    await service.createSession(7, { targetMinutes: 25, actualMinutes: 0, status: 'aborted' } as never);
    expect(users.logActivity).not.toHaveBeenCalled();
  });

  it('keeps the place studied in, and treats anything unknown as a flight', async () => {
    const { service } = make();
    for (const mode of ['flight', 'train', 'cafe', 'library']) {
      expect(await service.createSession(7, { mode, targetMinutes: 25, actualMinutes: 5, status: 'completed' } as never)).toMatchObject({ mode });
    }
    for (const mode of ['spaceship', '', undefined, 3, { $ne: 1 }]) {
      expect(await service.createSession(7, { mode, targetMinutes: 25, actualMinutes: 5, status: 'completed' } as never)).toMatchObject({ mode: 'flight' });
    }
  });

  it('counts minutes in any place the same way', async () => {
    const { service, users } = make();
    await service.createSession(7, { mode: 'cafe', targetMinutes: 45, actualMinutes: 30, status: 'aborted' } as never);
    expect(users.logActivity).toHaveBeenCalledWith(7, 30);
  });
});

describe('FocusService.boardCabin', () => {
  const join = (service: FocusService, id: number, data: object) => service.boardCabin({ id, name: `u${id}` }, data, 1000).passenger;

  it('lets a second learner in on the next free seat when the one asked for is taken', () => {
    const { service } = make();
    expect(join(service, 1, { mode: 'train', seat: 'T1A' }).seat).toBe('T1A');
    expect(join(service, 2, { mode: 'train', seat: 'T1A' }).seat).toBe('T1B');
    expect(service.getCabin(1, 'train', 1000)).toHaveLength(2);
  });

  it('gives a seat when none is asked for, keeps it, and never turns anyone away from a full place', () => {
    const { service } = make();
    expect(join(service, 1, { mode: 'free' }).seat).toBe('F01');
    expect(join(service, 2, { mode: 'free' }).seat).toBe('F02');
    expect(join(service, 2, { mode: 'free' }).seat).toBe('F02');
    for (let id = 3; id <= 20; id++) join(service, id, { mode: 'free' });
    expect(service.getCabin(1, 'free', 1000)).toHaveLength(20);
    expect(join(service, 20, { mode: 'free' }).seat).toBe('');
  });

  it('remembers that a learner is paused and how long they had studied', () => {
    const { service } = make();
    expect(join(service, 1, { mode: 'cafe', paused: true, elapsedMs: 120_000 })).toMatchObject({ paused: true, elapsedMs: 120_000 });
  });
});

describe('FocusService.getToday', () => {
  it('adds up what was studied since the given moment, counting each learner once', async () => {
    const { service, repo } = make();
    const now = Date.UTC(2026, 0, 2, 12);
    const at = (hoursAgo: number) => new Date(now - hoursAgo * 3_600_000);
    Object.assign(repo, {
      find: vi.fn(async () => [
        { userId: 1, actualMinutes: 25, createdAt: at(1) },
        { userId: 1, actualMinutes: 15, createdAt: at(2) },
        { userId: 2, actualMinutes: 30, createdAt: at(3) },
        { userId: 3, actualMinutes: 0, createdAt: at(1) },
        { userId: 4, actualMinutes: 60, createdAt: at(20) },
      ]),
    });
    expect(await service.getToday(String(now - 12 * 3_600_000), now)).toEqual({ learners: 2, minutes: 70 });
  });
});

describe('FocusService camera', () => {
  const still = 'data:image/jpeg;base64,AAAA';
  const inRoom = (extra: object = {}) => {
    const { service } = make();
    service.boardCabin({ id: 1 }, { mode: 'cafe', ...extra }, 1000);
    return service;
  };

  it('shows the picture of a learner who is studying, and only while it is fresh', () => {
    const service = inRoom();
    service.putFrame(1, still, 1000);
    expect(service.getFrames(false, 2000)).toEqual([{ userId: 1, frame: still, ageMs: 1000 }]);
    expect(service.getFrames(false, 40_000)).toEqual([]);
  });

  it('takes nothing from outside the room, from a paused learner, or that is not a small JPEG', () => {
    expect(() => make().service.putFrame(9, still)).toThrow();
    expect(() => inRoom({ paused: true }).putFrame(1, still, 1000)).toThrow();
    for (const bad of [undefined, 'https://x.test/a.jpg', 'data:image/svg+xml;base64,AAAA', 'data:image/jpeg;base64,"><img>', 'data:image/jpeg;base64,' + 'A'.repeat(310_000)]) {
      expect(() => inRoom().putFrame(1, bad, 1000)).toThrow();
    }
  });

  it('drops the picture on pause and on leaving', () => {
    const service = inRoom();
    service.putFrame(1, still, 1000);
    service.boardCabin({ id: 1 }, { mode: 'cafe', paused: true }, 1500);
    expect(service.getFrames(false, 1500)).toEqual([]);
    service.boardCabin({ id: 1 }, { mode: 'cafe' }, 2000);
    service.putFrame(1, still, 2000);
    service.leaveCabin(1);
    expect(service.getFrames(false, 2000)).toEqual([]);
  });

  it('counts each reporter once, tells admins only, and an admin can switch a camera off for good', () => {
    const service = inRoom();
    service.putFrame(1, still, 1000);
    for (const reporter of [2, 2, 3, 1]) service.reportCamera(reporter, 1);
    expect(service.getFrames(true, 1000)).toEqual([{ userId: 1, frame: still, ageMs: 0, reports: 2 }]);
    service.blockCamera(1);
    expect(service.getFrames(true, 1000)).toEqual([]);
    expect(() => service.putFrame(1, still, 1000)).toThrow();
  });
});
