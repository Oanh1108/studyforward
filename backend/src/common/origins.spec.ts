import { describe, expect, it } from 'vitest';
import { allowedOrigins, csrfBlocked } from './origins.js';
import { authCookieOptions } from '../auth/cookie.js';

const env = { NODE_ENV: 'production', FRONTEND_URL: 'https://app.example.com/', ALLOWED_ORIGINS: 'https://b.example.com' };
const req = (over: Record<string, string>, method = 'POST') => ({ method, headers: { cookie: 'accessToken=abc', ...over } });

describe('csrfBlocked', () => {
  it('lets a change from the site through, and blocks one from another site', () => {
    expect(csrfBlocked(req({ origin: 'https://app.example.com' }), env)).toBe(false);
    expect(csrfBlocked(req({ origin: 'https://b.example.com' }), env)).toBe(false);
    expect(csrfBlocked(req({ origin: 'https://evil.example' }), env)).toBe(true);
  });

  it('judges by the referer when there is no origin, and blocks a cookie-only change with neither', () => {
    expect(csrfBlocked(req({ referer: 'https://app.example.com/dashboard' }), env)).toBe(false);
    expect(csrfBlocked(req({ referer: 'https://evil.example/x' }), env)).toBe(true);
    expect(csrfBlocked(req({}), env)).toBe(true);
  });

  it('leaves alone reads, requests with an Authorization header, and requests without the cookie', () => {
    expect(csrfBlocked(req({ origin: 'https://evil.example' }, 'GET'), env)).toBe(false);
    expect(csrfBlocked(req({ origin: 'https://evil.example', authorization: 'Bearer x' }), env)).toBe(false);
    expect(csrfBlocked({ method: 'POST', headers: { origin: 'https://evil.example' } }, env)).toBe(false);
  });

  it('does not lock everybody out in production when no address is configured', () => {
    expect(csrfBlocked(req({ origin: 'https://anything.example' }), { NODE_ENV: 'production' })).toBe(false);
  });
});

describe('allowedOrigins', () => {
  it('trims trailing slashes, and adds localhost only outside production', () => {
    expect(allowedOrigins(env)).toEqual(['https://app.example.com', 'https://b.example.com']);
    expect(allowedOrigins({ NODE_ENV: 'development' })).toContain('http://localhost:3000');
  });
});

describe('authCookieOptions', () => {
  it('is lax and httpOnly by default, and secure in production', () => {
    expect(authCookieOptions(undefined, { NODE_ENV: 'development' })).toEqual({ httpOnly: true, secure: false, sameSite: 'lax', path: '/' });
    expect(authCookieOptions(1000, { NODE_ENV: 'production' })).toMatchObject({ secure: true, maxAge: 1000 });
  });

  it('makes a session cookie without maxAge, and forces secure for SameSite=None', () => {
    expect(authCookieOptions(undefined, {})).not.toHaveProperty('maxAge');
    expect(authCookieOptions(undefined, { COOKIE_SAMESITE: 'none' })).toMatchObject({ sameSite: 'none', secure: true });
    expect(authCookieOptions(undefined, { COOKIE_SAMESITE: 'bogus' })).toMatchObject({ sameSite: 'lax' });
  });
});
