import { isMode, type FocusMode } from './modes.ts';

/** One run of a session. Times are wall-clock milliseconds, so a closed tab or a reload loses nothing. */
export interface Run {
  mode: FocusMode;
  /** What the learner is working on, shown in the logbook. */
  label: string;
  startedAt: number;
  durationMs: number;
  /** When the current pause began, or null while running. */
  pausedAt: number | null;
  /** Total time spent paused before the current pause. */
  pausedMs: number;
}

export const MAX_MINUTES = 600;

export function startRun(mode: FocusMode, minutes: number, now: number, label = ''): Run {
  const m = Math.min(Math.max(Math.round(minutes) || 1, 1), MAX_MINUTES);
  return { mode, label: label.trim().slice(0, 100), startedAt: now, durationMs: m * 60_000, pausedAt: null, pausedMs: 0 };
}

/** Time actually studied: pauses do not count, and it never passes the planned length. */
export function elapsedMs(run: Run, now: number): number {
  const until = run.pausedAt ?? now;
  return Math.min(Math.max(until - run.startedAt - run.pausedMs, 0), run.durationMs);
}

export const progressOf = (run: Run, now: number) => elapsedMs(run, now) / run.durationMs;
export const remainingMs = (run: Run, now: number) => run.durationMs - elapsedMs(run, now);
export const isFinished = (run: Run, now: number) => elapsedMs(run, now) >= run.durationMs;
export const isPaused = (run: Run) => run.pausedAt !== null;
/** Whole minutes studied, which is what the history and the daily goal count. */
export const minutesDone = (run: Run, now: number) => Math.floor(elapsedMs(run, now) / 60_000);

export function pause(run: Run, now: number): Run {
  return run.pausedAt === null ? { ...run, pausedAt: now } : run;
}

export function resume(run: Run, now: number): Run {
  if (run.pausedAt === null) return run;
  return { ...run, pausedAt: null, pausedMs: run.pausedMs + Math.max(0, now - run.pausedAt) };
}

/** 24:38 or 1:05:00. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}

/** A run read back from storage; anything that does not look like one is dropped, never trusted. */
export function parseRun(raw: unknown): Run | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const startedAt = num(r.startedAt);
  const durationMs = num(r.durationMs);
  const pausedMs = num(r.pausedMs);
  const pausedAt = r.pausedAt === null ? null : num(r.pausedAt);
  if (!isMode(r.mode) || startedAt === null || durationMs === null || pausedMs === null || pausedAt === undefined) return null;
  if (r.pausedAt !== null && pausedAt === null) return null;
  if (durationMs < 60_000 || durationMs > MAX_MINUTES * 60_000 || pausedMs < 0 || startedAt <= 0) return null;
  return { mode: r.mode, label: typeof r.label === 'string' ? r.label.slice(0, 100) : '', startedAt, durationMs, pausedAt, pausedMs };
}

const KEY = 'focus:run:v1:';

export function loadRun(storage: Pick<Storage, 'getItem'>, owner: string): Run | null {
  try {
    const raw = storage.getItem(KEY + owner);
    return raw ? parseRun(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveRun(storage: Pick<Storage, 'setItem'>, owner: string, run: Run): void {
  try {
    storage.setItem(KEY + owner, JSON.stringify(run));
  } catch {
    /* no room: the session still runs, it just will not survive a reload */
  }
}

export function clearRun(storage: Pick<Storage, 'removeItem'>, owner: string): void {
  try {
    storage.removeItem(KEY + owner);
  } catch {
    /* ignore */
  }
}

const OLD_FLIGHT_KEY = 'sf_focus_session';

/** Carries a flight still going in the old boarding-pass screen over to the shared timer, so no studied minute is lost. */
export function adoptOldFlight(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, owner: string): void {
  try {
    const raw = storage.getItem(OLD_FLIGHT_KEY);
    if (!raw) return;
    const old = JSON.parse(raw) as Record<string, unknown>;
    const run = parseRun({
      mode: 'flight',
      label: old.topic,
      startedAt: old.startTime,
      durationMs: Number(old.targetMinutes) * 60_000,
      pausedAt: old.status === 'paused' ? old.pauseTime : null,
      pausedMs: old.totalPausedMs ?? 0,
    });
    // a run already going somewhere else wins: the learner started it later
    if (run && !loadRun(storage, owner)) saveRun(storage, owner, run);
    storage.removeItem(OLD_FLIGHT_KEY);
  } catch {
    /* unreadable: leave it where it is */
  }
}
