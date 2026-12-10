import { COOKIE_SESSION_TOKEN } from './authToken.ts';

/** Whether a request is to this app's API (an absolute address under apiBase, or /api/... when the site proxies it). */
export function isApiUrl(url: string, apiBase: string): boolean {
  return apiBase ? url.startsWith(`${apiBase}/api/`) : url.startsWith('/api/');
}

const UNUSABLE = new Set([`Bearer ${COOKIE_SESSION_TOKEN}`, 'Bearer null', 'Bearer undefined', 'Bearer', 'Bearer ']);

/**
 * Makes a request to the API carry the login cookie, and drops an Authorization header that holds no real token
 * (the placeholder, or the text "null" from code that had no token to send), so the cookie is what authenticates.
 */
export function prepareApiRequest(init: RequestInit | undefined): RequestInit {
  const out: RequestInit = { ...init };
  if (out.credentials === undefined) out.credentials = 'include';
  if (out.headers) {
    const headers = new Headers(out.headers);
    const auth = headers.get('authorization');
    if (auth !== null && UNUSABLE.has(auth.trim())) headers.delete('authorization');
    out.headers = headers;
  }
  return out;
}

let installed = false;

/** Wraps window.fetch once, for cookie mode. */
export function installApiFetch(apiBase: string): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : '';
    return original(input, url && isApiUrl(url, apiBase) ? prepareApiRequest(init) : init);
  };
}
