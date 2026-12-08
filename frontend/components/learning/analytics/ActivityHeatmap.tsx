"use client";

import React, { useMemo, useState } from 'react';
import { BookOpen, Flame, Plane, Star, Trophy } from 'lucide-react';
import { UNITS, buildHeatmap, yearsOf, type ActivityDay, type Metric } from '@/lib/analytics/heatmap';
import { HeatGrid, StatTiles, dateText } from './HeatGrid';
import { focusRing } from '../dictation/PracticeParts';
import type { ActiveTab } from '../types';

const METRICS: { id: Metric; label: string; what: string }[] = [
  { id: 'minutes', label: 'Phút học', what: 'phút học' },
  { id: 'words', label: 'Từ vựng', what: 'từ đã ôn' },
  { id: 'xp', label: 'XP', what: 'XP' },
];

export function ActivityHeatmap({ history, loading, onNavigate }: { history: ActivityDay[]; loading: boolean; onNavigate?: (tab: ActiveTab) => void }) {
  const [metric, setMetric] = useState<Metric>('minutes');
  const [period, setPeriod] = useState<number | 'last'>('last');

  const now = useMemo(() => new Date(), []);
  const map = useMemo(() => buildHeatmap(history, metric, period, now), [history, metric, period, now]);
  const years = useMemo(() => yearsOf(history, now), [history, now]);
  const unit = UNITS[metric];
  const what = METRICS.find((m) => m.id === metric)!.what;
  const when = period === 'last' ? 'trong 12 tháng qua' : `trong năm ${period}`;

  return (
    <section aria-label="Biểu đồ hoạt động" className="flex h-full flex-col rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs md:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-[var(--text-primary)]">
          {loading ? 'Biểu đồ hoạt động' : <><span className="tabular-nums">{map.total.toLocaleString('vi-VN')}</span> {what} {when}</>}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Chọn khoảng thời gian" className="flex max-w-full overflow-x-auto rounded-xl bg-[var(--bg-subtle)] p-1">
            {(['last', ...years] as const).map((y) => (
              <button key={y} type="button" aria-pressed={period === y} onClick={() => { setPeriod(y); }} className={`shrink-0 rounded-lg px-3 py-1 text-xs font-bold ${focusRing} ${period === y ? 'bg-[var(--brand)] text-[var(--text-inverse)]' : 'text-[var(--text-secondary)]'}`}>
                {y === 'last' ? '12 tháng' : y}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Số liệu" className="flex rounded-xl bg-[var(--bg-subtle)] p-1">
            {METRICS.map((m) => (
              <button key={m.id} type="button" aria-pressed={metric === m.id} onClick={() => { setMetric(m.id); }} className={`rounded-lg px-3 py-1 text-xs font-bold ${focusRing} ${metric === m.id ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-xs' : 'text-[var(--text-secondary)]'}`}>
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div role="status" className="flex h-40 animate-pulse items-center justify-center font-bold text-[var(--text-muted)]">Đang tải dữ liệu...</div>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col">
          <HeatGrid
            map={map}
            label={`${map.total} ${what} ${when}, học ${map.activeDays} ngày`}
            cellTitle={(cell) => `${cell.value ? `${cell.value} ${unit}` : 'Chưa học'} · ${dateText(cell.date)}`}
            caption={(cell) => (cell ? `${dateText(cell.date)}: ${cell.value ? `${cell.value} ${unit}` : 'chưa học'}` : `Học ${map.activeDays} ngày ${when}`)}
            startAtEnd={period === 'last'}
            resetKey={`${period}-${metric}`}
          />
        </div>
      )}

      {!loading && (
        <StatTiles
          stats={[
            { label: 'Chuỗi hiện tại', value: `${map.currentStreak} ngày`, Icon: Flame, tone: 'text-orange-500', motion: map.currentStreak ? 'motion-safe:animate-[sf-flicker_1.6s_ease-in-out_infinite]' : '' },
            { label: 'Chuỗi dài nhất', value: `${map.longestStreak} ngày`, Icon: Trophy, tone: 'text-amber-500' },
            { label: 'Ngày học nhiều nhất', value: map.best ? `${map.best.value} ${unit}` : '—', note: map.best ? dateText(map.best.date) : '', Icon: Star, tone: 'text-[var(--brand)]' },
          ]}
        />
      )}

      {!loading && history.length === 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
          <span className="text-xs text-[var(--text-secondary)]">Chưa có ô nào sáng. Hoàn thành một bài học hoặc chuyến bay tập trung để ghi dấu ngày đầu tiên!</span>
          {onNavigate && (
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => onNavigate('focus')} className={`inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-3 py-1.5 text-xs font-bold text-[var(--text-inverse)] ${focusRing}`}>
                <Plane className="h-3.5 w-3.5" /> Bay tập trung
              </button>
              <button type="button" onClick={() => onNavigate('courses')} className={`inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] ${focusRing}`}>
                <BookOpen className="h-3.5 w-3.5" /> Vào học ngay
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
