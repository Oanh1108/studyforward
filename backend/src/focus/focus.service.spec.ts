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
