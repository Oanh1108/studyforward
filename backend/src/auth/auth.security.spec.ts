import { describe, expect, it, vi } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';
import { JwtStrategy } from './jwt.strategy.js';

const jwt = new JwtService({ secret: 'test-secret' });

function setup(user: Record<string, any> | null, opts: { claim?: number } = {}) {
  const users = {
    findByEmail: vi.fn(async () => user),
    findById: vi.fn(async () => user),
    updatePasswordDirect: vi.fn(async () => {
      if (user) user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    }),
  };
  const tokens = {
    findOne: vi.fn(async () => ({ id: 5, userId: 1, token: 't', used: false, expiresAt: new Date(Date.now() + 60000) })),
    update: vi.fn(async () => ({ affected: opts.claim ?? 1 })),
  };
  const service = new AuthService(users as never, jwt, tokens as never);
  return { service, users, tokens };
}

const hashed = bcrypt.hashSync('right-password', 4);

describe('login failures', () => {
  it('say the same thing whether the account is missing, has no password, or the password is wrong', async () => {
    const messages: string[] = [];
    for (const user of [null, { id: 1, email: 'a@b.c', password: undefined }, { id: 1, email: 'a@b.c', password: hashed }]) {
      const { service } = setup(user as never);
      await service.login({ email: 'a@b.c', password: 'wrong' } as never).catch((e) => messages.push(e.message));
    }
    expect(messages).toHaveLength(3);
    expect(new Set(messages).size).toBe(1);
  });

  it('blocks an address after five wrong tries, and keeps the list of tracked addresses bounded', async () => {
    const { service } = setup(null);
    for (let i = 0; i < 5; i++) await service.login({ email: 'x@y.z', password: 'p' } as never).catch(() => {});
    await expect(service.login({ email: 'x@y.z', password: 'p' } as never)).rejects.toThrow(/quá nhiều lần/);
    const bounded = service as unknown as { failedAttempts: Map<string, unknown>; MAX_TRACKED_EMAILS: number };
    for (let i = 0; i < bounded.MAX_TRACKED_EMAILS + 50; i++) await service.login({ email: `u${i}@y.z`, password: 'p' } as never).catch(() => {});
    expect(bounded.failedAttempts.size).toBeLessThanOrEqual(bounded.MAX_TRACKED_EMAILS);
  });
});

describe('password reset', () => {
  it('only the request that really uses the link up sets the password', async () => {
    const lost = setup({ id: 1, email: 'a@b.c', tokenVersion: 0 }, { claim: 0 });
    await expect(lost.service.resetPassword({ token: 't', newPassword: 'new-pass-1' } as never)).rejects.toThrow(/đã được sử dụng/);
    expect(lost.users.updatePasswordDirect).not.toHaveBeenCalled();
    const won = setup({ id: 1, email: 'a@b.c', tokenVersion: 0 });
    await won.service.resetPassword({ token: 't', newPassword: 'new-pass-1' } as never);
    expect(won.users.updatePasswordDirect).toHaveBeenCalledTimes(1);
  });
});

describe('signing out everywhere on a password change', () => {
  const strategyFor = (user: Record<string, any>) => new JwtStrategy({ findById: async () => user } as never);

  it('a token signed before the change stops working, one signed after works', async () => {
    const user: Record<string, any> = { id: 1, email: 'a@b.c', password: hashed, currentPassword: undefined, tokenVersion: 0 };
    const { service } = setup(user);
    const login = await service.login({ email: 'a@b.c', password: 'right-password' } as never);
    const old = jwt.decode(login.accessToken) as { sub: number; email: string; tv: number };
    const strategy = strategyFor(user);
    await expect(strategy.validate(old)).resolves.toMatchObject({ id: 1 });

    const changed = await service.changePassword(1, { currentPassword: 'right-password', newPassword: 'another-pass-2' } as never);
    await expect(strategy.validate(old)).rejects.toThrow();
    const fresh = jwt.decode(changed.accessToken as string) as { sub: number; email: string; tv: number };
    const result = await strategy.validate(fresh);
    expect(result).toMatchObject({ id: 1 });
    expect(result).not.toHaveProperty('password');
    expect(result).not.toHaveProperty('tokenVersion');
  });

  it('tokens issued before versions existed carry no version and count as version 0', async () => {
    const user = { id: 1, email: 'a@b.c', tokenVersion: 0 };
    await expect(strategyFor(user).validate({ sub: 1, email: 'a@b.c' })).resolves.toMatchObject({ id: 1 });
  });
});
