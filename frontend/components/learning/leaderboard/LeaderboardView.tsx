"use client";

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock, Crown, Flag, Flame, Loader2, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { daysLeft, leaderboardApi, type Leaderboard, type Period, type Standing } from '@/lib/leaderboardApi';
import { useTetMusicContext } from '../tet/useTetMusic';
import { focusRing, primaryButton } from '../dictation/PracticeParts';
import { Avatar } from './Avatar';

const PERIODS: { id: Period; label: string }[] = [
  { id: 'week', label: 'Tuần này' },
  { id: 'month', label: 'Tháng này' },
  { id: 'all', label: 'Tất cả' },
];
const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]';
/** Podium places in the order they stand: second, first, third. */
const PODIUM = [
  { place: 2, avatar: 'h-12 w-12 text-sm ring-2 ring-slate-300 dark:ring-slate-500', step: 'h-14 border-t-4 border-slate-400 bg-[var(--bg-subtle)] text-[var(--text-secondary)]' },
  { place: 1, avatar: 'h-16 w-16 text-lg ring-4 ring-amber-400', step: 'h-24 text-white shadow-sm' },
  { place: 3, avatar: 'h-12 w-12 text-sm ring-2 ring-amber-500/80', step: 'h-11 border-t-4 border-amber-500 bg-[var(--bg-subtle)] text-[var(--text-secondary)]' },
];

