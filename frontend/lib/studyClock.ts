/** Counts time actually spent practising, a minute at a time. */

/** How often the clock looks, in seconds. */
export const TICK_SECONDS = 5;
/** Without a key or a click for this long, nobody is counted as studying. */
export const IDLE_SECONDS = 90;

/** Adds one tick to the seconds gathered so far; `minute` is true when a whole one has been completed. */
export function tick(seconds: number, visible: boolean, idleSeconds: number): { seconds: number; minute: boolean } {
  if (!visible || idleSeconds > IDLE_SECONDS) return { seconds, minute: false };
  const next = seconds + TICK_SECONDS;
  return next >= 60 ? { seconds: next - 60, minute: true } : { seconds: next, minute: false };
}
