"use client";

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Crown,
  Flame,
  Headphones,
  Loader2,
  Mic,
  RefreshCw,
  Sparkles,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { daysLeft, leaderboardApi, type Leaderboard, type Period, type Standing } from '@/lib/leaderboardApi';
import { useT } from '@/lib/i18n/useT';
import { useTetMusicContext } from '../tet/useTetMusic';
import { Avatar } from './Avatar';

const PERIODS: { id: Period; label: string; heading: string; desc: string }[] = [
  {
    id: 'week',
    label: 'Tuần này',
    heading: 'Đua top tuần này',
    desc: 'Tích XP mỗi ngày từ bài nghe, nói và ôn từ vựng để giữ vững thứ hạng tuần này.',
  },
  {
    id: 'month',
    label: 'Tháng này',
    heading: 'Đua top tháng này',
    desc: 'Tích lũy XP xuyên suốt tháng để chinh phục bảng vàng tháng này.',
  },
  {
    id: 'all',
    label: 'Tất cả',
    heading: 'Bảng xếp hạng tổng',
    desc: 'Vinh danh những học viên bền bỉ nhất từ trước đến nay trên StudyForward.',
  },
];

const PODIUM_SLOTS = [
  {
    place: 2 as const,
    roleLabel: 'Á quân',
    avatarSize: 'h-12 w-12 text-xs ring-2 ring-zinc-200/70',
    pedestalHeight: 'h-[126px]',
    pedestalStyle: 'bg-gradient-to-b from-zinc-200/22 to-zinc-500/8 border-t border-x border-zinc-200/40',
    badgeStyle: 'bg-zinc-200/20 text-zinc-100',
  },
  {
    place: 1 as const,
    roleLabel: 'Quán quân',
    avatarSize: 'h-20 w-20 text-xl ring-4 ring-amber-300/90 shadow-[0_0_28px_rgba(251,191,36,0.45)]',
    pedestalHeight: 'h-[168px]',
    pedestalStyle: 'bg-gradient-to-b from-amber-400/30 to-amber-700/15 border-t border-x border-amber-300/60',
    badgeStyle: 'bg-amber-400/25 text-amber-100',
  },
  {
    place: 3 as const,
    roleLabel: 'Hạng ba',
    avatarSize: 'h-12 w-12 text-xs ring-2 ring-orange-300/70',
    pedestalHeight: 'h-[104px]',
    pedestalStyle: 'bg-gradient-to-b from-orange-400/24 to-orange-800/10 border-t border-x border-orange-300/40',
    badgeStyle: 'bg-orange-400/20 text-orange-100',
  },
];

const DAILY_CAP_XP = 500;

