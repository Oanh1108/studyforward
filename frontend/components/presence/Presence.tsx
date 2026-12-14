"use client";

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/authContext';

import { API_BASE } from '@/lib/apiBase';
import { getAccessToken } from '@/lib/authToken';
import { CabinHeartbeat } from './CabinHeartbeat';
import { CameraPill } from './CameraPill';
const EVERY_MS = 60_000;
/** Screens where being there means studying. */
const STUDY_SCREENS = /^\/(communication|courses|dictation|exams|flights|learning|listening|notes|paths|speaking|study-board|vocabulary)(\/|$)/;

/** Checks in once a minute while a signed-in user has the app in front of them. */
export function PresenceProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const studying = STUDY_SCREENS.test(usePathname() ?? '');

  useEffect(() => {
    if (!isAuthenticated) return;
    const checkIn = async () => {
      const token = getAccessToken();
      if (!token || document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`${API_BASE}/api/users/me/presence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ studying }),
        });
        // nothing to read back: the admin's roster asks the server for the numbers itself
        await res.arrayBuffer();
      } catch {
        // offline or the server is waking up: the next check-in will do
      }
    };
    checkIn();
    const timer = setInterval(checkIn, EVERY_MS);
    document.addEventListener('visibilitychange', checkIn);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', checkIn);
    };
  }, [isAuthenticated, studying]);

  return (
    <>
      <CabinHeartbeat />
      <CameraPill />
      {children}
    </>
  );
}
