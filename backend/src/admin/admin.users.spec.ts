import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { AdminService, escapeLike } from './admin.service.js';
import { ChangeUserRoleDto, CreateCurriculumWordDto, UpdateCurriculumWordDto } from './dto/admin.dto.js';
import { purgeUserData, USER_OWNED } from './user-data.js';
import { removeAllBoardPictures } from '../common/image-store.js';

// deleting an account clears its files; a test must never do that to the real uploads folder
vi.mock('../common/image-store.js', () => ({ removeStoredImage: vi.fn(async () => {}), removeAllBoardPictures: vi.fn(async () => {}) }));
import { User, UserRole } from '../users/user.entity.js';
import { AdminLog } from './admin-log.entity.js';

type Row = { id: number; role: UserRole; isLocked: boolean; email: string; name: string; avatar?: string; coverImage?: string };

/** A fake DataSource whose manager serves the given users and records what happens to them. */
function setup(users: Row[], opts: { failLog?: boolean } = {}) {
  const events: string[] = [];
  const logs: Array<Record<string, unknown>> = [];
  const userRepo = {
    find: async (q: { lock?: unknown }) => {
      events.push(q.lock ? 'lock-admins' : 'find');
      return users.filter((u) => u.role === UserRole.ADMIN);
    },
    findOne: async ({ where }: { where: { id: number } }) => users.find((u) => u.id === where.id) ?? null,
    save: async (u: Row) => u,
    remove: async (u: Row) => {
      events.push('remove-user');
      return u;
    },
  };
  const logRepo = {
    create: (x: Record<string, unknown>) => x,
    save: async (x: Record<string, unknown>) => {
      if (opts.failLog) throw new Error('log table down');
      logs.push(x);
    },
  };
  const manager = {
    getRepository: (e: unknown) => (e === User ? userRepo : e === AdminLog ? logRepo : (undefined as never)),
    find: async () => [],
    delete: async () => {
      events.push('purge');
      return { affected: 0 };
    },
  };
  const dataSource = { transaction: async (fn: (m: typeof manager) => unknown) => fn(manager) };
  const svc = Object.create(AdminService.prototype) as AdminService;
  Object.assign(svc, { dataSource, logRepo, logger: { error() {}, warn() {} } });
  return { svc, events, logs };
}

const admin = (id: number, locked = false): Row => ({ id, role: UserRole.ADMIN, isLocked: locked, email: `a${id}@x.vn`, name: `A${id}` });
const learner = (id: number): Row => ({ id, role: UserRole.USER, isLocked: false, email: `u${id}@x.vn`, name: `U${id}` });
const me = { id: 1, email: 'a1@x.vn', name: 'A1' };

