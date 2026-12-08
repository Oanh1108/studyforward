"use client";

import React from 'react';
import { CalendarDays, Clock, Star } from 'lucide-react';
import { buildHeatmap, dayKey } from '@/lib/analytics/heatmap';
import { forecast, type SrsWord } from '@/lib/vocabulary/srs';
import { HeatGrid, StatTiles, dateText } from '../analytics/HeatGrid';

/** The coming reviews, drawn like the activity calendar. Overdue words count as today. */
export function ReviewCalendar({ words, showStats = true }: { words: SrsWord[]; showStats?: boolean }) {
  const now = new Date();
  const days = forecast(words, now, 53 * 7);
  const map = buildHeatmap(
    days.filter((d) => d.count > 0).map((d) => ({ date: dayKey(d.date), minutes: 0, wordsLearned: d.count, xpEarned: 0 })),
    'words',
    'next',
    now,
  );
  const week = days.slice(0, 7).reduce((sum, d) => sum + d.count, 0);

  return (
    <section aria-label="Lịch ôn sắp tới" className="flex min-w-0 flex-col rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 md:p-6">
      <h2 className="mb-4 text-lg font-bold text-[var(--text-primary)]">
        <span className="tabular-nums">{map.total.toLocaleString('vi-VN')}</span> từ trong lịch ôn 12 tháng tới
      </h2>
      <HeatGrid
        map={map}
        label={`${map.total} từ cần ôn trong 12 tháng tới, rải trên ${map.activeDays} ngày`}
        cellTitle={(cell) => `${cell.value ? `${cell.value} từ` : 'Không có từ cần ôn'} · ${dateText(cell.date)}`}
        caption={(cell) => (cell ? `${dateText(cell.date)}: ${cell.value ? `${cell.value} từ cần ôn` : 'không có từ cần ôn'}` : `${map.activeDays} ngày có từ cần ôn`)}
      />
      {showStats && (
        <StatTiles
          stats={[
            { label: 'Cần ôn hôm nay', value: `${days[0].count} từ`, Icon: Clock, tone: 'text-orange-500' },
            { label: 'Trong 7 ngày tới', value: `${week} từ`, Icon: CalendarDays, tone: 'text-amber-500' },
            { label: 'Ngày nhiều nhất', value: map.best ? `${map.best.value} từ` : '—', note: map.best ? dateText(map.best.date) : '', Icon: Star, tone: 'text-[var(--brand)]' },
          ]}
        />
      )}
    </section>
  );
}
