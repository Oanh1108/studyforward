import { afterEach, describe, expect, it, vi } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import { callEnabled, joinPass } from './livekit.js';

describe('call passes', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is off without keys', async () => {
    vi.stubEnv('LIVEKIT_URL', '');
    expect(callEnabled()).toBe(false);
    expect(await joinPass(1, 2, 'An')).toBeNull();
  });

  it('signs a short pass into that one group only', async () => {
    vi.stubEnv('LIVEKIT_URL', 'wss://call.example.test');
    vi.stubEnv('LIVEKIT_API_KEY', 'key1');
    vi.stubEnv('LIVEKIT_API_SECRET', 'a-test-secret-that-is-long-enough-000');
    const pass = (await joinPass(7, 2, 'An'))!;
    const claims = await new JwtService().verifyAsync(pass.token, { secret: 'a-test-secret-that-is-long-enough-000', algorithms: ['HS256'] });
    expect(claims).toMatchObject({ iss: 'key1', sub: '2', name: 'An', video: { roomJoin: true, room: 'study-group-7' } });
    expect(claims.video.roomAdmin).toBeUndefined();
    expect(claims.exp - claims.iat).toBe(300);
  });
});
