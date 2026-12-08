"use client";

import { useEffect } from 'react';
import { userStatsApi } from '@/lib/userStatsApi';
import { currentOwner } from '@/lib/dictation/owner';
import { TICK_SECONDS, tick } from '@/lib/studyClock';

const XP_PER_MINUTE = 2;

// kept outside the screens, so several short visits add up to a minute
let gathered = { owner: '', seconds: 0 };

/** While `active`, time spent practising counts toward the daily goal, the streak and XP. */
export function useStudyClock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    let lastAction = Date.now();
    const acted = () => {
      lastAction = Date.now();
    };
    window.addEventListener('pointerdown', acted, true);
    window.addEventListener('keydown', acted, true);

    const timer = setInterval(() => {
      const owner = currentOwner(window.localStorage, window.sessionStorage);
      if (gathered.owner !== owner) gathered = { owner, seconds: 0 };
      const next = tick(gathered.seconds, document.visibilityState === 'visible', (Date.now() - lastAction) / 1000);
      gathered.seconds = next.seconds;
      if (next.minute) userStatsApi.logActivity({ minutes: 1, xp: XP_PER_MINUTE }).catch(() => {});
    }, TICK_SECONDS * 1000);

    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', acted, true);
      window.removeEventListener('keydown', acted, true);
    };
  }, [active]);
}
