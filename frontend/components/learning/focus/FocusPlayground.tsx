"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Check, ChevronDown, ChevronRight, Coffee, Pause, MonitorPlay, Plane, Play, Sprout, TrainFront } from 'lucide-react';
import Link from 'next/link';
import { focusApi, type FocusSession } from '@/lib/focusApi';
import { currentOwner } from '@/lib/dictation/owner';
import { MODES, isMode, modeInfo, type FocusMode } from '@/lib/focus/modes';
import { minutesByMode, streakDays, todayMinutes } from '@/lib/focus/stats';
import { goalStatus, highlightedMode, ranFull, recentDays } from '@/lib/focus/hubView';
import { adoptOldFlight, formatClock, isPaused, loadRun, progressOf, remainingMs, type Run } from '@/lib/focus/timer';
import { useSessionState } from '@/lib/sessionState';
import { PlaceSession } from './PlaceSession';
import { CompanionPanel } from '../companion/CompanionPanel';
import type { ActiveTab } from '../types';
import './focus-scenes.css';

type Scene = 'hub' | 'companion' | FocusMode;
const sanitizeScene = (raw: unknown): Scene | undefined => (raw === 'hub' || raw === 'companion' || isMode(raw) ? (raw as Scene) : undefined);

const SCENE_IMAGES: Record<FocusMode, string> = {
  flight: '/images/focus/flight.jpg',
  train: '/images/focus/train.jpg',
  cafe: '/images/focus/cafe.jpg',
  library: '/images/focus/library.jpg',
  free: '/images/focus/free.jpg',
};


const DAY_COLUMNS = ['', 'sm:grid-cols-2', 'md:grid-cols-3', 'sm:grid-cols-2 xl:grid-cols-4'];

const PLACE_ICONS = { flight: Plane, train: TrainFront, cafe: Coffee, library: BookOpen, free: MonitorPlay } satisfies Record<FocusMode, unknown>;

const revealLog = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

/**
 * The focus playground: one page that offers several places to study in (a flight, a train ride, a café, the
 * library), each a timer with its own picture. They share the logbook, today's goal and the streak.
 */
