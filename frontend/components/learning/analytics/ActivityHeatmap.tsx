"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Flame, Plane, Star, Trophy } from 'lucide-react';
import { UNITS, buildHeatmap, yearsOf, type ActivityDay, type Cell, type Metric } from '@/lib/analytics/heatmap';
import { focusRing } from '../dictation/PracticeParts';
import type { ActiveTab } from '../types';

const METRICS: { id: Metric; label: string; what: string }[] = [
  { id: 'minutes', label: 'Phút học', what: 'phút học' },
  { id: 'words', label: 'Từ vựng', what: 'từ đã ôn' },
  { id: 'xp', label: 'XP', what: 'XP' },
];

/** GitHub's greens, light and dark. */
const LEVELS = [
  'bg-[var(--bg-muted)] dark:bg-[#212e48]',
  'bg-[#9be9a8] dark:bg-[#0e4429]',
  'bg-[#40c463] dark:bg-[#006d32]',
  'bg-[#30a14e] dark:bg-[#26a641]',
  'bg-[#216e39] dark:bg-[#39d353]',
];

const dateText = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return `${d}/${m}/${y}`;
};

export function ActivityHeatmap({ history, loading, onNavigate }: { history: ActivityDay[]; loading: boolean; onNavigate?: (tab: ActiveTab) => void }) {
  const [metric, setMetric] = useState<Metric>('minutes');
  const [period, setPeriod] = useState<number | 'last'>('last');
  const [picked, setPicked] = useState<Cell | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const now = useMemo(() => new Date(), []);
  const map = useMemo(() => buildHeatmap(history, metric, period, now), [history, metric, period, now]);
  const years = useMemo(() => yearsOf(history, now), [history, now]);
  const unit = UNITS[metric];
  const what = METRICS.find((m) => m.id === metric)!.what;
  const when = period === 'last' ? 'trong 12 tháng qua' : `trong năm ${period}`;

  // on a narrow screen, start at the most recent weeks
  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollLeft = period === 'last' ? box.scrollWidth : 0;
  }, [period, loading]);

  const columns = { gridTemplateColumns: `repeat(${map.weeks.length}, minmax(0, 1fr))` };

  return (
    <section aria-label="Biểu đồ hoạt động" className="flex h-full flex-col rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs md:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-[var(--text-primary)]">
          {loading ? 'Biểu đồ hoạt động' : <><span className="tabular-nums">{map.total.toLocaleString('vi-VN')}</span> {what} {when}</>}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Chọn khoảng thời gian" className="flex max-w-full overflow-x-auto rounded-xl bg-[var(--bg-subtle)] p-1">
            {(['last', ...years] as const).map((y) => (
              <button key={y} type="button" aria-pressed={period === y} onClick={() => { setPeriod(y); setPicked(null); }} className={`shrink-0 rounded-lg px-3 py-1 text-xs font-bold ${focusRing} ${period === y ? 'bg-[var(--brand)] text-[var(--text-inverse)]' : 'text-[var(--text-secondary)]'}`}>
                {y === 'last' ? '12 tháng' : y}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Số liệu" className="flex rounded-xl bg-[var(--bg-subtle)] p-1">
            {METRICS.map((m) => (
              <button key={m.id} type="button" aria-pressed={metric === m.id} onClick={() => { setMetric(m.id); setPicked(null); }} className={`rounded-lg px-3 py-1 text-xs font-bold ${focusRing} ${metric === m.id ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-xs' : 'text-[var(--text-secondary)]'}`}>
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
          <div className="flex min-w-0 flex-1 flex-col rounded-2xl border border-[var(--border)] p-3">
            <div ref={scrollRef} className="my-auto overflow-x-auto">
              <div className="min-w-[640px]">
                <div className="flex gap-1.5">
                  <span className="w-7 shrink-0" />
                  <div className="grid h-4 flex-1 gap-[3px] text-[10px] text-[var(--text-secondary)]" style={columns} aria-hidden="true">
                    {map.months.map((m) => (
                      <span key={`${m.week}-${m.month}`} className="whitespace-nowrap" style={{ gridColumnStart: m.week + 1, gridRowStart: 1 }}>Th{m.month + 1}</span>
                    ))}
                  </div>
                </div>
                <div className="mt-1 flex gap-1.5">
                  <div className="grid w-7 shrink-0 grid-rows-7 gap-[3px] text-[10px] leading-none text-[var(--text-secondary)]" aria-hidden="true">
                    {['', 'T2', '', 'T4', '', 'T6', ''].map((name, i) => <span key={i} className="flex items-center">{name}</span>)}
                  </div>
                  <div
                    role="img"
                    aria-label={`${map.total} ${what} ${when}, học ${map.activeDays} ngày`}
                    className="grid flex-1 gap-[3px]"
                    style={columns}
                    onMouseLeave={() => setPicked(null)}
                  >
                    {map.weeks.map((week, w) => (
                      <div key={w} className="grid grid-rows-7 gap-[3px]">
                        {week.map((cell, d) =>
                          cell ? (
                            <span
                              key={d}
                              title={`${cell.value ? `${cell.value} ${unit}` : 'Chưa học'} · ${dateText(cell.date)}`}
                              data-date={cell.date}
                              data-level={cell.level}
                              onMouseEnter={() => setPicked(cell)}
                              onClick={() => setPicked(cell)}
                              className={`aspect-[4/5] rounded-[4px] ${LEVELS[cell.level]} ${picked?.date === cell.date ? 'ring-1 ring-[var(--text-primary)]' : ''}`}
                            />
                          ) : (
                            <span key={d} className="aspect-[4/5]" />
                          ),
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <p aria-live="polite" className="font-semibold">
                {picked ? `${dateText(picked.date)}: ${picked.value ? `${picked.value} ${unit}` : 'chưa học'}` : `Học ${map.activeDays} ngày ${when}`}
              </p>
              <p className="flex items-center gap-1" aria-hidden="true">
                Ít {LEVELS.map((c) => <span key={c} className={`h-2.5 w-2.5 rounded-[3px] ${c}`} />)} Nhiều
              </p>
            </div>
          </div>

        </div>
      )}

      {!loading && (
        <dl className="mt-4 grid grid-cols-3 gap-3">
          {[
            { label: 'Chuỗi hiện tại', value: `${map.currentStreak} ngày`, Icon: Flame, tone: 'text-orange-500', motion: map.currentStreak ? 'motion-safe:animate-[sf-flicker_1.6s_ease-in-out_infinite]' : '' },
            { label: 'Chuỗi dài nhất', value: `${map.longestStreak} ngày`, Icon: Trophy, tone: 'text-amber-500', motion: '' },
            { label: 'Ngày học nhiều nhất', value: map.best ? `${map.best.value} ${unit}` : '—', note: map.best ? dateText(map.best.date) : '', Icon: Star, tone: 'text-[var(--brand)]', motion: '' },
          ].map((s, i) => (
            <div
              key={s.label}
              style={{ animationDelay: `${i * 100}ms` }}
              className="group rounded-2xl border border-transparent bg-[var(--bg-subtle)] p-3 transition duration-200 hover:border-[var(--brand)] hover:shadow-md motion-safe:animate-[fadeUp_0.4s_ease_backwards] motion-safe:hover:-translate-y-1"
            >
              <dt className="flex items-start justify-between gap-2 text-xs font-semibold text-[var(--text-muted)]">
                {s.label}
                <span aria-hidden="true" className="transition-transform duration-200 motion-safe:group-hover:-rotate-12 motion-safe:group-hover:scale-125">
                  <s.Icon className={`h-4 w-4 ${s.tone} ${s.motion}`} />
                </span>
              </dt>
              <dd className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
                {s.value}
                {s.note && <span className="text-xs font-semibold text-[var(--text-muted)]">{s.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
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
