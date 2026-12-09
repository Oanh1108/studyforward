import { describe, expect, it } from 'vitest';
import { jwtSecret } from './jwt-secret.js';

describe('jwtSecret', () => {
  it('uses the configured key', () => {
    expect(jwtSecret({ JWT_SECRET: ' abc ', NODE_ENV: 'production' } as never)).toBe('abc');
  });
  it('refuses to start in production without one', () => {
    expect(() => jwtSecret({ NODE_ENV: 'production' } as never)).toThrow(/JWT_SECRET/);
    expect(() => jwtSecret({ JWT_SECRET: '  ', NODE_ENV: 'production' } as never)).toThrow(/JWT_SECRET/);
  });
  it('lets development run without one', () => {
    expect(jwtSecret({} as never)).toMatch(/\S/);
  });
});
