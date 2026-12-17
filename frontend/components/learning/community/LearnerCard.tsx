"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CameraOff, Flag, MessageCircle } from 'lucide-react';
import { chatLink } from '@/lib/messages';
import type { CabinPassenger } from '@/lib/focusApi';
import { countedTo, formatStudied, minutesSince, progressOf } from '@/lib/focus/studyRoom';
import { stopCamera } from '@/lib/focus/camera';
import { BlurToggle, CameraButton, useCamera } from '../../presence/CameraButton';
import { SelfVideo } from '../../presence/CameraSelfView';
import { Avatar } from '../leaderboard/Avatar';
import { focusRing, quietButton } from '../dictation/PracticeParts';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]';
export const roundButton = `relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/60 text-white hover:bg-black/80 ${focusRing}`;

/** Opens a chat with the learner; they need not be friends. */
export function MessageLink({ learner, className, label }: { learner: CabinPassenger; className: string; label?: string }) {
  return (
    <Link href={chatLink(learner)} aria-label={`Nhắn tin cho ${learner.name}`} title="Nhắn tin" className={className}>
      <MessageCircle className="h-4 w-4" aria-hidden="true" />
      {label}
    </Link>
  );
}

/** How long ago a still was taken, counted up between refreshes. */
export function Freshness({ takenAt }: { takenAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.round((now - takenAt) / 1000));
  return <>{seconds < 1 ? 'vừa xong' : `${seconds} giây trước`}</>;
}

export function LearnerCard({
  learner: l,
  now,
  picture,
  onReport,
  onBlock,
  onOpen,
  large = false,
  fill = false,
}: {
  learner: CabinPassenger;
  now: number;
  /** The learner's live still, if their camera is on. `reports` is told to admins only. */
  picture?: { frame: string; takenAt: number; reports?: number };
  onReport: () => void;
  onBlock?: () => void;
  /** Shows the picture large; only a card with a picture can be opened. */
  onOpen?: () => void;
  large?: boolean;
  /** On a wide screen the tile takes the height of its row instead of keeping 4:3. */
  fill?: boolean;
}) {
  const camera = useCamera();
  // one's own card moves as the camera does; the others only get the stills
  const self = Boolean(l.isMe && camera.on);
  const pct = Math.round(progressOf(l.startedAt, l.targetMinutes, countedTo(l, now)) * 100);
  const studied = minutesSince(l.startedAt, countedTo(l, now));
  const left = Math.max(0, l.targetMinutes - studied);
  const name = `${l.name}${l.isMe ? ' (bạn)' : ''}`;
  const doing = l.paused ? 'Đang nghỉ' : l.topic || 'Đang tập trung học';

  if (picture || self) {
    return (
      <li data-testid="room-learner" className={`${card} relative aspect-[4/3] w-full self-stretch overflow-hidden !rounded-2xl !bg-black ${fill ? 'lg:aspect-auto' : ''} ${l.isMe ? '!border-[var(--brand)]/60' : ''}`}>
        {self ? <SelfVideo className="h-full" /> : <img src={picture?.frame} alt={`Camera của ${l.name}`} className="h-full w-full object-cover" />}

        {/* under the badges and buttons, which keep their own clicks */}
        {onOpen && <button type="button" onClick={onOpen} aria-label={`Xem to: ${name}`} title="Bấm để xem to" className={`absolute inset-0 cursor-zoom-in rounded-2xl ${focusRing} !outline-offset-[-3px]`} />}

        <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-red-500" />
          {self || !picture ? 'Đang phát' : <Freshness takenAt={picture.takenAt} />}
        </span>

        <div className="absolute right-2 top-2 flex gap-1.5">
          {self && <BlurToggle />}
          {self && (
            <button type="button" onClick={() => stopCamera()} aria-label="Tắt camera" title="Tắt camera" className={roundButton}>
              <CameraOff className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {!l.isMe && <MessageLink learner={l} className={roundButton} />}
          {!l.isMe && (
            <button type="button" onClick={onReport} aria-label="Báo cáo" title="Báo cáo camera này" className={roundButton}>
              <Flag className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {!l.isMe && onBlock && (
            <button type="button" onClick={onBlock} aria-label="Tắt camera của người này" title="Tắt camera của người này" className={roundButton}>
              <CameraOff className="h-4 w-4" aria-hidden="true" />
              {Boolean(picture?.reports) && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold">
                  {picture?.reports}
                </span>
              )}
            </button>
          )}
        </div>

        <div className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent text-white ${large ? 'px-5 pb-5 pt-14' : 'px-2.5 pb-2.5 pt-8'}`}>
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className={`truncate font-bold ${large ? 'text-base' : 'text-xs'}`}>{name}</p>
              <p className={`truncate text-white/80 ${large ? 'text-sm' : 'text-[11px]'}`}>{doing}</p>
            </div>
            <p className={`shrink-0 font-bold tabular-nums ${large ? 'text-sm' : 'text-[11px]'}`}>{left > 0 ? `Còn ${left} phút` : 'Đã đạt mục tiêu'}</p>
          </div>
        </div>
        <div role="progressbar" aria-label={`Tiến độ của ${l.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
          <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </li>
    );
  }

  // the same 4:3 tile as one with a camera, so turning it on does not move the room around
  return (
    <li data-testid="room-learner" className={`${card} flex flex-col !rounded-2xl p-3 sm:aspect-[4/3] sm:self-stretch ${fill ? 'lg:aspect-auto' : ''} ${l.isMe ? '!border-[var(--brand)]/50' : ''}`}>
      <div className={`flex flex-1 flex-col items-center justify-center text-center ${l.paused ? 'opacity-60' : ''}`}>
        <Avatar name={l.name} src={l.avatar} className="h-12 w-12 text-base" />
        <p className="mt-1.5 w-full truncate text-sm font-bold text-[var(--text-primary)]">{name}</p>
        <p className="w-full truncate text-xs text-[var(--text-muted)]">{doing}</p>
        {l.isMe && !l.paused && <CameraButton className={`${quietButton} mt-2 !min-h-8 !px-3 !py-1 !text-xs`} />}
        {!l.isMe && <MessageLink learner={l} label="Nhắn tin" className={`${quietButton} mt-2 !min-h-8 !px-3 !py-1 !text-xs`} />}
      </div>
      <div role="progressbar" aria-label={`Tiến độ của ${l.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-2 h-1.5 shrink-0 overflow-hidden rounded-full bg-[var(--bg-muted)]">
        <div className={`h-full rounded-full transition-all ${l.paused ? 'bg-[var(--text-muted)]/50' : 'bg-[var(--brand)]'}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-center text-xs text-[var(--text-muted)]">
        <b className="font-bold text-[var(--text-primary)]">{formatStudied(studied)}</b> · {left > 0 ? `còn ${left} phút` : 'đã đạt mục tiêu'}
      </p>
    </li>
  );
}