describe('admin safety rules', () => {
  it('refuses to lock, demote or delete yourself', async () => {
    const { svc } = setup([admin(1), admin(2)]);
    await expect(svc.setUserLockStatus(me, 1, true)).rejects.toThrow(/tự khóa/);
    await expect(svc.changeUserRole(me, 1, UserRole.USER)).rejects.toThrow(/tự hạ quyền/);
    await expect(svc.deleteUser(me, 1)).rejects.toThrow(/tự xóa/);
  });

  it('keeps the last active admin', async () => {
    const { svc } = setup([admin(1), admin(2, true), learner(3)]);
    await expect(svc.setUserLockStatus(me, 1 + 1, true)).resolves.toBeDefined(); // already locked: no-op lock is fine
    const only = setup([admin(5), admin(6, true)]);
    const other = { id: 9, email: 'x', name: 'x' };
    await expect(only.svc.changeUserRole(other, 5, UserRole.USER)).rejects.toThrow(/cuối cùng/);
    await expect(only.svc.setUserLockStatus(other, 5, true)).rejects.toThrow(/cuối cùng/);
    await expect(only.svc.deleteUser(other, 5)).rejects.toThrow(/cuối cùng/);
  });

  it('locks the admin rows before it reads the target', async () => {
    const { svc, events } = setup([admin(1), admin(2)]);
    await svc.changeUserRole(me, 2, UserRole.USER);
    expect(events[0]).toBe('lock-admins');
  });

  it('writes the audit entry in the same transaction and aborts when it cannot', async () => {
    const ok = setup([admin(1), learner(2)]);
    await ok.svc.setUserLockStatus(me, 2, true);
    expect(ok.logs[0]).toMatchObject({ action: 'LOCK_USER', adminEmail: 'a1@x.vn' });

    const broken = setup([admin(1), learner(2)], { failLog: true });
    await expect(broken.svc.setUserLockStatus(me, 2, true)).rejects.toThrow('log table down');
  });

  it('deletes a user together with the data it owns', async () => {
    const { svc, events } = setup([admin(1), learner(2)]);
    await svc.deleteUser(me, 2);
    expect(events.indexOf('purge')).toBeGreaterThan(-1);
    expect(events.indexOf('purge')).toBeLessThan(events.indexOf('remove-user'));
    expect(removeAllBoardPictures).toHaveBeenCalledWith(2);
  });

  it('keeps the files when the account could not be deleted', async () => {
    vi.mocked(removeAllBoardPictures).mockClear();
    const { svc } = setup([admin(1), learner(2)], { failLog: true });
    await expect(svc.deleteUser(me, 2)).rejects.toThrow('log table down');
    expect(removeAllBoardPictures).not.toHaveBeenCalled();
  });
});

describe('purgeUserData', () => {
  it('clears every user-owned table for that user only', async () => {
    const calls: Array<{ target: unknown; where: Record<string, unknown> }> = [];
    const manager = {
      find: async () => [],
      delete: async (target: unknown, where: Record<string, unknown>) => {
        calls.push({ target, where });
      },
    };
    await purgeUserData(manager as never, 42);
    const owned = calls.filter((c) => 'userId' in c.where);
    // the list, plus the community reactions and messages the function clears itself
    expect(owned).toHaveLength(USER_OWNED.length + 2);
    expect(owned.every((c) => c.where.userId === 42)).toBe(true);
    // friendships, messages and their files name two accounts: both sides are cleared
    const sides = calls.filter((c) => !('userId' in c.where)).map((c) => Object.entries(c.where)[0]);
    expect(sides).toEqual([['requesterId', 42], ['addresseeId', 42], ['senderId', 42], ['recipientId', 42], ['senderId', 42], ['recipientId', 42]]);
  });
});

describe('input validation', () => {
  it('only accepts known roles', async () => {
    for (const role of ['foo', 'ADMIN', undefined, 1]) {
      expect((await validate(plainToInstance(ChangeUserRoleDto, { role }))).length).toBeGreaterThan(0);
    }
    expect(await validate(plainToInstance(ChangeUserRoleDto, { role: 'admin' }))).toHaveLength(0);
  });

  it('requires the three main fields on create and rejects blanks and non-strings on update', async () => {
    expect((await validate(plainToInstance(CreateCurriculumWordDto, { word: 'a' }))).length).toBeGreaterThan(0);
    expect(await validate(plainToInstance(CreateCurriculumWordDto, { word: 'a', meaning: 'b', topic: 'c' }))).toHaveLength(0);
    expect((await validate(plainToInstance(UpdateCurriculumWordDto, { word: '' }))).length).toBeGreaterThan(0);
    expect((await validate(plainToInstance(UpdateCurriculumWordDto, { word: 5 }))).length).toBeGreaterThan(0);
    expect(await validate(plainToInstance(UpdateCurriculumWordDto, { meaning: 'x' }))).toHaveLength(0);
  });
});

describe('escapeLike', () => {
  it('makes % _ and backslash literal', () => {
    expect(escapeLike('100%_a\\b')).toBe('100\\%\\_a\\\\b');
    expect(escapeLike('plain')).toBe('plain');
  });
});
