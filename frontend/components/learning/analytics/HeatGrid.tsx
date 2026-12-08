"use client";

import React, { useEffect, useRef, useState } from 'react';
import type { Cell } from '@/lib/analytics/heatmap';

/** The pieces of the GitHub-style calendar: used for past study and for scheduled reviews. */

/** GitHub's greens, light and dark. */
const LEVELS = [
  'bg-[var(--bg-muted)] dark:bg-[#212e48]',
  'bg-[#9be9a8] dark:bg-[#0e4429]',
  'bg-[#40c463] dark:bg-[#006d32]',
  'bg-[#30a14e] dark:bg-[#26a641]',
  'bg-[#216e39] dark:bg-[#39d353]',
];

export const dateText = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return `${d}/${m}/${y}`;
};

interface HeatGridProps {
  map: { weeks: (Cell | null)[][]; months: { week: number; month: number }[] };
  label: string;
  cellTitle: (cell: Cell) => string;
  /** The line under the grid: about the pointed-at day, or about the whole period. */
  caption: (cell: Cell | null) => string;
  /** Which side a narrow screen shows first. */
  startAtEnd?: boolean;
  /** Changes when the grid shows something else, so the pointed-at day is forgotten. */
  resetKey?: string;
}

export function HeatGrid({ map, label, cellTitle, caption, startAtEnd = false, resetKey = '' }: HeatGridProps) {
  const [picked, setPicked] = useState<{ cell: Cell; of: string } | null>(null);
  const cell = picked?.of === resetKey ? picked.cell : null;
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollLeft = startAtEnd ? box.scrollWidth : 0;
  }, [startAtEnd, resetKey]);

  const columns = { gridTemplateColumns: `repeat(${map.weeks.length}, minmax(0, 1fr))` };

  return (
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
            <div role="img" aria-label={label} className="grid flex-1 gap-[3px]" style={columns} onMouseLeave={() => setPicked(null)}>
              {map.weeks.map((week, w) => (
                <div key={w} className="grid grid-rows-7 gap-[3px]">
                  {week.map((day, d) =>
                    day ? (
                      <span
                        key={d}
                        title={cellTitle(day)}
                        data-date={day.date}
                        data-level={day.level}
                        onMouseEnter={() => setPicked({ cell: day, of: resetKey })}
                        onClick={() => setPicked({ cell: day, of: resetKey })}
                        className={`aspect-[4/5] rounded-[4px] ${LEVELS[day.level]} ${cell?.date === day.date ? 'ring-1 ring-[var(--text-primary)]' : ''}`}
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
        <p aria-live="polite" className="font-semibold">{caption(cell)}</p>
        <p className="flex items-center gap-1" aria-hidden="true">
          Ít {LEVELS.map((c) => <span key={c} className={`h-2.5 w-2.5 rounded-[3px] ${c}`} />)} Nhiều
        </p>
      </div>
    </div>
  );
}

export interface Stat {
  label: string;
  value: string;
  note?: string;
  Icon: React.ComponentType<{ className?: string }>;
  /** Colour of the icon. */
  tone: string;
  motion?: string;
}

export function StatTiles({ stats }: { stats: Stat[] }) {
  return (
    <dl className="mt-4 grid grid-cols-3 gap-3">
      {stats.map((s, i) => (
        <div
          key={s.label}
          style={{ animationDelay: `${i * 100}ms` }}
          className="group rounded-2xl border border-transparent bg-[var(--bg-subtle)] p-3 transition duration-200 hover:border-[var(--brand)] hover:shadow-md motion-safe:animate-[fadeUp_0.4s_ease_backwards] motion-safe:hover:-translate-y-1"
        >
          <dt className="flex items-start justify-between gap-2 text-xs font-semibold text-[var(--text-muted)]">
            {s.label}
            <span aria-hidden="true" className="transition-transform duration-200 motion-safe:group-hover:-rotate-12 motion-safe:group-hover:scale-125">
              <s.Icon className={`h-4 w-4 ${s.tone} ${s.motion ?? ''}`} />
            </span>
          </dt>
          <dd className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
            {s.value}
            {s.note && <span className="text-xs font-semibold text-[var(--text-muted)]">{s.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