function Podium({ top, themed }: { top: Standing[]; themed: boolean }) {
  return (
    <section aria-label="Bục dẫn đầu" className={`${card} p-4`}>
      <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">Bục dẫn đầu</h2>
      <ol className="mt-3 grid grid-cols-3 items-end gap-2">
        {PODIUM.map(({ place, avatar, step }) => {
          const who = top[place - 1];
          const firstBg = place === 1
            ? (themed ? 'bg-gradient-to-b from-[var(--hero-a)] via-[var(--hero-b)] to-[var(--hero-c)]' : 'bg-gradient-to-b from-[var(--brand)] to-[var(--brand-hover)]')
            : '';
          return (
            <li key={place} className="flex min-w-0 flex-col items-center text-center">
              {place === 1 && <Crown className="mb-1 h-6 w-6 fill-amber-400 text-amber-500 motion-safe:animate-[tet-bob_3s_ease-in-out_infinite]" aria-hidden="true" />}
              {who ? (
                <>
                  <Avatar name={who.name} src={who.avatar} className={avatar} />
                  <p className="mt-2 w-full truncate text-sm font-extrabold text-[var(--text-primary)]">{who.isMe ? 'Bạn' : who.name}</p>
                  <p className="text-xs font-bold tabular-nums text-[var(--brand-text)]">{who.xp.toLocaleString('vi-VN')} XP</p>
                </>
              ) : (
                <>
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-[var(--border)] text-[var(--text-muted)]">?</span>
                  <p className="mt-2 text-xs text-[var(--text-muted)]">Còn trống</p>
                </>
              )}
              <div className={`mt-2 flex w-full items-center justify-center rounded-2xl text-3xl font-black ${step} ${firstBg}`}>{place}</div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function LeaderboardView() {
  const holiday = useTetMusicContext()?.activeHoliday ?? null;
  const [period, setPeriod] = useState<Period>('week');
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (which: Period) => {
    setFailed(false);
    try {
      setBoard(await leaderboardApi.get(which));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load(period);
  }, [period, load]);

  const toggleHidden = async (hidden: boolean) => {
    setSaving(true);
    try {
      await leaderboardApi.setHidden(hidden);
      await load(period);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  // an answer for another period is not shown while the new one is on its way
  const shown = board?.period === period ? board : null;
  const me = shown?.me;
  const rest = shown?.top.slice(3) ?? [];
  const progress = me?.next ? Math.round((me.xp / (me.xp + me.next.xp)) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 animate-fade-up">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
            <Trophy className="h-6 w-6 text-amber-500" aria-hidden="true" /> Đua top
          </h1>
          {holiday && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand)]/25 bg-[var(--brand-light)] px-3 py-1 text-xs font-extrabold text-[var(--brand-text)]">
              <span aria-hidden="true">{holiday.emoji}</span>
              Giải đấu {holiday.shortName}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {shown?.endsOn && (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)]">
              <Clock className="h-4 w-4" aria-hidden="true" /> Còn {daysLeft(shown.endsOn)} ngày
            </span>
          )}
          <div role="group" aria-label="Thời gian" className="flex rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1">
            {PERIODS.map((p) => (
              <button key={p.id} type="button" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)} className={`min-h-9 rounded-full px-3.5 text-sm font-bold cursor-pointer ${focusRing} ${period === p.id ? 'bg-[var(--brand)] text-white' : 'text-[var(--text-secondary)]'}`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {failed ? (
        <div role="alert" className={`${card} flex flex-col items-center gap-3 p-10 text-center`}>
          <p className="text-sm font-semibold text-[var(--text-primary)]">Chưa tải được bảng xếp hạng.</p>
          <button type="button" onClick={() => load(period)} className={primaryButton}><RefreshCw className="h-4 w-4" /> Thử lại</button>
        </div>
      ) : !shown || !me ? (
        <div role="status" aria-label="Đang tải" className={`${card} flex justify-center p-16`}>
          <Loader2 className="h-8 w-8 animate-spin text-[var(--brand)]" />
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4">
            <Podium top={shown.top} themed={Boolean(holiday)} />

            <section aria-label="Hạng của bạn" className={`${card} space-y-3 overflow-hidden border-t-4 border-t-[var(--brand)] p-5`}>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">Hạng của bạn</h2>
              {!me.ranked ? (
                <p className="text-sm text-[var(--text-secondary)]">Tài khoản quản trị không tham gia xếp hạng.</p>
              ) : (
                <>
                  <p className="flex items-end justify-between gap-3">
                    <span className="text-5xl font-black tabular-nums text-[var(--brand-text)]">{me.rank ? `#${me.rank}` : '–'}</span>
                    <span className="text-right text-2xl font-black tabular-nums text-[var(--text-primary)]">{me.xp.toLocaleString('vi-VN')} <span className="text-xs font-bold text-[var(--text-muted)]">XP</span></span>
                  </p>
                  {me.hidden ? (
                    <p className="text-sm text-[var(--text-secondary)]">Bạn đang ẩn nên không có hạng.</p>
                  ) : me.rank === 1 ? (
                    <p className="text-sm font-bold text-[var(--ok-text)]">Bạn đang dẫn đầu. Giữ vững nhé!</p>
                  ) : me.next ? (
                    <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        Còn <strong className="text-[var(--brand-text)]">{me.next.xp.toLocaleString('vi-VN')} XP</strong> để vượt {me.next.name}
                      </p>
                      {/* the race: you on the way to the one ahead */}
                      <div aria-hidden="true" className="relative mt-3 h-2 rounded-full bg-[var(--bg-muted)]">
                        <div className="h-full rounded-full bg-gradient-to-r from-[var(--brand)] to-amber-400 transition-all duration-700" style={{ width: `${progress}%` }} />
                        <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-amber-500 shadow" style={{ left: `${progress}%` }} />
                        <Flag className="absolute -right-1 -top-4 h-4 w-4 text-[var(--brand)]" />
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--text-secondary)]">Học một bài để có mặt trên bảng.</p>
                  )}
                  <Link href="/dictation" className={`${primaryButton} w-full`}>
                    Học ngay <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </>
              )}
            </section>
          </div>

          <section aria-label="Bảng xếp hạng" className={`${card} min-w-0 overflow-hidden`}>
            <div aria-hidden="true" className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              <span className="w-9 text-center">Hạng</span>
              <span className="flex-1">Học viên</span>
              <span className="hidden w-20 sm:block">Chuỗi</span>
              <span className="hidden w-20 text-right sm:block">Thời gian</span>
              <span className="w-24 text-right">XP</span>
            </div>
            {shown.top.length === 0 ? (
              <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-10 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
                  <Sparkles className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="text-sm font-semibold text-[var(--text-secondary)]">Chưa ai ghi điểm trong thời gian này. Học một bài để dẫn đầu.</p>
                <Link href="/dictation" className={primaryButton}>
                  Luyện ngay để ghi danh <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : rest.length === 0 ? (
              <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-10 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
                  <Trophy className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[var(--text-primary)]">Chưa có ai ở hạng 4 trở đi</p>
                  <p className="text-xs text-[var(--text-muted)]">Hoàn thành bài nghe hoặc ôn từ vựng để tích XP và leo hạng.</p>
                </div>
                <Link href="/dictation" className={primaryButton}>
                  Luyện ngay để lên hạng <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <ol start={4} className="max-h-[calc(100dvh-20rem)] min-h-64 divide-y divide-[var(--border)] overflow-y-auto">
                {rest.map((s) => (
                  <li key={s.rank} className={`flex items-center gap-3 border-l-4 px-3 py-2.5 ${s.isMe ? 'border-l-[var(--brand)] bg-[var(--brand-light)]' : 'border-l-transparent'}`}>
                    <span className="w-9 shrink-0 text-center text-sm font-black tabular-nums text-[var(--text-muted)]">{s.rank}</span>
                    <Avatar name={s.name} src={s.avatar} className="h-9 w-9 text-xs" />
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="truncate text-sm font-bold text-[var(--text-primary)]">{s.name}</span>
                      {s.isMe && <span className="shrink-0 rounded-full bg-[var(--brand)] px-2 py-0.5 text-[10px] font-black text-white">Bạn</span>}
                      {me.next && me.rank === s.rank + 1 && <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-black text-amber-700 dark:text-amber-300">Cách {me.next.xp} XP</span>}
                    </span>
                    <span title="Chuỗi ngày học" className="hidden w-20 items-center gap-1 text-xs font-bold tabular-nums text-orange-600 dark:text-orange-300 sm:inline-flex">
                      {s.streak > 0 && (<><Flame className="h-3.5 w-3.5" aria-hidden="true" /> {s.streak} ngày</>)}
                    </span>
                    <span className="hidden w-20 text-right text-xs tabular-nums text-[var(--text-muted)] sm:block">{s.minutes} phút</span>
                    <span className="w-24 text-right text-sm font-extrabold tabular-nums text-[var(--text-primary)]">{s.xp.toLocaleString('vi-VN')} <span className="text-[10px] text-[var(--text-muted)]">XP</span></span>
                  </li>
                ))}
              </ol>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-sm text-[var(--text-secondary)]">
              <span>{shown.players} người đang đua · mỗi ngày tính tối đa 500 XP</span>
              {me.ranked && (
                <label className="flex cursor-pointer items-center gap-2 font-semibold">
                  Hiện tên tôi
                  <input type="checkbox" role="switch" checked={!me.hidden} disabled={saving} onChange={(e) => toggleHidden(!e.target.checked)} className="h-5 w-5 accent-[var(--brand)]" />
                </label>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
