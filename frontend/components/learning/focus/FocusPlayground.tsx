"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Check, Clock, Flame, Play, Sparkles, Target } from 'lucide-react';
import { focusApi, type FocusSession } from '@/lib/focusApi';
import { currentOwner } from '@/lib/dictation/owner';
import { MODES, isMode, modeInfo, type FocusMode } from '@/lib/focus/modes';
import { minutesByMode, streakDays, todayMinutes } from '@/lib/focus/stats';
import { goalStatus, highlightedMode } from '@/lib/focus/hubView';
import { loadRun } from '@/lib/focus/timer';
import { useSessionState } from '@/lib/sessionState';
import { FocusTimerView } from './FocusTimerView';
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

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });

function hasActiveFlightSession(storage: Storage): boolean {
  try {
    const raw = storage.getItem('sf_focus_session');
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { status?: unknown; targetMinutes?: unknown };
    return (parsed.status === 'running' || parsed.status === 'paused') && typeof parsed.targetMinutes === 'number';
  } catch {
    return false;
  }
}

/**
 * The focus playground: one page that offers several places to study in (a flight, a train ride, a café, the
 * library), each a timer with its own picture. They share the logbook, today's goal and the streak.
 */
export function FocusPlayground({
  onNavigate,
  dailyGoalMinutes = 25,
}: {
  onNavigate?: (tab: ActiveTab) => void;
  dailyGoalMinutes?: number;
}) {
  const [scene, setScene, restored] = useSessionState<Scene>('focus:scene', 'hub', sanitizeScene);
  const [history, setHistory] = useState<FocusSession[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [runningMode, setRunningMode] = useState<FocusMode | null>(null);
  const [showAllRecent, setShowAllRecent] = useState(false);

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
    if (!restored || scene !== 'hub') return;
    load();
    const stored = loadRun(window.localStorage, currentOwner(window.localStorage, window.sessionStorage));
    setRunningMode(stored ? stored.mode : hasActiveFlightSession(window.localStorage) ? 'flight' : null);
  }, [restored, scene, load]);

  if (!restored) return <div className="min-h-96" aria-busy="true" />;

  if (scene === 'flight') {
    return <FocusTimerView onNavigate={onNavigate} onBack={() => setScene('hub')} />;
  }
  if (scene !== 'hub' && scene !== 'companion') return <PlaceSession mode={scene} onBack={() => setScene('hub')} />;

  const rows = history ?? [];
  const today = todayMinutes(rows, now);
  const streak = streakDays(rows, now);
  const byMode = minutesByMode(rows);
  const recent = rows.slice(0, showAllRecent ? 20 : 5);
  const goal = Math.max(1, dailyGoalMinutes);
  const goalState = goalStatus(today, goal);
  const highlight = highlightedMode(runningMode, rows);

  return (
    // the bottom padding keeps the last rows clear of the floating chat button
    <div className="w-full space-y-5 pb-28 animate-fade-up">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)] [text-shadow:0_1px_10px_var(--bg-card)]">Sân chơi tập trung</h1>
          <p className="mt-1 text-sm font-medium text-[var(--text-primary)]/85 [text-shadow:0_1px_8px_var(--bg-card)]">
            Chọn một không gian để học không gián đoạn: mỗi nơi một khung cảnh, cùng một đồng hồ.
          </p>
        </div>

        {runningMode && (
          <button
            type="button"
            onClick={() => setScene(runningMode)}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-700 transition-colors hover:bg-amber-500/25 dark:text-amber-300 sm:self-auto cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            Đang học ở {modeInfo(runningMode).name.toLowerCase()} · Vào lại <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </header>

      <HubTabs scene={scene} onChange={setScene} />

      {scene === 'companion' ? (
        <CompanionPanel />
      ) : (
        <>
      <section
        aria-label="Thống kê tập trung"
        className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-5 py-4 sm:flex-row sm:items-center sm:gap-10"
      >
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-lg font-extrabold leading-tight tabular-nums text-[var(--text-primary)]">
                {history ? `${today} phút` : '–'}
              </div>
              <div className="text-xs text-[var(--text-muted)]">học hôm nay</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-300">
              <Flame className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-lg font-extrabold leading-tight tabular-nums text-[var(--text-primary)]">
                {history ? `${streak} ngày` : '–'}
              </div>
              <div className="text-xs text-[var(--text-muted)]">chuỗi liên tiếp</div>
            </div>
          </div>
        </div>

        <div className="flex min-w-[220px] flex-col gap-1.5 sm:flex-1">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
              <Target className="h-3.5 w-3.5 text-[var(--brand-text)]" aria-hidden="true" /> Mục tiêu hôm nay
            </span>
            <span data-testid="goal-label" className={`inline-flex items-center gap-1 font-bold tabular-nums ${history && goalState.reached ? 'text-emerald-700 dark:text-emerald-300' : 'text-[var(--text-primary)]'}`}>
              {history && goalState.reached && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              {history ? `${goalState.label} · ${goalState.detail}` : '–'}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Tiến độ mục tiêu tập trung hôm nay"
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(today, goal)}
            className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${history && goalState.reached ? 'bg-emerald-500' : 'bg-[var(--brand)]'}`}
              style={{ width: `${history ? goalState.percent : 0}%` }}
            />
          </div>
          {failed && (
            <button
              type="button"
              onClick={load}
              className="self-end text-xs font-semibold text-amber-600 hover:underline dark:text-amber-300 cursor-pointer"
            >
              Chưa tải được số liệu · Thử lại
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {MODES.map((m) => {
          const isRunning = runningMode === m.id;
          // one card stands out: the place in progress, else the one studied in last
          const isLast = !isRunning && !runningMode && highlight?.why === 'last' && highlight.mode === m.id;
          return (
            <article
              key={m.id}
              onClick={() => setScene(m.id)}
              className={`group flex cursor-pointer flex-col overflow-hidden rounded-3xl border bg-[var(--bg-card)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                isRunning
                  ? 'border-amber-500/60 ring-1 ring-amber-500/30'
                  : isLast
                    ? 'border-[var(--brand)]/60 ring-1 ring-[var(--brand)]/30'
                    : 'border-[var(--border)] hover:border-[var(--brand)]/50'
              }`}
            >
              <div className="relative aspect-video w-full overflow-hidden bg-[var(--bg-subtle)]">
                <img
                  src={SCENE_IMAGES[m.id]}
                  alt={`Khung cảnh ${m.name}`}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" />
                {isRunning ? (
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 shadow-sm">
                    <Sparkles className="h-3 w-3" aria-hidden="true" /> Đang học
                  </span>
                ) : (
                  isLast && (
                    <span data-testid="last-used" className="absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
                      Học gần nhất
                    </span>
                  )
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <div className="space-y-1.5">
                  <h2 className="text-base font-extrabold text-[var(--text-primary)]">{m.name}</h2>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{m.blurb}</p>
                </div>

                <div className="flex items-end justify-between gap-2 pt-1">
                  <span className="min-w-0 text-xs tabular-nums">
                    <span className="block font-semibold text-[var(--text-muted)]">{/\d/.test(m.suggested) ? `Gợi ý ${m.suggested}` : m.suggested}</span>
                    {history && byMode[m.id] > 0 && (
                      <span className="block font-bold text-[var(--brand-text)]">Đã học {byMode[m.id]} phút</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setScene(m.id);
                    }}
                    aria-label={isRunning ? `Tiếp tục: ${m.name}` : `Vào học: ${m.name}`}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                      isRunning
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : isLast
                          ? 'bg-[var(--brand)] text-[var(--text-inverse)] hover:brightness-110'
                          : 'border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-primary)] group-hover:border-[var(--brand)] group-hover:bg-[var(--brand)] group-hover:text-[var(--text-inverse)]'
                    }`}
                  >
                    {isRunning ? 'Tiếp tục' : 'Vào học'}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {recent.length > 0 && (
        <section aria-label="Những lần học gần đây" className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[var(--text-primary)]">Nhật ký học gần đây</h2>
            {rows.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllRecent((v) => !v)}
                className="text-xs font-bold text-[var(--brand-text)] hover:underline cursor-pointer"
              >
                {showAllRecent ? 'Thu gọn' : `Xem thêm (${Math.min(rows.length, 20)})`}
              </button>
            )}
          </div>
          <ul className="divide-y divide-[var(--border)] md:pr-20">
            {recent.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs first:pt-1 last:pb-0">
                <span className="text-[var(--text-primary)]">
                  <b className="font-bold">{modeInfo(r.mode ?? 'flight').name}</b> · {r.departure} → {r.destination}
                </span>
                <span className="tabular-nums text-[var(--text-secondary)]">
                  {r.actualMinutes}/{r.targetMinutes} phút · {r.status === 'completed' ? 'xong' : 'dừng sớm'} · {dateLabel(r.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
        </>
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
    <div role="tablist" aria-label="Sân chơi tập trung" className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={scene === t.id}
          onClick={() => onChange(t.id)}
          className={`min-h-9 rounded-full px-4 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand)] ${scene === t.id ? 'bg-[var(--brand)] text-[var(--text-inverse)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
