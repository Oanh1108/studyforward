"use client";

import { Select } from '@/components/ui/Select';
import { byTest, yearOf, yearsOf, type CourseVideo, type VideoKind } from '@/lib/courses/videos';

/** Year and test (its videos form a playlist): one row above the grid, stacked beside the player. */
export function VideoFilters({
  kind = 'test',
  videos,
  year,
  onYear,
  selected,
  onSelect,
  stacked = false,
  children,
}: {
  /** Theory videos are grouped by topic and have no year. */
  kind?: VideoKind;
  videos: CourseVideo[];
  /** The year being looked at; null for every year. */
  year: string | null;
  onYear: (year: string | null) => void;
  selected: string | null;
  onSelect: (testName: string | null) => void;
  stacked?: boolean;
  /** What goes at the end of the row, such as the admin's access button. */
  children?: React.ReactNode;
}) {
  const years = yearsOf(videos);
  const inYear = year === null ? videos : videos.filter((v) => yearOf(v.testName) === year);
  const tests = byTest(inYear).map((g) => ({
    value: g.testName,
    label: g.testName,
  }));

  return (
    <div className={stacked ? `grid shrink-0 gap-2 ${kind === 'test' ? 'grid-cols-[7.5rem_minmax(0,1fr)]' : 'grid-cols-1'}` : 'flex items-center gap-2'}>
      {kind === 'test' && (
      <Select
        value={year ?? ''}
        onChange={(v) => onYear(v ? String(v) : null)}
        options={[{ value: '', label: 'Mọi năm' }, ...years.map((y) => ({ value: y, label: y }))]}
        ariaLabel="Năm"
        active={year !== null}
        variant={stacked ? 'filter' : 'quiet'}
        className={stacked ? 'w-full' : 'w-auto shrink-0 [&_button]:!h-9 [&_button]:!rounded-full [&_button]:!border [&_button]:!border-[var(--border)]/80 [&_button]:!bg-[var(--bg-card)]/90 [&_button]:!px-3.5 [&_button]:!shadow-2xs'}
      />
      )}
      <Select
        value={selected ?? ''}
        onChange={(v) => onSelect(v ? String(v) : null)}
        options={[{ value: '', label: kind === 'theory' ? 'Tất cả chủ đề' : 'Tất cả đề' }, ...tests]}
        ariaLabel="Danh sách phát"
        active={selected !== null}
        variant={stacked ? 'filter' : 'quiet'}
        className={stacked ? 'w-full' : 'w-auto max-w-[13rem] shrink-0 [&_button]:!h-9 [&_button]:!rounded-full [&_button]:!border [&_button]:!border-[var(--border)]/80 [&_button]:!bg-[var(--bg-card)]/90 [&_button]:!px-3.5 [&_button]:!shadow-2xs'}
      />
      {children && <div className={stacked ? '' : 'ml-auto'}>{children}</div>}
    </div>
  );
}
