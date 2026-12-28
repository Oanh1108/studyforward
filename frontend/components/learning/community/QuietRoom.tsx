"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CameraOff, Check, ChevronRight, Copy, Flag, UserRound } from 'lucide-react';
import type { CabinPassenger } from '@/lib/focusApi';
import { modeInfo, type FocusMode } from '@/lib/focus/modes';
import { countedTo, minutesSince, progressOf } from '@/lib/focus/studyRoom';
import { formatClock } from '@/lib/focus/timer';
import { stopCamera } from '@/lib/focus/camera';
import { writeSession } from '@/lib/sessionState';
import { useT } from '@/lib/i18n/useT';
import { BlurToggle, CameraButton, useCamera } from '../../presence/CameraButton';
import { SelfVideo } from '../../presence/CameraSelfView';
import { Avatar } from '../leaderboard/Avatar';
import { focusRing, quietButton } from '../dictation/PracticeParts';
import { PLACES } from './EmptyRoom';
import { Freshness, MessageLink, roundButton } from './LearnerCard';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]';
const placeOf = (l: CabinPassenger) => (l.mode ?? 'flight') as FocusMode;

type Picture = { frame: string; takenAt: number; reports?: number };

/** One learner over the picture of their place (or their camera), with the time they have left in big figures. */
function Hero({
  learner: l,
  picture,
  pair,
  join,
  onOpen,
  onReport,
  onBlock,
}: {
  learner: CabinPassenger;
  picture?: Picture;
  /** Two share the width, so the figures are smaller. */
  pair: boolean;
  /** The viewer is not studying yet and may sit down here. */
  join: boolean;
  onOpen?: () => void;
  onReport: () => void;
  onBlock?: () => void;
}) {
  const t = useT();
  const camera = useCamera();
  const self = Boolean(l.isMe && camera.on);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const mode = placeOf(l);
  const until = countedTo(l, now);
  const leftMs = Math.max(0, l.startedAt + l.targetMinutes * 60_000 - until);
  const studied = Math.min(l.targetMinutes, minutesSince(l.startedAt, until));
  const pct = Math.round(progressOf(l.startedAt, l.targetMinutes, until) * 100);
  const name = `${l.name}${l.isMe ? ` (${t('bạn')})` : ''}`;
  const doing = l.paused ? t('Đang nghỉ') : l.topic || t('Đang tập trung học');

  return (
    <li data-testid="room-learner" className="relative flex min-h-80 flex-col justify-between gap-4 overflow-hidden rounded-3xl bg-slate-900 p-4 text-white lg:min-h-0">
      {self ? (
        <SelfVideo className="absolute inset-0 h-full w-full" />
      ) : (
        <img src={picture?.frame ?? `/images/focus/${mode}.jpg`} alt={picture ? t('Camera của {name}', { name: l.name }) : ''} className="absolute inset-0 h-full w-full object-cover" />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/55" />
      {/* under the badges and buttons, which keep their own clicks */}
      {onOpen && <button type="button" onClick={onOpen} aria-label={t('Xem to: {name}', { name })} title={t('Bấm để xem to')} className={`absolute inset-0 cursor-zoom-in rounded-3xl ${focusRing} !outline-offset-[-3px]`} />}

      <div className="pointer-events-none relative flex items-start justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-black/55 px-3 py-1 text-xs font-bold">{t(modeInfo(mode).name)}</span>
          {(picture || self) && (
            <span className="flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-red-500" />
              {self || !picture ? t('Đang phát') : <Freshness takenAt={picture.takenAt} />}
            </span>
          )}
        </span>
        <span className="pointer-events-auto flex gap-1.5">
          {self && <BlurToggle />}
          {self && (
            <button type="button" onClick={() => stopCamera()} aria-label={t('Tắt camera')} title={t('Tắt camera')} className={roundButton}>
              <CameraOff className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {!l.isMe && <MessageLink learner={l} className={roundButton} />}
          {picture && !l.isMe && (
            <button type="button" onClick={onReport} aria-label={t('Báo cáo')} title={t('Báo cáo camera này')} className={roundButton}>
              <Flag className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {picture && !l.isMe && onBlock && (
            <button type="button" onClick={onBlock} aria-label={t('Tắt camera của người này')} title={t('Tắt camera của người này')} className={roundButton}>
              <CameraOff className="h-4 w-4" aria-hidden="true" />
              {Boolean(picture.reports) && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold">{picture.reports}</span>
              )}
            </button>
          )}
        </span>
      </div>

      <div className="pointer-events-none relative mx-auto w-full max-w-xs text-center">
        {leftMs > 0 ? (
          <>
            <p className="text-sm font-semibold text-white/85">{t('còn')}</p>
            <p role="timer" aria-live="off" className={`font-black leading-none tabular-nums ${pair ? 'text-5xl' : 'text-6xl sm:text-7xl'}`}>{formatClock(leftMs)}</p>
          </>
        ) : (
          <p className="text-3xl font-black">{t('Đã đạt mục tiêu')}</p>
        )}
        <div role="progressbar" aria-label={t('Tiến độ của {name}', { name: l.name })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-3 h-2 overflow-hidden rounded-full bg-white/25">
          <div className={`h-full rounded-full transition-all ${l.paused ? 'bg-white/60' : 'bg-emerald-400'}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1.5 text-xs font-bold tabular-nums text-white/85">{t('{studied} / {target} phút', { studied, target: l.targetMinutes })}</p>
      </div>

      <div className="pointer-events-none relative flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {/* the avatar's tint needs something light under it on a dark picture */}
          <span className="flex shrink-0 rounded-full bg-white">
            <Avatar name={l.name} src={l.avatar} className="h-11 w-11 text-base" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold">{name}</p>
            <p className="truncate text-xs text-white/80">{doing}</p>
          </div>
        </div>
        <span className="pointer-events-auto">
          {l.isMe && !l.paused && !self && <CameraButton className={`${quietButton} !min-h-9 !border-transparent !bg-white !text-xs !text-slate-900`} />}
          {join && (
            <Link href="/flights" onClick={() => writeSession('focus:scene', mode)} className={`${quietButton} !min-h-9 !border-transparent !bg-white !text-xs !text-slate-900`}>
              {t('Ngồi cùng')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </span>
      </div>
    </li>
  );
}

/** A room with one or two learners: them, large, with a single invitation and the other places beside them. */
export function QuietRoom({
  learners,
  pictureOf,
  onOpen,
  onReport,
  onBlock,
  copied,
  onInvite,
}: {
  learners: CabinPassenger[];
  pictureOf: (userId: number) => Picture | undefined;
  /** Returns the way to open a learner's picture large, when there is one. */
  onOpen: (l: CabinPassenger) => (() => void) | undefined;
  onReport: (l: CabinPassenger) => void;
  onBlock?: (l: CabinPassenger) => void;
  copied: boolean;
  onInvite: () => void;
}) {
  const t = useT();
  const studying = learners.some((l) => l.isMe);
  // one's own card comes first
  const shown = [...learners].sort((a, b) => Number(Boolean(b.isMe)) - Number(Boolean(a.isMe)));
  const pair = shown.length > 1;
  const others = PLACES.filter(({ mode }) => mode !== placeOf(shown[0])).slice(0, 3);
  const row = 'flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1 pr-3';

  return (
    <div className="grid grid-cols-1 gap-4 lg:h-[clamp(22rem,calc(100dvh-9rem),36rem)] lg:grid-cols-3">
      <ul className={`grid min-h-0 gap-3 lg:col-span-2 ${pair ? 'sm:grid-cols-2' : ''}`}>
        {shown.map((l) => (
          <Hero
            key={l.userId}
            learner={l}
            pair={pair}
            join={!studying}
            picture={pictureOf(l.userId)}
            onOpen={onOpen(l)}
            onReport={() => onReport(l)}
            onBlock={onBlock ? () => onBlock(l) : undefined}
          />
        ))}
      </ul>

      <div className="flex min-h-0 flex-col gap-3">
        <section aria-labelledby="room-invite" className={`${card} space-y-2 p-3.5`}>
          <h2 id="room-invite" className="text-sm font-extrabold text-[var(--text-primary)]">{t('Rủ bạn vào học cùng')}</h2>
          <div className="flex gap-2" aria-hidden="true">
            {[0, 1, 2].map((seat) => (
              <span key={seat} className="flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-[var(--brand)]/40 bg-[var(--brand-light)] text-[var(--brand-text)]">
                <UserRound className="h-4 w-4" />
              </span>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{t('Gửi link để bạn bè vào ngồi học cùng bạn.')}</p>
          <button type="button" onClick={onInvite} className={`${quietButton} !min-h-9 w-full justify-center`}>
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {copied ? t('Đã sao chép link') : t('Sao chép link mời')}
          </button>
        </section>

        <section aria-labelledby="room-places" className={`${card} space-y-2 p-3.5`}>
          <h2 id="room-places" className="text-sm font-extrabold text-[var(--text-primary)]">{t('Góc học khác')}</h2>
          <ul className="space-y-1">
            {others.map(({ mode }) => {
              const here = learners.filter((l) => placeOf(l) === mode).length;
              const body = (
                <>
                  <img src={`/images/focus/${mode}.jpg`} alt="" className="h-8 w-11 shrink-0 rounded-xl object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-extrabold text-[var(--text-primary)]">{t(modeInfo(mode).name)}</span>
                    <span className="block text-[11px] text-[var(--text-muted)]">{here ? t('{count} bạn đang học', { count: here }) : t('Chưa có ai')}</span>
                  </span>
                </>
              );
              return (
                <li key={mode}>
                  {/* starting elsewhere would replace the session in progress, so there is no way there while studying */}
                  {studying ? (
                    <div className={row}>{body}</div>
                  ) : (
                    <Link href="/flights" onClick={() => writeSession('focus:scene', mode)} className={`${row} ${focusRing} hover:border-[var(--brand)]`}>
                      {body}
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
