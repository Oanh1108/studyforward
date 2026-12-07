/** Message of a caught value, or `fallback` when it has none. Replaces `catch (e: any) { e.message || fallback }`. */
export function errorMessage(e: unknown, fallback = ''): string {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === 'object' && e !== null && 'message' in e) {
    const m = (e as { message?: unknown }).message;
    if (typeof m === 'string' && m) return m;
  }
  return fallback;
}
