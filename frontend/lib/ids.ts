/** Time-based id such as `msg-user-1717000000000`. Kept out of components so event handlers do not call Date.now() inline. */
export function timeId(prefix: string): string {
  return `${prefix}-${Date.now()}`;
}