export function FocusPlayground({
  dailyGoalMinutes = 25,
}: {
  onNavigate?: (tab: ActiveTab) => void;
  dailyGoalMinutes?: number;
}) {
  const [scene, setScene, restored] = useSessionState<Scene>('focus:scene', 'hub', sanitizeScene);
  const [history, setHistory] = useState<FocusSession[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [running, setRunning] = useState<Run | null>(null);
  const [tick, setTick] = useState(() => Date.now());
  const [showAllRecent, setShowAllRecent] = useState(false);
  // the log stays closed until it is asked for
  const [showLog, setShowLog] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    focusApi.getHistory().then(
      (rows) => {
        setHistory(rows);
        setNow(new Date());
      },
      () => setFailed(true),
    );
  }, []);

  // reload the numbers whenever the learner is back on the hub, so a session just finished shows at once
  useEffect(() => {
    if (!restored || isMode(scene)) return;
    load();
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    adoptOldFlight(window.localStorage, owner);
    setRunning(loadRun(window.localStorage, owner));
    setTick(Date.now());
  }, [restored, scene, load]);

  // the countdown of the big card, only while a session is going
  useEffect(() => {
    if (!running || isPaused(running)) return;
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  // a friend's invitation names the place to open
  useEffect(() => {
    if (!restored) return;
    const url = new URL(window.location.href);
    const invited = url.searchParams.get('place');
    if (!isMode(invited)) return;
    setScene(invited);
    url.searchParams.delete('place');
    url.searchParams.delete('invite');
    window.history.replaceState(window.history.state, '', url);
  }, [restored, setScene]);

  if (!restored) return <div className="min-h-96" aria-busy="true" />;

  if (isMode(scene)) return <PlaceSession mode={scene} onBack={() => setScene('hub')} />;

  // the character has its own one-row header, so the playground's title and goal step aside
  if (scene === 'companion') {
    return (
      <div className="w-full pb-28 animate-fade-up">
        <CompanionPanel
          tabs={<HubTabs scene={scene} onChange={setScene} />}
          session={
            <>
              <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-bold text-[var(--text-secondary)]">
                <span className={`h-2 w-2 rounded-full ${running ? 'bg-emerald-500' : 'bg-[var(--text-muted)]'}`} aria-hidden="true" />
                {running ? `${isPaused(running) ? 'Đang tạm dừng' : 'Đang học'} ở ${modeInfo(running.mode).name.toLowerCase()}` : 'Chưa có phiên học'}
              </span>
              <button
                type="button"
                onClick={() => setScene(running?.mode ?? 'hub')}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--brand)]/40 px-3.5 text-xs font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-light)] focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
              >
                {running ? 'Quay lại phiên học' : 'Vào phiên học'}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          }
        />
      </div>
    );
  }

  const rows = history ?? [];
  const today = todayMinutes(rows, now);
  const streak = streakDays(rows, now);
  const byMode = minutesByMode(rows);
  const recent = showAllRecent ? recentDays(rows, now, Infinity, Infinity) : recentDays(rows, now, 4, 4);
  const listed = recent.reduce((sum, day) => sum + day.rows.length, 0);
  const goal = Math.max(1, dailyGoalMinutes);
  const goalState = goalStatus(today, goal);
  const highlight = highlightedMode(running?.mode ?? null, rows);
  // the big card: the session under way, else the place studied in last, else the first one
  const hero = modeInfo(highlight?.mode ?? 'flight');
  const left = running ? remainingMs(running, tick) : 0;
  // time is up: the session is not under way any more, opening it only shows and saves the result
  const over = Boolean(running) && left <= 0;
  const openHero = () => setScene(hero.id);

  return (
    // the bottom padding keeps the last rows clear of the floating chat button
    <div className="w-full space-y-4 pb-28 animate-fade-up">
      {/* one row: title, the three areas, then today's goal */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]/90 px-4 py-2.5 backdrop-blur">
        <h1 className="text-xl font-black tracking-tight text-[var(--text-primary)]">Sân chơi tập trung</h1>
        <HubTabs scene={scene} onChange={setScene} />

        <section aria-label="Thống kê tập trung" className="flex w-full flex-col items-start gap-1.5 md:ml-auto md:w-auto md:items-end">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span data-testid="goal-label" className={`inline-flex items-center gap-1.5 font-bold tabular-nums ${history && goalState.reached ? 'text-emerald-700 dark:text-emerald-300' : 'text-[var(--text-primary)]'}`}>
              {history && goalState.reached && <Check className="h-4 w-4" aria-hidden="true" />}
              {history ? `${goalState.label} · ${goalState.detail}` : '–'}
            </span>
            <span className="font-semibold tabular-nums text-[var(--text-secondary)]">{history ? `${streak} ngày liên tiếp` : '–'}</span>
            {recent.length > 0 && (
              <button
                type="button"
                aria-expanded={showLog}
                aria-label="Nhật ký học gần đây"
                onClick={() => setShowLog((v) => !v)}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-1.5 text-xs font-bold text-[var(--brand-text)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
              >
                Nhật ký <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 transition-transform ${showLog ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>
          {/* a met goal needs no bar: the tick says it */}
          {!(history && goalState.reached) && (
            <div
              role="progressbar"
              aria-label="Tiến độ mục tiêu tập trung hôm nay"
              aria-valuemin={0}
              aria-valuemax={goal}
              aria-valuenow={Math.min(today, goal)}
              className="h-1.5 w-full min-w-64 overflow-hidden rounded-full bg-[var(--bg-muted)]"
            >
              <div className="h-full rounded-full bg-[var(--brand)] transition-all duration-300" style={{ width: `${history ? goalState.percent : 0}%` }} />
            </div>
          )}
          {failed && (
            <button type="button" onClick={load} className="cursor-pointer text-xs font-semibold text-amber-600 hover:underline dark:text-amber-300">
              Chưa tải được số liệu · Thử lại
            </button>
          )}
        </section>
      </header>

      <article onClick={openHero} className="group relative h-[clamp(250px,calc(40vh-3rem),320px)] cursor-pointer overflow-hidden rounded-3xl bg-slate-900 shadow-md">
        <img src={SCENE_IMAGES[hero.id]} alt={`Khung cảnh ${hero.name}`} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />
        {/* the button sits under the name, so the eye does not have to cross the whole picture */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-3 p-5 text-white md:px-8 md:py-6">
          <div className="min-w-0 space-y-2.5">
            {running ? (
              <span className={`inline-flex items-center gap-2 rounded-full border bg-black/50 px-3.5 py-1.5 text-sm font-semibold ${over ? 'border-emerald-400/60' : 'border-amber-400/60'}`}>
                <span className={`h-2 w-2 rounded-full ${over ? 'bg-emerald-400' : 'bg-amber-400'}`} aria-hidden="true" />
                <span className={over ? 'text-emerald-300' : 'text-amber-300'}>{over ? 'Đã xong' : isPaused(running) ? 'Đang tạm dừng' : 'Đang học'}</span> · {hero.name}
              </span>
            ) : highlight ? (
              <span data-testid="last-used" className="inline-flex rounded-full bg-black/55 px-3.5 py-1.5 text-sm font-semibold">Học gần nhất</span>
            ) : null}
            {running ? (
              <p className="flex items-baseline gap-3" role="timer" aria-live="off">
                {left > 0 ? (
                  <>
                    <span className="text-xl font-medium text-white/85">còn</span>
                    <span className="text-5xl font-black leading-none tabular-nums md:text-6xl">{formatClock(left)}</span>
                  </>
                ) : (
                  <span className="text-3xl font-black">Đủ giờ rồi 🎉</span>
                )}
              </p>
            ) : (
              <>
                <h2 className="text-3xl font-black">{hero.name}</h2>
                <p className="text-sm font-medium text-white/85">
                  Gợi ý {hero.suggested}
                  {history && byMode[hero.id] > 0 ? ` · Đã học ${byMode[hero.id]} phút` : ''}
                </p>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openHero();
            }}
            aria-label={over ? `Xem kết quả: ${hero.name}` : running ? `Tiếp tục: ${hero.name}` : `Vào học: ${hero.name}`}
            className={`inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl px-7 text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${running && !over ? 'bg-amber-500 text-slate-950 hover:bg-amber-400' : 'bg-[var(--brand)] text-[var(--text-inverse)] hover:brightness-110'}`}
          >
            {!over && <Play className="h-4 w-4 fill-current" aria-hidden="true" />}
            {over ? 'Xem kết quả' : running ? 'Tiếp tục' : 'Vào học'}
            {over && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
        {running && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
            <div className={`h-full ${over ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${Math.round(progressOf(running, tick) * 100)}%` }} />
          </div>
        )}
      </article>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.filter((m) => m.id !== hero.id).map((m) => (
          <article key={m.id} className="group relative h-[clamp(190px,28vh,290px)] overflow-hidden rounded-3xl bg-slate-900 shadow-sm">
            <img src={SCENE_IMAGES[m.id]} alt={`Khung cảnh ${m.name}`} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 text-white">
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold">{m.name}</h2>
                <p className="text-xs font-semibold tabular-nums text-white/85">{m.id === 'free' ? 'Tự gắn video của bạn' : `Hợp phiên ${m.suggested}`}</p>
              </div>
              </div>
            {/* at the top, where the floating chat button never sits on it */}
            <span className="pointer-events-none absolute right-3 top-3 flex h-9 w-9 items-center justify-center text-white" aria-hidden="true">
              <ChevronRight className="h-5 w-5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)] transition-transform group-hover:translate-x-0.5" />
            </span>
            {/* the whole card is one button */}
            <button
              type="button"
              onClick={() => setScene(m.id)}
              aria-label={`Vào học: ${m.name}`}
              title={m.blurb}
              className="absolute inset-0 cursor-pointer rounded-3xl focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-[var(--brand)]"
            />
          </article>
        ))}
      </div>

      {showLog && recent.length > 0 && (
        // opened from the header; brought into view, as it sits below the cards
        <section ref={revealLog} aria-label="Những lần học gần đây" className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="min-w-0 flex-1 text-sm font-extrabold text-[var(--text-primary)]">Nhật ký học gần đây</h2>
            {(showAllRecent || listed < rows.length) && (
              <button
                type="button"
                onClick={() => setShowAllRecent((v) => !v)}
                className="text-xs font-bold text-[var(--brand-text)] hover:underline cursor-pointer"
              >
                {showAllRecent ? 'Thu gọn' : `Xem cả ${rows.length} lần học`}
              </button>
            )}
          </div>
          {/* as many columns as there are days (four at most), so the card is filled edge to edge */}
          <div className={`grid items-start gap-x-10 gap-y-4 ${DAY_COLUMNS[Math.min(recent.length, DAY_COLUMNS.length) - 1]}`}>
            {recent.map((day) => (
              <div key={day.label}>
                <h3 className="pb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {day.label} <span className="tabular-nums text-[var(--brand-text)]">· {day.total} phút</span>
                </h3>
                <ul className="divide-y divide-[var(--border)]">
                  {day.rows.map((r) => {
                    const done = ranFull(r);
                    const Place = PLACE_ICONS[isMode(r.mode) ? r.mode : 'flight'];
                    return (
                      <li key={r.id} className="flex items-center gap-3 py-2 text-xs">
                        <span role="img" aria-label={done ? 'Học xong' : 'Dừng sớm'} title={done ? 'Học xong' : 'Dừng sớm'} className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${done ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>
                          {done ? <Place className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                        </span>
                        <b className="min-w-0 flex-1 truncate font-bold text-[var(--text-primary)]">{modeInfo(r.mode ?? 'flight').name}</b>
                        <span className="shrink-0 tabular-nums text-[var(--text-secondary)]">
                          {done ? `${r.actualMinutes} phút` : `${r.actualMinutes}/${r.targetMinutes} phút`}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {day.hidden > 0 && <p className="pl-9 pt-1 text-xs text-[var(--text-muted)]">+ {day.hidden} buổi nữa</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function HubTabs({ scene, onChange }: { scene: Scene; onChange: (s: Scene) => void }) {
  const tabs: { id: Scene; label: string }[] = [
    { id: 'hub', label: 'Không gian học' },
    { id: 'companion', label: 'Nhân vật & thú cưng' },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
    <div role="tablist" aria-label="Sân chơi tập trung" className="inline-flex max-w-full overflow-x-auto rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={scene === t.id}
          onClick={() => onChange(t.id)}
          className={`min-h-9 shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-4 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand)] ${scene === t.id ? 'bg-[var(--brand)] text-[var(--text-inverse)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
      {/* the farm is a page of its own, so this is a link and not a third tab */}
      <Link href="/farm" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--brand)]/40 bg-[var(--brand-light)] px-4 text-xs font-extrabold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand)] hover:text-[var(--on-brand)] focus-visible:outline-2 focus-visible:outline-[var(--brand)]">
        <Sprout className="h-4 w-4" aria-hidden="true" /> Nông trại <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}
