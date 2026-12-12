"use client";

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Coffee, Library, Loader2, Plane, RefreshCw, Sparkles, TrainFront, Users } from 'lucide-react';
import { focusApi, type CabinPassenger } from '@/lib/focusApi';
import { modeInfo } from '@/lib/focus/modes';
import { formatStudied, groupByMode, minutesSince, progressOf, totalMinutes } from '@/lib/focus/studyRoom';
import { Avatar } from '../leaderboard/Avatar';
import { focusRing, primaryButton } from '../dictation/PracticeParts';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]';
const REFRESH_MS = 20000;
const TICK_MS = 30000;

const MODE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  flight: Plane, train: TrainFront, cafe: Coffee, library: Library, free: Sparkles,
};

/** The shared study room: who is studying right now, in which place, and for how long. No messages: just company. */
export function StudyRoomView() {
  const [learners, setLearners] = useState<CabinPassenger[] | null>(null);
  const [failed, setFailed] = useState(false);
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

  const rooms = learners ? groupByMode(learners) : [];
  const me = learners?.some((l) => l.isMe) ?? false;
  const count = learners?.length ?? 0;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <header className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-lg font-extrabold text-[var(--text-primary)]">Phòng học chung</h1>
              <p className="flex items-center gap-2 text-sm text-[var(--text-muted)]" data-testid="room-count" aria-live="polite">
                {count > 0 && <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />}
                {learners === null ? 'Đang tìm bạn học cùng...' : count === 0 ? 'Chưa có ai đang học' : `${count} bạn đang học cùng lúc`}
              </p>
            </div>
          </div>
          <Link href="/flights" className={`${primaryButton} ${focusRing} inline-flex items-center gap-2`}>
            {me ? 'Quay lại chỗ ngồi' : 'Vào học cùng'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {count > 0 && (
          <dl className="mt-4 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-2xl bg-[var(--bg-subtle)] px-3 py-2">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Đang học</dt>
              <dd className="text-base font-extrabold text-[var(--text-primary)]">{count} người</dd>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] px-3 py-2">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Cả phòng đã học</dt>
              <dd className="text-base font-extrabold text-[var(--text-primary)]" data-testid="room-total">{formatStudied(totalMinutes(learners ?? [], now))}</dd>
            </div>
          </dl>
        )}
      </header>

      {failed && (
        <div role="alert" className={`${card} flex items-center justify-between gap-3 p-4 text-sm text-red-600 dark:text-red-300`}>
          <span>{learners ? 'Mất kết nối, đang hiển thị danh sách lần cập nhật cuối.' : 'Không tải được danh sách.'}</span>
          <button type="button" onClick={() => void load()} className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 font-bold hover:bg-[var(--bg-subtle)] ${focusRing}`}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Thử lại
          </button>
        </div>
      )}
      {learners === null && !failed && (
        <div className="flex justify-center py-10 text-[var(--text-muted)]"><Loader2 className="h-6 w-6 animate-spin" aria-label="Đang tải" /></div>
      )}
      {learners?.length === 0 && (
        <div className={`${card} p-8 text-center`}>
          <p className="font-bold text-[var(--text-primary)]">Phòng đang vắng</p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Hãy là người đầu tiên: chọn một chỗ ngồi và bắt đầu học, các bạn khác sẽ thấy bạn ở đây.</p>
        </div>
      )}

      {rooms.map(({ mode, learners: list }) => {
        const Icon = MODE_ICON[mode] ?? Plane;
        return (
          <section key={mode} aria-label={modeInfo(mode).name} className={`${card} p-4`}>
            <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              <Icon className="h-4 w-4" aria-hidden="true" /> {modeInfo(mode).name} · {list.length}
            </h2>
            <ul className="mt-3 divide-y divide-[var(--border)]">
              {list.map((l) => {
                const pct = Math.round(progressOf(l.startedAt, l.targetMinutes, now) * 100);
                return (
                  <li key={l.userId} className={`flex items-center gap-3 py-2.5 ${l.isMe ? 'rounded-2xl bg-[var(--brand-light)]/50 px-2' : ''}`} data-testid="room-learner">
                    <Avatar name={l.name} src={l.avatar} className="h-10 w-10 text-sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[var(--text-primary)]">{l.name}{l.isMe ? ' (bạn)' : ''}</p>
                      <p className="truncate text-xs text-[var(--text-muted)]">{l.topic || 'Đang tập trung học'}</p>
                      <div role="progressbar" aria-label={`Tiến độ của ${l.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                        <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <p className="shrink-0 text-right text-xs font-semibold text-[var(--text-secondary)]">
                      {formatStudied(minutesSince(l.startedAt, now))}
                      <span className="block font-normal text-[var(--text-muted)]">mục tiêu {l.targetMinutes} phút</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
