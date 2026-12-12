"use client";

import React, { useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Headphones, ListChecks, Mic } from 'lucide-react';
import { PART_INFO, partsOf, toeicYears, type DictationItem, type ToeicPart, type ToeicTest } from '@/lib/dictation/toeic';
import { progressKey, specForItem, specForPart } from '@/lib/dictation/toeic/practice';
import { PASS_SCORE, summarize, type ProgressMap } from '@/lib/dictation/progress';
import { Select } from '@/components/ui/Select';
import type { PracticeSpec } from './types';

/** Parts offered for practice; Parts 3 and 4 are hidden for now. */
const SHOWN_PARTS: ToeicPart[] = [1, 2];
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';

const shownItemsOf = (test: ToeicTest) => test.items.filter((i) => SHOWN_PARTS.includes(i.part));

function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className="h-2 w-full overflow-hidden rounded-full bg-[var(--border)]"
    >
      <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${value}%` }} />
    </div>
  );
}

function ScoreBadge({ best }: { best?: number }) {
  if (best === undefined) return null;
  const tone =
    best >= 85
      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      : best >= 60
      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
      : 'bg-rose-500/10 text-rose-700 dark:text-rose-300';
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${tone}`}>
      {best >= 85 && <Check className="h-3 w-3" />}
      {best}%
    </span>
  );
}

const GENDER_LABELS: Record<string, string> = { W: 'Nữ', M: 'Nam' };
const REGION_LABELS: Record<string, string> = { Am: 'Mỹ', Br: 'Anh', Au: 'Úc', Cn: 'Canada' };

function formatAccent(code: string): string {
  const [g, r] = code.split('-');
  if (GENDER_LABELS[g] && REGION_LABELS[r]) return `${GENDER_LABELS[g]} (${REGION_LABELS[r]})`;
  return code;
}

function ItemRow({ item, best, onStart }: { item: DictationItem; best?: number; onStart: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onStart}
        className={`group flex w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-4 py-3.5 text-left transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-light)] ${focusRing}`}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold text-[var(--text-primary)]">{item.label}</span>
          <span className="block truncate text-sm text-[var(--text-secondary)]">
            {[...item.accents.map(formatAccent), `${item.segments.length} đoạn`].join(' · ')}
          </span>
        </span>
        <ScoreBadge best={best} />
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand-text)]" />
      </button>
    </li>
  );
}

/** Where the browser is: the list of tests (testId null) or inside one test. Kept by the parent so it survives a practice session. */
export interface ToeicNav {
  testId: string | null;
  part: ToeicPart;
  /** The year chosen on the list of tests. */
  year?: number;
}

