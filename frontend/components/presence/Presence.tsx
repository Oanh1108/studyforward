"use client";

import { createContext, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/authContext';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'https://studyforward.onrender.com' : 'http://localhost:3002')).replace(/\/+$/, '');
const EVERY_MS = 60_000;
/** Screens where being there means studying. */
const STUDY_SCREENS = /^\/(communication|courses|dictation|exams|flights|learning|listening|notes|paths|placement-test|speaking|study-board|vocabulary)(\/|$)/;

export interface PresenceCounts {
  online: number;
  studying: number;
  today: number;
}

const Counts = createContext<PresenceCounts | null>(null);

/** Checks in once a minute while a signed-in user has the app in front of them. */
export function PresenceProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isAdmin } = useAuth();
  const studying = STUDY_SCREENS.test(usePathname() ?? '');
  const [counts, setCounts] = useState<PresenceCounts | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    let alive = true;
    const checkIn = async () => {
      const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
      if (!token || document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`${API_BASE}/api/users/me/presence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ studying }),
        });
        if (!res.ok) return;
        // everybody checks in, but only an admin is answered with numbers
        const data = (await res.json()) as Partial<PresenceCounts>;
        if (alive && typeof data.online === 'number') setCounts(data as PresenceCounts);
      } catch {
        // offline or the server is waking up: the next check-in will do
      }
    };
    checkIn();
    const timer = setInterval(checkIn, EVERY_MS);
    document.addEventListener('visibilitychange', checkIn);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', checkIn);
    };
  }, [isAuthenticated, studying]);

  return <Counts.Provider value={isAuthenticated && isAdmin ? counts : null}>{children}</Counts.Provider>;
}

/** The header pill, shown to admins only. */
export function OnlineBadge() {
  const counts = useContext(Counts);
  if (!counts) return null;
  return (
    <span className="hidden items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-bold tabular-nums text-[var(--text-secondary)] xl:inline-flex" title={`${counts.today} người đã truy cập hôm nay`}>
      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500" />
      {counts.online} online · {counts.studying} đang học
    </span>
  );
}

/** The admin overview's live numbers. */
export function PresenceCards() {
  const counts = useContext(Counts);
  return (
    <div className="grid grid-cols-3 gap-3">
      {[
        { name: 'Đang truy cập', value: counts?.online, note: 'trong 2 phút gần đây', tone: 'text-emerald-600' },
        { name: 'Đang học', value: counts?.studying, note: 'đang ở màn hình học', tone: 'text-blue-600' },
        { name: 'Truy cập hôm nay', value: counts?.today, note: 'tài khoản đã đăng nhập', tone: 'text-indigo-600' },
      ].map((c) => (
        <div key={c.name} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 text-center shadow-sm">
          <div className="text-[11px] font-bold uppercase text-[var(--text-muted)]">{c.name}</div>
          <div className={`mt-1 text-2xl font-black tabular-nums md:text-3xl ${c.tone}`}>{c.value ?? '–'}</div>
          <div className="mt-1 text-[10px] text-[var(--text-muted)]">{c.note}</div>
        </div>
      ))}
    </div>
  );
}
