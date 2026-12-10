import type { CookieOptions } from 'express';

export const AUTH_COOKIE = 'accessToken';

type SameSite = 'lax' | 'strict' | 'none';

/**
 * How the login cookie is set. `lax` is right when the site and its API share a domain (or the API is reached
 * through the site's own address). A site that calls an API on another domain needs COOKIE_SAMESITE=none, which
 * browsers only accept together with `secure`.
 */
export function authCookieOptions(maxAgeMs?: number, env: NodeJS.ProcessEnv = process.env): CookieOptions {
  const wanted = (env.COOKIE_SAMESITE ?? 'lax').toLowerCase();
  const sameSite: SameSite = wanted === 'none' || wanted === 'strict' ? wanted : 'lax';
  const options: CookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    path: '/',
  };
  if (env.COOKIE_DOMAIN) options.domain = env.COOKIE_DOMAIN;
  // No maxAge makes a session cookie: gone when the browser closes (a login without "remember me").
  if (maxAgeMs) options.maxAge = maxAgeMs;
  return options;
}

/** True when responses should leave the token out of the body and the redirect address (cookie is the only carrier). */
export const cookieOnly = (env: NodeJS.ProcessEnv = process.env) => env.AUTH_COOKIE_ONLY === 'true';
