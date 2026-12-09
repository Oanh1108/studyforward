"use client";

import React, { useState } from 'react';
import { ArrowLeft, Check, ChevronRight, ListChecks } from 'lucide-react';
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
      className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]"
    >
      <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${value}%` }} />
    </div>
  );
}

function ScoreBadge({ best }: { best?: number }) {
  if (best === undefined) {
    return <span className="shrink-0 rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">Chưa luyện</span>;
  }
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
            {[...item.accents, `${item.segments.length} câu`].join(' · ')}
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
}: {
  progress: ProgressMap;
  nav: ToeicNav;
  onNavChange: (nav: ToeicNav) => void;
  onStart: (spec: PracticeSpec) => void;
}) {
  const years = toeicYears();
  const test = nav.testId ? years.flatMap((y) => y.tests).find((t) => t.id === nav.testId) : undefined;
  const [year, setYearState] = useState(years.find((y) => y.tests.some((t) => t.id === nav.testId))?.year ?? nav.year ?? years[0]?.year);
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

    const overall = summarize(
      progress,
      testSummaries.flatMap(({ t, items }) => items.map((i) => progressKey(t, i))),
    );
    const overallPct = Math.round((overall.practised / Math.max(1, overall.total)) * 100);
    const completedTests = testSummaries.filter(({ s }) => s.total > 0 && s.passed === s.total).length;
    const totalSentences = testSummaries.reduce((n, x) => n + x.sentences, 0);
    const inProgress = testSummaries.find(({ s }) => s.practised > 0 && s.passed < s.total);
    const nextUnfinished = testSummaries.find(({ s }) => s.passed < s.total);
    const targetTest = inProgress ?? nextUnfinished ?? testSummaries[0];

    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2.5 lg:max-w-xl lg:flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[var(--brand-light)] px-2.5 py-0.5 text-xs font-bold text-[var(--brand-text)]">
                  TOEIC Listening {year ? `· ${year}` : ''}
                </span>
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {tests.length} đề · {totalSentences.toLocaleString('vi-VN')} câu luyện nghe
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                  Đã luyện {overall.practised}/{overall.total} mục
                </p>
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {completedTests}/{tests.length} đề hoàn thành
                </span>
                {overall.practised > 0 && (
                  <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    Độ chính xác TB {overall.averageBest}%
                  </span>
                )}
              </div>

              <Meter value={overallPct} label="Tiến độ tổng thể" />
            </div>

            {targetTest && (
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => open(targetTest.t.id)}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--text-inverse)] shadow-xs transition-colors hover:bg-[var(--brand-hover)] ${focusRing}`}
                >
                  {inProgress ? `Tiếp tục Test ${targetTest.t.test}` : `Bắt đầu Test ${targetTest.t.test}`}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">Chọn một đề</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Một đề được tính hoàn thành khi mọi mục đạt từ {PASS_SCORE}%.
            </p>
          </div>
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

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {testSummaries.map(({ t, items, s, sentences }) => {
            const pct = Math.round((s.practised / Math.max(1, s.total)) * 100);
            const isDone = s.total > 0 && s.passed === s.total;
            // everything tried, some of it still under the mark
            const needsReview = !isDone && s.total > 0 && s.practised === s.total;
            const isActive = s.practised > 0 && !isDone;
            const numLabel = String(t.test).padStart(2, '0');

            return (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => open(t.id)}
                  className={`group flex h-full w-full flex-col gap-4 rounded-2xl border p-5 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--brand)] hover:bg-[var(--brand-light)]/50 ${
                    isActive
                      ? 'border-[var(--brand)]/50 bg-[var(--brand-light)]/25 shadow-xs'
                      : isDone
                        ? 'border-emerald-500/40 bg-emerald-500/[0.04]'
                        : 'border-[var(--border)] bg-[var(--bg-card)]'
                  } ${focusRing}`}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold ${
                          isActive
                            ? 'bg-[var(--brand)] text-[var(--text-inverse)]'
                            : isDone
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] group-hover:bg-[var(--brand)] group-hover:text-[var(--text-inverse)]'
                        } transition-colors`}
                      >
                        {numLabel}
                      </span>
                      <span>
                        <span className="block text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                          Test {t.test}
                        </span>
                        <span className="block text-xs text-[var(--text-secondary)]">
                          {items.length} mục · {sentences} câu
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand-text)]" />
                  </span>

                  <span className="mt-auto block space-y-2">
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          isActive
                            ? 'bg-[var(--brand-light)] text-[var(--brand-text)]'
                            : isDone
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-[var(--bg-muted)] text-[var(--text-muted)]'
                        }`}
                      >
                        {isDone ? 'Hoàn thành' : needsReview ? `Còn ${s.total - s.passed} mục dưới ${PASS_SCORE}%` : isActive ? 'Đang luyện' : 'Sẵn sàng'}
                      </span>
                      {s.practised > 0 && (
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${s.averageBest >= PASS_SCORE ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>
                          TB {s.averageBest}%
                        </span>
                      )}
                    </span>
                    <Meter value={pct} label={`Tiến độ Test ${t.test}`} />
                    <span className="flex justify-between text-xs text-[var(--text-secondary)]">
                      <span>Đã luyện {s.practised}/{s.total}</span>
                      <span className="font-semibold text-[var(--text-muted)]">{pct}%</span>
                    </span>
                  </span>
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
  const stats = summarize(progress, shownItems.map((i) => progressKey(test, i)));
  const partStats = (p: ToeicPart) => summarize(progress, test.items.filter((i) => i.part === p).map((i) => progressKey(test, i)));
  const pct = Math.round((stats.practised / Math.max(1, stats.total)) * 100);

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <button type="button" onClick={() => onNavChange({ testId: null, part: 1, year })} aria-label="Tất cả đề" title="Tất cả đề" className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <section aria-label="Tổng quan đề">
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">{test.title}</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {shownParts.map((p) => PART_INFO[p].title).join(' + ')} · {shownItems.reduce((n, i) => n + i.segments.length, 0)} câu để chép · giọng đọc gốc của đề
          </p>
        </section>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" aria-label="Phần thi" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-[var(--bg-subtle)] p-1 hide-scrollbar">
            {shownParts.map((p) => {
              const s = partStats(p);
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
                  className={`flex min-h-11 shrink-0 flex-col items-start justify-center rounded-xl px-4 text-left transition-colors ${focusRing} ${
                    active ? 'bg-[var(--bg-card)] shadow-[var(--shadow-sm)]' : 'hover:bg-[var(--bg-card)]/60'
                  }`}
                >
                  <span className={`text-sm font-bold ${active ? 'text-[var(--brand-text)]' : 'text-[var(--text-secondary)]'}`}>{PART_INFO[p].title}</span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {PART_INFO[p].subtitle} · {s.practised}/{s.total}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <div className="w-full sm:w-52">
              <div className="mb-1.5 flex items-baseline justify-between text-xs">
                <span className="font-semibold text-[var(--text-primary)]">Đã luyện {stats.practised}/{stats.total}</span>
                {stats.practised > 0 && <span className="text-[var(--text-secondary)]">TB {stats.averageBest}%</span>}
              </div>
              <Meter value={pct} label="Tiến độ luyện đề" />
            </div>
            <button
              type="button"
              onClick={() => onStart(specForPart(test, part))}
              className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--brand)] px-6 text-sm font-bold text-[var(--text-inverse)] shadow-[0_8px_20px_-8px_var(--brand)] transition hover:brightness-95 ${focusRing}`}
            >
              <ListChecks className="h-4 w-4" /> Luyện cả {PART_INFO[part].title}
            </button>
          </div>
        </div>

        <div id="part-panel" role="tabpanel" aria-labelledby={`part-tab-${part}`} className="space-y-3">
          <h3 className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">
            {PART_INFO[part].subtitle} <span className="font-medium text-[var(--text-muted)]">({items.length} mục)</span>
          </h3>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <ItemRow key={item.id} item={item} best={progress[progressKey(test, item)]?.best} onStart={() => onStart(specForItem(test, item))} />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
