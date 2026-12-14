"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { focusApi } from '@/lib/focusApi';
import { currentOwner } from '@/lib/dictation/owner';
import { placesFor, type FocusMode } from '@/lib/focus/modes';
import { RUN_EVENT } from '@/lib/focus/presence';
import { adoptOldFlight, clearRun, elapsedMs, isFinished, isPaused, loadRun, minutesDone, pause, progressOf, remainingMs, resume, saveRun, startRun, type Run } from '@/lib/focus/timer';

export interface Outcome {
  status: 'completed' | 'aborted';
  minutes: number;
  targetMinutes: number;
  /** Where the sitting got to (the last station, or the label), for the closing message. */
  destination: string;
  saved: boolean;
  error: boolean;
}

const owner = () => currentOwner(window.localStorage, window.sessionStorage);
/** Tells the study room at once, without waiting for its next heartbeat. */
const announce = () => window.dispatchEvent(new Event(RUN_EVENT));

/**
 * The timer of one place: starts, pauses and finishes a run that lives in the browser (so a reload or a closed tab
 * loses nothing) and writes the result to the logbook once it is over.
 */
export function useFocusRun(mode: FocusMode) {
  const [run, setRun] = useState<Run | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [ready, setReady] = useState(false);
  const closing = useRef(false);

  // pick up a run that was going on when the page was closed
  useEffect(() => {
    adoptOldFlight(window.localStorage, owner());
    const stored = loadRun(window.localStorage, owner());
    if (stored && stored.mode === mode) setRun(stored);
    setReady(true);
  }, [mode]);

  // a second-by-second clock, only while a run is going
  useEffect(() => {
    if (!run || isPaused(run)) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [run]);

  const save = useCallback(async (finished: Run, status: 'completed' | 'aborted', at: number) => {
    const minutes = status === 'completed' ? Math.round(finished.durationMs / 60_000) : minutesDone(finished, at);
    const targetMinutes = Math.round(finished.durationMs / 60_000);
    const { departure, destination } = placesFor(finished.mode, progressOf(finished, at), finished.label);
    const base = { status, minutes, targetMinutes, destination };
    setOutcome({ ...base, saved: false, error: false });
    try {
      await focusApi.createSession({ mode: finished.mode, departure, destination, targetMinutes, actualMinutes: minutes, status });
      clearRun(window.localStorage, owner());
      announce();
      setOutcome({ ...base, saved: true, error: false });
      setRun(null);
    } catch {
      // the run stays in storage, so Retry (or a reload) saves it again; nothing studied is lost
      setOutcome({ ...base, saved: false, error: true });
    } finally {
      closing.current = false;
    }
  }, []);

  const finish = useCallback(
    (status: 'completed' | 'aborted') => {
      if (!run || closing.current) return;
      closing.current = true;
      void save(run, status, Date.now());
    },
    [run, save],
  );

  // the planned time is up
  useEffect(() => {
    if (run && !outcome && isFinished(run, now)) finish('completed');
  }, [run, now, outcome, finish]);

  const start = (minutes: number, label: string) => {
    const next = startRun(mode, minutes, Date.now(), label);
    saveRun(window.localStorage, owner(), next);
    announce();
    setOutcome(null);
    setNow(next.startedAt);
    setRun(next);
  };

  const togglePause = () => {
    if (!run || outcome) return;
    const at = Date.now();
    const next = isPaused(run) ? resume(run, at) : pause(run, at);
    saveRun(window.localStorage, owner(), next);
    announce();
    setNow(at);
    setRun(next);
  };

  /** Saves again after a failed save. */
  const retry = () => {
    if (!run || closing.current || !outcome) return;
    closing.current = true;
    void save(run, outcome.status, Date.now());
  };

  /** Leaves the closing message and goes back to choosing a time. */
  const dismiss = () => {
    setOutcome(null);
    setRun(null);
    clearRun(window.localStorage, owner());
    announce();
  };

  return {
    ready,
    run,
    outcome,
    paused: run ? isPaused(run) : false,
    progress: run ? progressOf(run, now) : 0,
    remaining: run ? remainingMs(run, now) : 0,
    elapsed: run ? elapsedMs(run, now) : 0,
    start,
    togglePause,
    finish,
    retry,
    dismiss,
  };
}
