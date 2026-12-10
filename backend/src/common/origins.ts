/** Web addresses allowed to call the API from a browser: FRONTEND_URL, ALLOWED_ORIGINS (comma separated), and localhost while developing. */
export function allowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const list = [env.FRONTEND_URL, ...(env.ALLOWED_ORIGINS ?? '').split(',')]
    .map((o) => o?.trim().replace(/\/+$/, ''))
    .filter((o): o is string => !!o);
  if (env.NODE_ENV !== 'production') list.push('http://localhost:3000', 'http://127.0.0.1:3000');
  return [...new Set(list)];
}

/**
 * Production without any address configured: nothing to check against, so the server keeps accepting every origin
 * (as before) rather than locking everybody out. main.ts warns about it.
 */
export const originsConfigured = (env: NodeJS.ProcessEnv = process.env) =>
  !!env.FRONTEND_URL?.trim() || !!env.ALLOWED_ORIGINS?.trim() || env.NODE_ENV !== 'production';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

interface RequestLike {
  method: string;
  headers: Record<string, string | string[] | undefined>;
}

const header = (req: RequestLike, name: string) => {
  const v = req.headers[name];
  return Array.isArray(v) ? v[0] : v;
};

/**
 * CSRF defence for requests that are logged in only by the cookie (a browser attaches the cookie by itself, so a
 * page on another site could make it send one). Such a request that changes data must come from an allowed origin.
 * Requests carrying an Authorization header are not affected: a page on another site cannot add one.
 */
export function csrfBlocked(req: RequestLike, env: NodeJS.ProcessEnv = process.env): boolean {
  if (SAFE_METHODS.has(req.method.toUpperCase())) return false;
  if (header(req, 'authorization')) return false;
  if (!/(?:^|;\s*)accessToken=/.test(header(req, 'cookie') ?? '')) return false;
  if (!originsConfigured(env)) return false;

  let origin = header(req, 'origin');
  if (!origin) {
    try {
      origin = new URL(header(req, 'referer') ?? '').origin;
    } catch {
      return true; // a cookie-only change with no origin to judge by
    }
  }
  return !allowedOrigins(env).includes(origin.replace(/\/+$/, ''));
}
