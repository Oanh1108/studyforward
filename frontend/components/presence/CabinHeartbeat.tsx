"use client";

import { useEffect } from 'react';
import { useAuth } from '@/lib/authContext';
import { focusApi } from '@/lib/focusApi';
import { currentOwner } from '@/lib/dictation/owner';
import { BEAT_MS, CABIN_EVENT, RUN_EVENT, boardingOf, loadSeat, saveSeat } from '@/lib/focus/presence';
import { loadRun } from '@/lib/focus/timer';

/** Keeps the learner in the study room while their focus timer runs, whichever page they are studying on. */
export function CabinHeartbeat() {
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) return;
    let boarded = false;
    const beat = async () => {
      const owner = currentOwner(window.localStorage, window.sessionStorage);
      const boarding = boardingOf(loadRun(window.localStorage, owner), loadSeat(window.localStorage, owner), Date.now());
      try {
        if (!boarding) {
          if (boarded) {
            boarded = false;
            await focusApi.leaveCabin();
          }
          return;
        }
        boarded = true;
        const { passengers } = await focusApi.boardCabin(boarding);
        const seat = passengers.find((p) => p.isMe)?.seat;
        if (seat) saveSeat(window.localStorage, owner, seat);
        if (passengers.length) window.dispatchEvent(new CustomEvent(CABIN_EVENT, { detail: passengers }));
      } catch {
        // offline or the server is waking up: the next beat will do
      }
    };
    // a run started, paused or stopped in another tab
    const onStorage = (e: StorageEvent) => {
      if (e.key?.startsWith('focus:run:')) void beat();
    };
    void beat();
    const timer = setInterval(beat, BEAT_MS);
    window.addEventListener(RUN_EVENT, beat);
    window.addEventListener('storage', onStorage);
    return () => {
      clearInterval(timer);
      window.removeEventListener(RUN_EVENT, beat);
      window.removeEventListener('storage', onStorage);
    };
  }, [isAuthenticated]);

  return null;
}
