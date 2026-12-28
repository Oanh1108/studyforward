"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Armchair, ArrowRight, Check, Coffee, Copy, Library, Link2, Loader2, Plane, RefreshCw, Sparkles, TrainFront, UserPlus, X } from 'lucide-react';
import { focusApi, type CabinPassenger } from '@/lib/focusApi';
import { modeInfo } from '@/lib/focus/modes';
import { writeSession } from '@/lib/sessionState';
import { groupByMode } from '@/lib/focus/studyRoom';
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';
import { LearnerCard } from './LearnerCard';
import { Avatar } from '../leaderboard/Avatar';
import { QuietRoom } from './QuietRoom';
import { useCamera } from '../../presence/CameraButton';
import { useCameras } from './useCameras';
import { EmptyRoom, PLACES } from './EmptyRoom';
import { useInvite } from './useInvite';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]';
/** Tiles to a row on a wide screen. */
const ACROSS = 4;
/** Up to this many, each learner gets a large card instead of a tile among empty seats. */
const QUIET = 2;
const REFRESH_MS = 20000;
const TICK_MS = 30000;

const MODE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  flight: Plane, train: TrainFront, cafe: Coffee, library: Library, free: Sparkles,
};

/** One learner's picture, large, over the room. Closes with its button, Escape or a click beside it. */
function BigPicture({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={t('Xem camera to')}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      // the width also follows the height of the screen, so a 4:3 picture always fits
      className="m-auto w-[min(60rem,94vw,108vh)] max-w-none overflow-visible bg-transparent p-0 backdrop:bg-black/75"
    >
      <div className="flex justify-end pb-2">
        <button type="button" onClick={() => dialog.current?.close()} aria-label={t('Đóng')} title={t('Đóng')} className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 ${focusRing}`}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <ul>{children}</ul>
    </dialog>
  );
}

/** The shared study room: who is studying right now, in which place, and for how long. No messages: just company. */
export function StudyRoomView({ tabs, banner }: { tabs?: React.ReactNode; banner?: React.ReactNode } = {}) {
  const t = useT();
  const [learners, setLearners] = useState<CabinPassenger[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [askedSeat, setAskedSeat] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setLearners(await focusApi.listCabin());
      setFailed(false);
    } catch {
      setFailed(true); // keep the last list on screen: an outage is not an empty room
    }
    setNow(Date.now());
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const poll = window.setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    const tick = window.setInterval(() => setNow(Date.now()), TICK_MS);
    const onVisible = () => { if (!document.hidden) void load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  const cameras = useCameras();
  const camera = useCamera();
  const hasPicture = (l: CabinPassenger) => Boolean(cameras.of(l.userId) || (l.isMe && camera.on));
  const [openId, setOpenId] = useState<number | null>(null);
  const big = learners?.find((l) => l.userId === openId && hasPicture(l));
  // the camera went off or the learner left: do not spring open again when it comes back
  if (openId !== null && !big) setOpenId(null);
  const tile = (l: CabinPassenger, large: boolean, fill = false) => (
    <LearnerCard
      fill={fill}
      key={l.userId}
      learner={l}
      now={now}
      large={large}
      picture={cameras.of(l.userId)}
      onOpen={!large && hasPicture(l) ? () => setOpenId(l.userId) : undefined}
      onReport={() => void cameras.report(l.userId, l.name)}
      onBlock={isAdmin ? () => void cameras.block(l.userId, l.name) : undefined}
    />
  );
  const { isAdmin } = useAuth();
  const rooms = learners ? groupByMode(learners) : [];
  const mine = learners?.find((l) => l.isMe);
  const me = Boolean(mine);
  // the link leads to where this learner is sitting, if they are
  const { copied, manual, invite } = useInvite(mine ? (mine.mode ?? 'flight') : undefined);
  const count = learners?.length ?? 0;
  const quiet = count > 0 && count <= QUIET;
  // one place only: its tiles take half the height of the screen
  const single = rooms.length === 1;

  return (
    <div className={`w-full space-y-6 rounded-3xl border border-zinc-200/70 bg-white p-5 pb-24 shadow-2xs sm:p-6 ${quiet || single ? 'lg:pb-6' : ''}`}>
      <header className="space-y-3 border-b border-zinc-100 pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-black tracking-tight text-zinc-900">{t('Phòng học chung')}</h1>
              <span
                data-testid="room-count"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${count > 0 ? 'animate-pulse bg-emerald-500' : 'bg-zinc-400'}`}
                />
                {learners === null
                  ? t('Đang tìm bạn học...')
                  : count === 0
                    ? t('0 bạn đang học')
                    : me && count === 1
                      ? t('Bạn đang học một mình')
                      : t('{count} bạn đang học', { count })}
              </span>
            </div>
            <p className="text-sm text-zinc-500">{t('Chọn một góc học yên tĩnh để giữ nhịp tập trung cùng cộng đồng.')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {tabs}
            {count === 0 && (
              <button
                type="button"
                onClick={() => void invite()}
                className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-zinc-900 px-4 text-xs font-bold text-white transition-colors hover:bg-zinc-800 sm:text-sm ${focusRing}`}
              >
                {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
                {copied ? t('Đã sao chép link') : t('Mời bạn')}
              </button>
            )}
            {(count > 0 || me) && (
              <Link
                href="/flights"
                className={`inline-flex h-10 items-center gap-2 rounded-full bg-zinc-900 px-4 text-xs font-bold text-white transition-colors hover:bg-zinc-800 sm:text-sm ${focusRing}`}
              >
                {me ? t('Quay lại chỗ ngồi') : t('Vào học cùng {count} bạn', { count })} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        {manual && (
          <label className="block text-sm text-zinc-600">
            {t('Sao chép link này và gửi cho bạn bè:')}
            <input readOnly value={manual} onFocus={(e) => e.currentTarget.select()} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900" />
          </label>
        )}
      </header>
      {banner}

      {failed && (
        <div role="alert" className={`${card} flex items-center justify-between gap-3 p-4 text-sm text-red-600 dark:text-red-300`}>
          <span>{learners ? t('Mất kết nối, đang hiển thị danh sách lần cập nhật cuối.') : t('Không tải được danh sách.')}</span>
          <button type="button" onClick={() => void load()} className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 font-bold hover:bg-[var(--bg-subtle)] ${focusRing}`}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> {t('Thử lại')}
          </button>
        </div>
      )}
      {learners === null && !failed && (
        <div className="flex justify-center py-10 text-[var(--text-muted)]"><Loader2 className="h-6 w-6 animate-spin" aria-label={t('Đang tải')} /></div>
      )}
      {learners?.length === 0 && <EmptyRoom />}

      {quiet && learners && (
        <QuietRoom
          learners={learners}
          pictureOf={cameras.of}
          onOpen={(l) => (hasPicture(l) ? () => setOpenId(l.userId) : undefined)}
          onReport={(l) => void cameras.report(l.userId, l.name)}
          onBlock={isAdmin ? (l) => void cameras.block(l.userId, l.name) : undefined}
          copied={copied}
          onInvite={() => void invite()}
        />
      )}

      {!quiet && rooms.map(({ mode, learners: list }, n) => {
        const Icon = MODE_ICON[mode] ?? Plane;
        // the learners and the invitation, then empty seats to the end of the row
        const used = list.length + 1;
        const seats = n !== rooms.length - 1 ? 0 : (ACROSS - (used % ACROSS)) % ACROSS;
        return (
          <section key={mode} aria-label={t(modeInfo(mode).name)} className="space-y-3">
            <div className="flex items-center justify-between gap-3 px-1">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]">
                <Icon className="h-4 w-4" aria-hidden="true" /> {t(modeInfo(mode).name)}
                <span className="rounded-full bg-[var(--bg-card)] px-2 py-0.5 text-xs text-[var(--text-secondary)]">{list.length}</span>
              </h2>
              {/* only for someone not studying yet: starting elsewhere would replace the run in progress */}
              {!me && (
                <Link href="/flights" onClick={() => writeSession('focus:scene', mode)} className={`${quietButton} !min-h-9 !bg-[var(--bg-card)]`}>
                  {t('Ngồi cùng')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
            {/* four to a row; a picture opens large when picked */}
            <ul className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${!single ? '' : me ? 'lg:auto-rows-[minmax(12rem,calc((100dvh-15rem)/2))]' : 'lg:auto-rows-[minmax(12rem,calc((100dvh-19rem)/2))]'}`}>
              {list.map((l) => tile(l, false, single))}
              {/* an empty seat is a way to fill it */}
              {Array.from({ length: seats }, (_, seat) => (
                <li key={`seat-${seat}`} className="hidden lg:flex">
                  <button type="button" onClick={() => { setAskedSeat(seat); void invite(); }} aria-label={t('Mời bạn vào chỗ trống')} title={t('Sao chép link mời')} className={`flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-card)]/50 text-xs font-semibold text-[var(--text-muted)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--bg-card)] hover:text-[var(--brand-text)] ${single ? '' : 'aspect-[4/3]'} ${focusRing}`}>
                    {copied && askedSeat === seat ? <Check className="h-6 w-6" aria-hidden="true" /> : <Armchair className="h-6 w-6" aria-hidden="true" />}
                    {copied && askedSeat === seat ? t('Đã sao chép link') : t('+ Mời bạn')}
                  </button>
                </li>
              ))}
              {n === rooms.length - 1 && (
                <li className="col-span-2 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--brand)]/50 bg-[var(--bg-card)] p-3 text-center sm:col-span-1">
                  <p className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]"><Link2 className="h-4 w-4 text-[var(--brand-text)]" aria-hidden="true" /> {t('Rủ bạn vào học cùng')}</p>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{t('Gửi link để bạn bè vào học và giữ nhịp tập trung cùng bạn.')}</p>
                  <button type="button" onClick={() => void invite()} className={`${quietButton} !min-h-9`}>
                    {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                    {copied ? t('Đã sao chép link') : t('Sao chép link mời')}
                  </button>
                </li>
              )}
            </ul>
          </section>
        );
      })}

      {/* a quiet room has the space for what else there is to do here */}
      {!me && !quiet && count > 0 && count < ACROSS && (
        // only for someone not studying yet: starting elsewhere would replace the run in progress
        <nav aria-label={t('Chọn một góc học')} className="flex flex-wrap gap-2">
          {PLACES.map(({ mode }) => {
            const here = learners?.filter((l) => (l.mode ?? 'flight') === mode) ?? [];
            return (
              <Link
                key={mode}
                href="/flights"
                onClick={() => writeSession('focus:scene', mode)}
                className={`${card} ${focusRing} flex items-center gap-2.5 !rounded-2xl p-1.5 pr-4 hover:border-[var(--brand)]`}
              >
                <img src={`/images/focus/${mode}.jpg`} alt="" className="h-10 w-14 rounded-xl object-cover" />
                <span>
                  <span className="block text-sm font-bold text-[var(--text-primary)]">{t(modeInfo(mode).name)}</span>
                  <span className="block text-xs text-[var(--text-muted)]">{here.length ? t('{count} bạn đang học', { count: here.length }) : t('Chưa có ai')}</span>
                </span>
                {here.length > 0 && (
                  <span className="flex -space-x-2" aria-hidden="true">
                    {here.slice(0, 3).map((l) => (
                      <span key={l.userId} className="flex rounded-full bg-white ring-2 ring-[var(--bg-card)]">
                        <Avatar name={l.name} src={l.avatar} className="h-7 w-7 text-[11px]" />
                      </span>
                    ))}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      )}

      {big && <BigPicture key={big.userId} onClose={() => setOpenId(null)}>{tile(big, true)}</BigPicture>}
    </div>
  );
}
