/**
 * Where "is this person signed in, and with what" is answered.
 *
 * Cookie mode (NEXT_PUBLIC_AUTH_MODE=cookie): the login lives in an httpOnly cookie that scripts cannot read, so a
 * script that gets injected into the page cannot steal it. The browser keeps only the person's profile (no secret).
 * The rest of the app still asks for "the token" to decide whether to call the API; in this mode it gets a placeholder
 * that apiFetch.ts removes from the request, and the cookie authenticates instead.
 *
 * Classic mode (default): the token is kept in the browser's storage and sent in an Authorization header.
 */
export const COOKIE_AUTH = process.env.NEXT_PUBLIC_AUTH_MODE === 'cookie';

/** Stands for "signed in by cookie". Never sent to the server. */
export const COOKIE_SESSION_TOKEN = 'cookie-session';

interface Stores {
  local: Pick<Storage, 'getItem'>;
  session: Pick<Storage, 'getItem'>;
}

export function readAccessToken(stores: Stores, cookieMode: boolean): string | null {
  if (cookieMode) {
    const hasProfile = stores.local.getItem('user') || stores.session.getItem('user');
    return hasProfile ? COOKIE_SESSION_TOKEN : null;
  }
  return stores.local.getItem('accessToken') || stores.session.getItem('accessToken');
}

/** The token to put in an Authorization header, or null when signed out (or no browser). */
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return readAccessToken({ local: window.localStorage, session: window.sessionStorage }, COOKIE_AUTH);
}
