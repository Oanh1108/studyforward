"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Trophy } from 'lucide-react';
import { leaderboardApi, type Leaderboard } from '@/lib/leaderboardApi';

/** The home page's nudge: where you stand this week and who is next. Shows nothing if it cannot be loaded. */
export function RankCard() {
  const [board, setBoard] = useState<Leaderboard | null>(null);
  useEffect(() => {
    let alive = true;
    leaderboardApi.get('week').then(
      (res) => alive && res?.me && setBoard(res),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);
  if (!board?.me.ranked || board.me.hidden) return null;
  const { rank, next } = board.me;
  return (
    <Link href="/leaderboard" className="flex items-center gap-3 rounded-2xl border border-amber-400/40 bg-[var(--bg-card)] p-4 transition-colors hover:border-amber-500 focus-visible:outline-2 focus-visible:outline-[var(--brand)]">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
        <Trophy className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold text-[var(--text-primary)]">{rank ? `Hạng #${rank} tuần này` : 'Đua top tuần này'}</span>
        <span className="block truncate text-xs text-[var(--text-muted)]">
          {rank === 1 ? 'Bạn đang dẫn đầu!' : next ? `Còn ${next.xp} XP để vượt ${next.name}` : 'Học một bài để ghi điểm đầu tiên'}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
    </Link>
  );
}