export function ToeicBrowser({
  progress,
  nav,
  onNavChange,
  onStart,
  toolbar,
}: {
  progress: ProgressMap;
  nav: ToeicNav;
  onNavChange: (nav: ToeicNav) => void;
  onStart: (spec: PracticeSpec) => void;
  /** Shown beside the year: what else decides which tests are listed. */
  toolbar?: React.ReactNode;
}) {
  const years = toeicYears();
  const test = nav.testId ? years.flatMap((y) => y.tests).find((t) => t.id === nav.testId) : undefined;
  const [year, setYearState] = useState(years.find((y) => y.tests.some((t) => t.id === nav.testId))?.year ?? nav.year ?? years[0]?.year);
  const [practiceType, setPracticeType] = useState<'dictation' | 'shadowing'>('dictation');
  const setYear = (y: number) => {
    setYearState(y);
    onNavChange({ ...nav, year: y });
  };
  const part = nav.part;
  const tests = years.find((y) => y.year === year)?.tests ?? [];

  const open = (id: string) => {
    onNavChange({ testId: id, part: 1, year });
    window.scrollTo({ top: 0 });
  };
  const setPart = (p: ToeicPart) => onNavChange({ testId: nav.testId, part: p, year });

  // ---------- Page 1: choose a test ----------
  if (!test) {
    if (tests.length === 0) return <p className="text-sm text-[var(--text-secondary)]">Chưa có đề TOEIC nào.</p>;

    const testSummaries = tests.map((t) => {
      const items = shownItemsOf(t);
      const s = summarize(progress, items.map((i) => progressKey(t, i)));
      const sentences = items.reduce((n, i) => n + i.segments.length, 0);
      return { t, items, s, sentences };
    });
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">Chọn một đề</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Một đề hoàn thành khi mọi câu đạt từ {PASS_SCORE}%.
            </p>
          </div>
          <div className="flex flex-wrap items-stretch gap-3">
            {toolbar}
            {years.length > 1 && (
              <Select
                value={year ?? ''}
                onChange={(val) => setYear(Number(val))}
                options={years.map((y) => ({ value: y.year, label: `Năm ${y.year}` }))}
                ariaLabel="Năm"
                variant="filter"
                className="w-40"
              />
            )}
          </div>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {testSummaries.map(({ t, items, s, sentences }) => {
            const pct = Math.round((s.practised / Math.max(1, s.total)) * 100);
            const isDone = s.total > 0 && s.passed === s.total;
            // everything tried, some of it still under the mark
            const needsReview = !isDone && s.total > 0 && s.practised === s.total;
            const isActive = s.practised > 0 && !isDone;

            return (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => open(t.id)}
                  className={`group flex h-full w-full flex-col gap-2 rounded-xl border px-4 py-3 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--brand)] hover:bg-[var(--brand-light)]/50 ${
                    isActive
                      ? 'border-[var(--brand)] bg-[var(--brand-light)]/45 shadow-xs'
                      : isDone
                        ? 'border-emerald-500/60 bg-emerald-500/[0.08]'
                        : 'border-[var(--border)] bg-[var(--bg-card)]'
                  } ${focusRing}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-3">
                      {isDone && (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </span>
                      )}
                      <span>
                        <span className="block text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                          Test {t.test}
                        </span>
                        <span className="block text-xs text-[var(--text-secondary)]">
                          {items.length} câu · {sentences} đoạn
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand-text)]" aria-hidden="true" />
                  </span>

                  {s.practised > 0 && (
                    <span className="mt-auto block space-y-2">
                      <span className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isDone ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-[var(--brand-light)] text-[var(--brand-text)]'
                          }`}
                        >
                          {isDone ? 'Hoàn thành' : needsReview ? `Còn ${s.total - s.passed} câu dưới ${PASS_SCORE}%` : 'Đang luyện'}
                        </span>
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${s.averageBest >= PASS_SCORE ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>
                          TB {s.averageBest}%
                        </span>
                      </span>
                      <Meter value={pct} label={`Tiến độ Test ${t.test}`} />
                      <span className="block text-xs text-[var(--text-secondary)]">Đã luyện {s.practised}/{s.total}</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  // ---------- Page 2: parts and items of one test ----------
  const shownItems = shownItemsOf(test);
  const shownParts = partsOf(test).filter((p) => SHOWN_PARTS.includes(p));
  const items = shownItems.filter((i) => i.part === part);
  const partStats = (p: ToeicPart) => summarize(progress, test.items.filter((i) => i.part === p).map((i) => progressKey(test, i)));
  const current = partStats(part);

  return (
    <div className="space-y-5 rounded-2xl bg-[var(--bg-card)]/75 p-5 backdrop-blur-sm">
      <div className="flex items-start gap-2.5">
        <button type="button" onClick={() => onNavChange({ testId: null, part: 1, year })} aria-label="Tất cả đề" title="Tất cả đề" className="-ml-1.5 mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] shadow-2xs transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <section aria-label="Tổng quan đề">
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">{test.title}</h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            {shownParts.map((p) => PART_INFO[p].title).join(' + ')} · {shownItems.reduce((n, i) => n + i.segments.length, 0)} đoạn để chép · giọng đọc gốc của đề
          </p>
        </section>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Phần thi" className="inline-flex h-12 max-w-full gap-1 overflow-x-auto rounded-full bg-[var(--border)] p-1 hide-scrollbar">
            {shownParts.map((p) => {
              const active = p === part;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  id={`part-tab-${p}`}
                  aria-selected={active}
                  aria-controls="part-panel"
                  onClick={() => setPart(p)}
                  className={`flex h-full shrink-0 items-center gap-2 rounded-full px-4 text-sm transition-colors cursor-pointer ${focusRing} ${
                    active ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="font-bold">{PART_INFO[p].title}</span>
                  <span className="text-xs">
                    {PART_INFO[p].subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div role="group" aria-label="Kiểu luyện tập TOEIC" className="inline-flex h-12 rounded-full bg-[var(--border)] p-1">
              {(
                [
                  { id: 'dictation', label: 'Chép chính tả', icon: Headphones },
                  { id: 'shadowing', label: 'Shadowing', icon: Mic },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={practiceType === id}
                  onClick={() => setPracticeType(id)}
                  className={`inline-flex h-full items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors cursor-pointer ${focusRing} ${
                    practiceType === id
                      ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onStart({ ...specForPart(test, part), initialMode: practiceType })}
              className={`inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--brand)] px-6 text-sm font-bold text-[var(--on-brand)] shadow-[0_8px_20px_-8px_var(--brand)] transition hover:brightness-95 cursor-pointer ${focusRing}`}
            >
              <ListChecks className="h-4 w-4" /> Luyện cả {PART_INFO[part].title}
            </button>
          </div>
        </div>

        <div id="part-panel" role="tabpanel" aria-labelledby={`part-tab-${part}`} className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h3 className="sr-only">{PART_INFO[part].subtitle}</h3>
            <p className="text-sm font-semibold tabular-nums text-[var(--text-secondary)]">
              Đã luyện {current.practised}/{current.total} câu
              {current.practised > 0 && ` · TB ${current.averageBest}%`}
            </p>
            {/* an empty track reads as a disabled line: the bar appears with the first item practised */}
            {current.practised > 0 && (
              <div className="w-full sm:w-64">
                <Meter value={Math.round((current.practised / Math.max(1, current.total)) * 100)} label={`Tiến độ ${PART_INFO[part].title}`} />
              </div>
            )}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <ItemRow key={item.id} item={item} best={progress[progressKey(test, item)]?.best} onStart={() => onStart({ ...specForItem(test, item), initialMode: practiceType })} />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
