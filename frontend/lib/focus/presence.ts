/** Being in the study room follows the running timer, not the screen that is open. */
import { placesFor } from './modes.ts';
import { elapsedMs, isFinished, progressOf, type Run } from './timer.ts';

/** Fired when the run or the seat changed, so the room hears of it at once. */
export const RUN_EVENT = 'focus:run-changed';
/** Fired with the passengers the server answered a heartbeat with. */
export const CABIN_EVENT = 'focus:cabin';
export const BEAT_MS = 30_000;
/** A pause longer than this leaves the room; studying again brings the learner back. */
export const PAUSE_LIMIT_MS = 15 * 60_000;

const SEAT_KEY = 'focus:seat:v1:';

export function loadSeat(storage: Pick<Storage, 'getItem'>, owner: string): string {
  try {
    return storage.getItem(SEAT_KEY + owner) ?? '';
  } catch {
    return '';
  }
}

export function saveSeat(storage: Pick<Storage, 'setItem'>, owner: string, seat: string): void {
  try {
    storage.setItem(SEAT_KEY + owner, seat);
  } catch {
    /* ignore: the server gives out a seat anyway */
  }
}

/** What to tell the room about a run, or null when the learner should not be in it. */
export function boardingOf(run: Run | null, seat: string, now: number) {
  if (!run || isFinished(run, now)) return null;
  if (run.pausedAt !== null && now - run.pausedAt > PAUSE_LIMIT_MS) return null;
  const studied = elapsedMs(run, now);
  return {
    mode: run.mode,
    seat,
    ...placesFor(run.mode, progressOf(run, now), run.label),
    targetMinutes: Math.round(run.durationMs / 60_000),
    // moved forward by the pauses, so that "now - startedAt" is the time really studied
    startedAt: now - studied,
    topic: run.label,
    paused: run.pausedAt !== null,
    elapsedMs: studied,
  };
}
