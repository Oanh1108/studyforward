"use client";

import React, { useMemo, useState } from 'react';
import { BookOpen, Clock, Coffee, Plane, Sparkles, TrainFront, X } from 'lucide-react';
import { modeInfo, type FocusMode } from '@/lib/focus/modes';
import type { StudioLogEntry } from './types';

interface JournalModalProps {
  entries: StudioLogEntry[];
  onClose: () => void;
}

type TimeFilter = 'all' | 'today' | 'week';

const FILTERS: { id: TimeFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'today', label: 'Hôm nay' },
  { id: 'week', label: 'Tuần này' },
];

const SPACE_ICON: Record<FocusMode, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  library: BookOpen,
  flight: Plane,
  train: TrainFront,
  cafe: Coffee,
  free: Sparkles,
};

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfWeekMonday(date: Date): Date {
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + diff);
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDayHeading(date: Date, today: Date): string {
  const target = startOfDay(date).getTime();
  const todayStart = startOfDay(today).getTime();
  const yesterdayStart = todayStart - 86_400_000;
  if (target === todayStart) return 'Hôm nay';
  if (target === yesterdayStart) return 'Hôm qua';
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function JournalModal({ entries, onClose }: JournalModalProps) {
  const [filter, setFilter] = useState<TimeFilter>('all');

  const { filtered, totalMinutes, favoriteSpace, grouped } = useMemo(() => {
    const now = new Date();
    const todayStart = startOfDay(now).getTime();
    const weekStart = startOfWeekMonday(now).getTime();

    const list = entries.filter((item) => {
      if (filter === 'all') return true;
      const d = new Date(item.createdAt);
      if (Number.isNaN(d.getTime())) return false;
      const t = d.getTime();
      return filter === 'today' ? t >= todayStart : t >= weekStart;
    });

    let mins = 0;
    const modeCounts = new Map<FocusMode, number>();
    const dayMap = new Map<string, { label: string; totalMinutes: number; items: StudioLogEntry[] }>();

    for (const item of list) {
      mins += item.minutes;
      modeCounts.set(item.mode, (modeCounts.get(item.mode) ?? 0) + item.minutes);

      const d = new Date(item.createdAt);
      const valid = !Number.isNaN(d.getTime());
      const key = valid ? dayKey(d) : 'unknown';
      const label = valid ? formatDayHeading(d, now) : 'Gần đây';
      const existing = dayMap.get(key);
      if (existing) {
        existing.totalMinutes += item.minutes;
        existing.items.push(item);
      } else {
        dayMap.set(key, { label, totalMinutes: item.minutes, items: [item] });
      }
    }

    let topMode: FocusMode | null = null;
    let topMinutes = -1;
    for (const [mode, m] of modeCounts.entries()) {
      if (m > topMinutes) {
        topMinutes = m;
        topMode = mode;
      }
    }

    return {
      filtered: list,
      totalMinutes: mins,
      favoriteSpace: topMode ? modeInfo(topMode).name : '—',
      grouped: Array.from(dayMap.entries()).map(([key, group]) => ({ key, ...group })),
    };
  }, [entries, filter]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nhật ký tập trung"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl border border-white/12 bg-zinc-900/95 p-5 text-white shadow-2xl backdrop-blur-xl"
      >
        {/* Header */}
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base font-black tracking-tight">Nhật ký tập trung</h2>
            <p className="text-xs text-white/55">Thống kê và lịch sử các phiên học đã hoàn thành</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng nhật ký"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/70 transition-colors hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3 thẻ KPI tóm tắt */}
        <div className="mb-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
            <p className="text-[11px] font-medium text-white/55">Tổng thời gian</p>
            <p className="mt-1 text-base font-extrabold tabular-nums text-white">
              {totalMinutes} <span className="text-xs font-semibold text-white/60">phút</span>
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
            <p className="text-[11px] font-medium text-white/55">Số phiên</p>
            <p className="mt-1 text-base font-extrabold tabular-nums text-emerald-400">{filtered.length}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
            <p className="text-[11px] font-medium text-white/55">Yêu thích nhất</p>
            <p className="mt-1 truncate text-sm font-extrabold text-amber-300" title={favoriteSpace}>
              {favoriteSpace}
            </p>
          </div>
        </div>

        {/* Bộ lọc thời gian */}
        <div role="tablist" aria-label="Lọc theo thời gian" className="mb-4 flex items-center gap-1.5">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'border border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Danh sách gom nhóm theo ngày */}
        {grouped.length === 0 ? (
          <p className="py-10 text-center text-sm text-white/55">
            {entries.length === 0
              ? 'Chưa có phiên nào được ghi lại. Hãy bắt đầu một phiên tập trung nhé!'
              : 'Không có phiên nào trong khoảng thời gian này.'}
          </p>
        ) : (
          <div className="max-h-80 space-y-4 overflow-y-auto pr-1 [scrollbar-color:rgba(255,255,255,0.18)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/20 [&::-webkit-scrollbar-track]:bg-transparent">
            {grouped.map((group) => (
              <section key={group.key} aria-label={group.label}>
                <div className="mb-2 flex items-center justify-between px-1 text-xs font-bold text-white/60">
                  <span>
                    {group.label} · {group.totalMinutes} phút
                  </span>
                </div>
                <ul className="space-y-2">
                  {group.items.map((item) => {
                    const info = modeInfo(item.mode);
                    const Icon = SPACE_ICON[item.mode] ?? BookOpen;
                    const date = new Date(item.createdAt);
                    const timeStr = Number.isNaN(date.getTime())
                      ? ''
                      : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
                    return (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 transition-colors hover:bg-white/[0.07]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-white/80">
                            <Icon className="h-4 w-4" aria-hidden={true} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-white">
                              {item.intention || info.name}
                            </p>
                            <p className="mt-0.5 text-xs text-white/55">
                              {info.name}
                              {timeStr ? ` · ${timeStr}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-extrabold tabular-nums text-emerald-300">
                          <Clock className="h-3 w-3" aria-hidden="true" /> {item.minutes}p
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