function GlassPodium({
  top,
  onInvite,
  copied,
  t,
}: {
  top: Standing[];
  onInvite: () => void;
  copied: boolean;
  t: (s: string, vars?: Record<string, string | number>) => string;
}) {
  return (
    <ol className="mt-6 grid w-full grid-cols-3 items-end gap-2.5 sm:gap-3" aria-label="Bục dẫn đầu">
      {PODIUM_SLOTS.map(({ place, roleLabel, avatarSize, pedestalHeight, pedestalStyle, badgeStyle }) => {
        const who = top[place - 1];
        return (
          <li key={place} className="flex min-w-0 flex-col items-center text-center">
            {place === 1 && (
              <Crown
                className="mb-1.5 h-5 w-5 fill-amber-300 text-amber-300 drop-shadow-[0_2px_8px_rgba(251,191,36,0.6)] motion-safe:animate-[tet-bob_3s_ease-in-out_infinite]"
                aria-hidden="true"
              />
            )}
            {who ? (
              <div className="mb-2.5 flex min-w-0 flex-col items-center">
                <div className="relative flex items-center justify-center">
                  {place === 1 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-4 rounded-full bg-amber-400/20 blur-xl"
                    />
                  )}
                  <Avatar name={who.name} src={who.avatar} className={`relative ${avatarSize}`} />
                </div>
                <p className="mt-2 w-full max-w-[110px] truncate text-sm font-extrabold text-white">
                  {who.isMe ? t('Bạn') : who.name}
                </p>
                <p className="text-xs font-bold tabular-nums text-amber-200/90">
                  {who.xp.toLocaleString('vi-VN')} XP
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={onInvite}
                className="group mb-2.5 flex cursor-pointer flex-col items-center rounded-2xl px-1.5 py-0.5 transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-white/70"
                title="Bấm để sao chép link mời bạn bè"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-white/25 bg-white/5 text-sm font-bold text-white/60 transition-colors group-hover:border-white/50 group-hover:text-white">
                  {copied ? <Check className="h-4 w-4 text-emerald-300" /> : '?'}
                </span>
                <p className="mt-1.5 text-[11px] font-medium leading-tight text-white/60 group-hover:text-white/90">
                  {copied ? t('Đã chép link!') : t('Còn trống')}
                </p>
              </button>
            )}
            <div
              className={`flex w-full flex-col items-center justify-center rounded-t-2xl px-2 backdrop-blur-md ${pedestalHeight} ${pedestalStyle}`}
            >
              <span className="text-xl font-black tabular-nums text-white sm:text-2xl">{place}</span>
              <span className={`mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeStyle}`}>
                {t(roleLabel)}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function LeaderboardView() {
  const t = useT();
  const holiday = useTetMusicContext()?.activeHoliday ?? null;
  const [period, setPeriod] = useState<Period>('week');
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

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
    const previous = board;
    setBoard((prev) =>
      prev
        ? {
            ...prev,
            me: { ...prev.me, hidden },
            top: hidden ? prev.top.filter((s) => !s.isMe) : prev.top,
          }
        : prev,
    );
    setSaving(true);
    try {
      await leaderboardApi.setHidden(hidden);
      await load(period);
    } catch {
      setBoard(previous);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const copyInviteLink = async () => {
    try {
      const url = `${window.location.origin}/leaderboard`;
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      // clipboard blocked
    }
  };

  const shown = board?.period === period ? board : null;
  const me = shown?.me;
  const rest = shown?.top.slice(3) ?? [];
  const myStanding = shown?.top.find((s) => s.isMe);
  const myStreak = myStanding?.streak ?? 0;
  const xpPercent = me ? Math.min(100, Math.round((me.xp / DAILY_CAP_XP) * 100)) : 0;
  const activePeriodMeta = PERIODS.find((p) => p.id === period) ?? PERIODS[0];

  return (
    <div className="mx-auto grid h-full max-w-[1320px] grid-cols-1 items-stretch gap-5 px-4 py-4 animate-fade-up sm:px-6 lg:h-[calc(100dvh-40px)] lg:grid-cols-12">
      {/* Left Column: Velvet Hero Stage */}
      <section
        aria-label="Sân khấu vinh danh"
        className="relative flex flex-col justify-between overflow-hidden rounded-3xl px-5 pt-5 pb-0 text-white shadow-[0_20px_50px_-15px_rgba(42,10,20,0.45)] sm:px-6 sm:pt-6 lg:col-span-5"
        style={{
          background:
            'radial-gradient(60% 80% at 50% 0%, rgba(251,191,36,0.22) 0%, rgba(190,18,60,0.16) 45%, rgba(24,6,12,0) 100%), linear-gradient(160deg, #2A0A14 0%, #4A1123 48%, #1C070E 100%)',
        }}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-amber-100 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              {holiday ? t('Giải đấu {name}', { name: holiday.shortName }) : t('Giải đấu StudyForward')}
            </span>
            {shown?.endsOn && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs font-semibold text-white/80 backdrop-blur-md">
                <Clock className="h-3.5 w-3.5 text-white/70" aria-hidden="true" />
                {t('Còn {n} ngày', { n: daysLeft(shown.endsOn) })}
              </span>
            )}
          </div>

          <div className="mt-6 text-center sm:text-left">
            <h1 className="text-[26px] font-extrabold tracking-tight text-white sm:text-[32px]">
              {t(activePeriodMeta.heading)}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-white/65 sm:text-sm">
              {t(activePeriodMeta.desc)}
            </p>
          </div>
        </div>

        {!failed && shown ? (
          <GlassPodium top={shown.top} onInvite={() => void copyInviteLink()} copied={copiedInvite} t={t} />
        ) : (
          <div className="h-44" />
        )}
      </section>

      {/* Right Column: Crisp White Standings Card */}
      <section
        aria-label="Bảng xếp hạng"
        className="flex min-h-0 flex-col overflow-hidden rounded-3xl border border-zinc-200/70 bg-white shadow-sm lg:col-span-7"
      >
        {failed ? (
          <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 p-12 text-center">
            <p className="text-sm font-semibold text-zinc-700">{t('Chưa tải được bảng xếp hạng.')}</p>
            <button
              type="button"
              onClick={() => load(period)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-rose-700"
            >
              <RefreshCw className="h-4 w-4" /> {t('Thử lại')}
            </button>
          </div>
        ) : !shown || !me ? (
          <div role="status" aria-label="Đang tải" className="flex flex-1 items-center justify-center p-16">
            <Loader2 className="h-8 w-8 animate-spin text-rose-600" />
          </div>
        ) : (
          <>
            {/* Header: Period Switcher + Personal Progress */}
            <div className="shrink-0 space-y-4 border-b border-zinc-100 bg-gradient-to-r from-rose-50/70 via-white to-amber-50/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-zinc-500">
                  {t('Bảng xếp hạng & Tiến độ')}
                </h2>

                <div
                  role="group"
                  aria-label="Kỳ xếp hạng"
                  className="flex rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1"
                >
                  {PERIODS.map((p) => {
                    const active = period === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPeriod(p.id)}
                        className={`min-h-8 cursor-pointer rounded-full px-3.5 text-xs font-bold transition-colors ${
                          active
                            ? 'bg-white text-zinc-900 shadow-xs'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        {t(p.label)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl bg-zinc-900 px-3.5 py-2 text-white">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      {t('Hạng')}
                    </span>
                    <span className="text-xl font-black tabular-nums leading-tight">
                      {me.ranked && !me.hidden && me.rank ? me.rank : '–'}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold tabular-nums text-zinc-900">
                        {t('{xp} / {cap} XP hôm nay', { xp: me.xp.toLocaleString('vi-VN'), cap: DAILY_CAP_XP })}
                      </span>
                      {myStreak > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2 py-0.5 text-[11px] font-bold tabular-nums text-amber-800">
                          <Flame className="h-3 w-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                          {t('Chuỗi {n} ngày', { n: myStreak })}
                        </span>
                      )}
                    </div>

                    <div className="h-2 w-full max-w-md overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all duration-500"
                        style={{ width: `${xpPercent}%` }}
                      />
                    </div>

                    <p className="text-xs font-medium text-zinc-600">
                      {!me.ranked
                        ? t('Tài khoản quản trị không tham gia xếp hạng.')
                        : me.hidden
                          ? t('Bạn đang ẩn tên khỏi bảng xếp hạng công khai.')
                          : me.rank === 1
                            ? t('Đang dẫn đầu — thêm 20 XP để tạo cách biệt an toàn.')
                            : me.next
                              ? t('Chỉ cách {name} đúng {xp} XP', { name: me.next.name, xp: me.next.xp.toLocaleString('vi-VN') })
                              : t('Hoàn thành 1 bài học để ghi danh lên bảng xếp hạng.')}
                    </p>
                  </div>
                </div>

                <Link
                  href="/dictation"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-rose-700"
                >
                  {t('Luyện ngay')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:rgba(24,24,27,0.12)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-zinc-900/12">
              {rest.length > 0 ? (
                <ol start={4} className="divide-y divide-zinc-100/80">
                  {rest.map((s) => (
                    <li
                      key={s.rank}
                      className={`flex items-center gap-3 px-5 py-3 transition-colors ${
                        s.isMe ? 'bg-rose-50/70' : 'hover:bg-zinc-50/70'
                      }`}
                    >
                      <span className="w-8 shrink-0 text-center text-sm font-extrabold tabular-nums text-zinc-400">
                        {s.rank}
                      </span>
                      <Avatar name={s.name} src={s.avatar} className="h-9 w-9 text-xs" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-zinc-900">{s.name}</span>
                          {s.isMe && (
                            <span className="shrink-0 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              Bạn
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-3 text-xs text-zinc-500">
                          {s.streak > 0 && (
                            <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-amber-600">
                              <Flame className="h-3 w-3" aria-hidden="true" /> {s.streak} ngày
                            </span>
                          )}
                          <span className="tabular-nums">{s.minutes} phút</span>
                        </div>
                      </div>
                      <TrendingUp className="hidden h-4 w-4 shrink-0 text-emerald-500 sm:block" aria-hidden="true" />
                      <span className="w-24 shrink-0 text-right text-sm font-extrabold tabular-nums text-zinc-900">
                        {s.xp.toLocaleString('vi-VN')}{' '}
                        <span className="text-[11px] font-semibold text-zinc-400">XP</span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="p-5 sm:p-6">
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-zinc-900">{t('Cách tích XP nhanh hôm nay')}</h3>
                    <span className="text-xs text-zinc-400">{t('Chưa có người chơi ở hạng 4 trở đi')}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <Link
                      href="/dictation"
                      className="group flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/40 p-5 transition-colors hover:border-rose-300 hover:bg-rose-50/50"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100/80 text-rose-600">
                          <Headphones className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-zinc-900 group-hover:text-rose-700">
                            {t('Chép chính tả')}
                          </p>
                          <p className="text-xs text-zinc-500">{t('Hoàn thành 1 bài nghe')}</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-extrabold tabular-nums text-emerald-700">
                        +20 XP
                      </span>
                    </Link>

                    <Link
                      href="/speaking"
                      className="group flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/40 p-5 transition-colors hover:border-rose-300 hover:bg-rose-50/50"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-amber-700">
                          <Mic className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-zinc-900 group-hover:text-rose-700">
                            {t('Shadowing 5 câu')}
                          </p>
                          <p className="text-xs text-zinc-500">{t('Luyện phát âm cùng AI')}</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-extrabold tabular-nums text-emerald-700">
                        +25 XP
                      </span>
                    </Link>

                    <Link
                      href="/notes"
                      className="group flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/40 p-5 transition-colors hover:border-rose-300 hover:bg-rose-50/50"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100/80 text-sky-700">
                          <BookOpen className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-zinc-900 group-hover:text-rose-700">
                            {t('Ôn thẻ Sổ Tay')}
                          </p>
                          <p className="text-xs text-zinc-500">{t('Ghi nhớ nhanh kiến thức')}</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-extrabold tabular-nums text-emerald-700">
                        +10 XP
                      </span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => void copyInviteLink()}
                      className="group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/40 p-5 text-left transition-colors hover:border-rose-300 hover:bg-rose-50/50"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100/80 text-violet-700">
                          <UserPlus className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-zinc-900 group-hover:text-rose-700">
                            {copiedInvite ? t('Đã sao chép link mời!') : t('Mời bạn cùng đua')}
                          </p>
                          <p className="text-xs text-zinc-500">{t('Chia sẻ link giải đấu')}</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700">
                        {t('Cùng đua')}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="mt-auto flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-zinc-100 bg-[#FAFAFA] px-5 py-3.5 text-xs text-zinc-600 sm:text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums">
                  {t('{n} người đang đua · tối đa {cap} XP / ngày', { n: shown.players, cap: DAILY_CAP_XP })}
                </span>
                <span aria-hidden="true" className="text-zinc-300">·</span>
                <button
                  type="button"
                  onClick={() => void copyInviteLink()}
                  className="cursor-pointer font-bold text-rose-600 hover:underline"
                >
                  {copiedInvite ? t('Đã chép link mời') : t('Mời bạn đua cùng')}
                </button>
              </div>

              {me.ranked && (
                <label
                  title="Ẩn/hiện tên thật của bạn trên bảng xếp hạng công khai"
                  className="flex cursor-pointer select-none items-center gap-2.5 font-semibold text-zinc-700"
                >
                  <span>{t('Hiện tên tôi')}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!me.hidden}
                    disabled={saving}
                    onClick={() => void toggleHidden(!me.hidden)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors disabled:opacity-50 ${
                      !me.hidden ? 'bg-rose-600' : 'bg-zinc-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                        !me.hidden ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </label>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
