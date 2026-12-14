/**
 * The page to go to after signing in, taken from the address bar, so never trusted: only a path on this site passes.
 * "//other.site", "/\other.site" and the like would otherwise send a freshly signed-in user somewhere else.
 */
export function safeRedirect(raw: string | null, fallback = '/dashboard'): string {
  if (!raw || !raw.startsWith('/')) return fallback;
  // resolve it the way the browser will, against a placeholder site, and see whether it stayed there
  const base = 'http://app.invalid';
  try {
    const url = new URL(raw, base);
    const path = url.pathname + url.search + url.hash;
    return url.origin === base && !path.startsWith('//') ? path : fallback;
  } catch {
    return fallback;
  }
}
