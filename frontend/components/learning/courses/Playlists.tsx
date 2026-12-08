"use client";

import { Select } from '@/components/ui/Select';
import { byTest, partLabel, yearOf, yearsOf, type CourseVideo, type VideoKind } from '@/lib/courses/videos';
import { focusRing } from '../dictation/PracticeParts';

/** Year, test (its videos form a playlist) and part: one row above the grid, stacked beside the player. */
export function VideoFilters({
  kind = 'test',
  videos,
  year,
  onYear,
  selected,
  onSelect,
  parts,
  part,
  onPart,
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
  parts: number[];
  part: number | 'all';
  onPart: (part: number | 'all') => void;
  stacked?: boolean;
  /** What goes at the end of the row, such as the admin's access button. */
  children?: React.ReactNode;
}) {
  const years = yearsOf(videos);
  const inYear = year === null ? videos : videos.filter((v) => yearOf(v.testName) === year);
  const tests = byTest(inYear).map((g) => ({
    value: g.testName,
    label: `${g.testName} · đã xem ${g.videos.filter((v) => v.watched).length}/${g.videos.length}${g.videos[0]?.isPublic ? ' · công khai' : ''}`,
  }));

  return (
    <div className={stacked ? 'flex shrink-0 flex-col gap-2' : 'flex flex-wrap items-center gap-2'}>
      {kind === 'test' && (
      <Select
        value={year ?? ''}
        onChange={(v) => onYear(v ? String(v) : null)}
        options={[{ value: '', label: 'Mọi năm' }, ...years.map((y) => ({ value: y, label: y }))]}
        ariaLabel="Năm"
        variant="filter"
        className={stacked ? 'w-full' : 'w-36'}
      />
      )}
      <Select
        value={selected ?? ''}
        onChange={(v) => onSelect(v ? String(v) : null)}
        options={[{ value: '', label: `${kind === 'theory' ? 'Tất cả chủ đề' : 'Tất cả đề'} (${inYear.length} video)` }, ...tests]}
        ariaLabel="Danh sách phát"
        variant="filter"
        className={stacked ? 'w-full' : 'w-80 max-sm:w-full'}
      />
      <div role="group" aria-label="Lọc theo part" className="hide-scrollbar flex gap-1.5 overflow-x-auto">
        {(['all', ...parts] as const).map((p) => (
          <button key={p} type="button" aria-pressed={part === p} onClick={() => onPart(p)} className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-bold cursor-pointer ${focusRing} ${part === p ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--text-inverse)]' : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)]'}`}>
            {p === 'all' ? 'Mọi part' : partLabel(p, kind)}
          </button>
        ))}
      </div>
      {children && <div className={stacked ? '' : 'ml-auto'}>{children}</div>}
    </div>
  );
}
