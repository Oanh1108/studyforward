"use client";

import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Headphones, ListChecks, Mic, Play } from 'lucide-react';
import { PART_INFO, partsOf, toeicYears, type DictationItem, type ToeicPart, type ToeicTest } from '@/lib/dictation/toeic';
import { progressKey, specForItem, specForPart } from '@/lib/dictation/toeic/practice';
import { PASS_SCORE, summarize, type ProgressMap } from '@/lib/dictation/progress';
import { useT } from '@/lib/i18n/useT';
import type { PracticeSpec } from './types';

const SHOWN_PARTS: ToeicPart[] = [1, 2];
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E2A3B]';

const shownItemsOf = (test: ToeicTest) => test.items.filter((i) => SHOWN_PARTS.includes(i.part));

function Meter({
  value,
  label,
  tone = 'idle',
}: {
  value: number;
  label: string;
  tone?: 'idle' | 'active' | 'done';
}) {
  const height = tone === 'active' ? 'h-2' : 'h-1.5';
  const fill = tone === 'done' ? 'bg-emerald-600' : tone === 'active' ? 'bg-rose-600' : 'bg-slate-200';
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={`${height} w-full overflow-hidden rounded-full bg-slate-200/70`}
    >
      <div className={`h-full rounded-full transition-all ${fill}`} style={{ width: `${value}%` }} />
    </div>
  );
}

function SoundBars() {
  return (
    <span aria-hidden="true" className="inline-flex h-3.5 items-end gap-0.5">
      <span className="w-0.5 animate-pulse rounded-full bg-[#8C2332]" style={{ height: '60%' }} />
      <span className="w-0.5 animate-pulse rounded-full bg-[#8C2332] [animation-delay:150ms]" style={{ height: '100%' }} />
      <span className="w-0.5 animate-pulse rounded-full bg-[#8C2332] [animation-delay:300ms]" style={{ height: '75%' }} />
    </span>
  );
}

function ItemPill({ item, best, onStart }: { item: DictationItem; best?: number; onStart: () => void }) {
  const done = best !== undefined && best >= PASS_SCORE;
  const active = best !== undefined && best < PASS_SCORE;

  return (
    <li>
      <button
        type="button"
        onClick={onStart}
        className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full py-2.5 px-3 text-xs font-bold transition-all ${focusRing} ${
          done
            ? 'bg-[#DCF2E4] text-[#146C32] hover:brightness-95'
            : active
              ? 'bg-[#F8DADF] text-[#8C2332] hover:bg-[#F3C8CF]'
              : 'bg-[#F8F1F2] text-[#524345] hover:bg-[#EFE2E4] hover:text-[#8C2332]'
        }`}
      >
        {active && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#8C2332]" aria-hidden="true" />}
        <span className="whitespace-nowrap">{item.label}</span>
        {done && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
        {active && best !== undefined && (
          <span className="text-[11px] font-extrabold tabular-nums opacity-85">{best}%</span>
        )}
      </button>
    </li>
  );
}

export interface ToeicNav {
  testId: string | null;
  part: ToeicPart;
  year?: number;
}

export function ToeicBrowser({
  progress,
  nav,
  onNavChange,
  onStart,
  practiceType: controlledType,
  onPracticeTypeChange,
}: {
  progress: ProgressMap;
  nav: ToeicNav;
  onNavChange: (nav: ToeicNav) => void;
  onStart: (spec: PracticeSpec) => void;
  practiceType?: 'dictation' | 'shadowing';
  onPracticeTypeChange?: (type: 'dictation' | 'shadowing') => void;
  toolbar?: React.ReactNode;
}) {
  const t = useT();
  const years = toeicYears();
  const test = nav.testId ? years.flatMap((y) => y.tests).find((t) => t.id === nav.testId) : undefined;
  const year = years.find((y) => y.tests.some((t) => t.id === nav.testId))?.year ?? nav.year ?? years[0]?.year;
  const [localType, setLocalType] = useState<'dictation' | 'shadowing'>('dictation');
  const practiceType = controlledType ?? localType;
  const setPracticeType = onPracticeTypeChange ?? setLocalType;
  const tests = years.find((y) => y.year === year)?.tests ?? [];

  const open = (id: string) => {
    onNavChange({ testId: id, part: 1, year });
    window.scrollTo({ top: 0 });
  };

  // ---------- Trang 1: Lưới thẻ bài tập Test 1 – Test 10 ----------
  if (!test) {
    if (tests.length === 0) return <p className="text-sm text-zinc-500">{t('Chưa có đề TOEIC nào.')}</p>;

    const testSummaries = tests.map((toeicTest) => {
      const items = shownItemsOf(toeicTest);
      const s = summarize(progress, items.map((i) => progressKey(toeicTest, i)));
      const nextItem = items.find((i) => {
        const entry = progress[progressKey(toeicTest, i)];
        return !entry || entry.best < PASS_SCORE;
      });
      return { toeicTest, items, s, nextItem };
    });

    const totalPractised = testSummaries.reduce((acc, x) => acc + x.s.practised, 0);
    const totalItems = testSummaries.reduce((acc, x) => acc + x.s.total, 0);
    const doneTestsCount = testSummaries.filter((x) => x.s.total > 0 && x.s.passed === x.s.total).length;
    const activeTestsCount = testSummaries.filter((x) => x.s.practised > 0 && !(x.s.total > 0 && x.s.passed === x.s.total)).length;
    const rawOverallPct = totalItems > 0 ? (totalPractised / totalItems) * 100 : 0;
    const overallPct = Math.round(rawOverallPct);
    const overallPctLabel =
      totalPractised === 0 ? '0%' : rawOverallPct < 1 ? `${rawOverallPct.toFixed(1)}%` : `${overallPct}%`;
    const overallBarValue = totalPractised > 0 ? Math.max(2, rawOverallPct) : 0;

    return (
      <div className="space-y-5">
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {testSummaries.map(({ toeicTest, s, nextItem }) => {
            const pct = Math.round((s.practised / Math.max(1, s.total)) * 100);
            const isDone = s.total > 0 && s.passed === s.total;
            const isActive = s.practised > 0 && !isDone;
            const tone = isDone ? 'done' : isActive ? 'active' : 'idle';

            return (
              <li key={toeicTest.id}>
                <div
                  onClick={() => open(toeicTest.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      open(toeicTest.id);
                    }
                  }}
                  className={`group relative flex h-full min-h-[10.5rem] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-rose-200 hover:shadow-md ${focusRing} ${
                    isActive ? 'border-[#9E2A3B]/25 ring-1 ring-[#9E2A3B]/15' : 'border-[#EFE4E4]/80'
                  }`}
                >
                  <span aria-hidden="true" className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-[#FAF3F3]" />

                  <div className="relative flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-extrabold tracking-tight text-[#231F20]">Test {toeicTest.test}</h2>
                        {isActive && <SoundBars />}
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-zinc-400">
                        {t('ETS {year} • {total} câu', { year: year ?? '', total: s.total })}
                      </p>
                    </div>
                    {isDone ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DCF2E4] px-2.5 py-0.5 text-[11px] font-bold text-[#146C32]">
                        <Check className="h-3 w-3" aria-hidden="true" /> {t('Hoàn thành')}
                      </span>
                    ) : isActive ? (
                      <span className="inline-flex shrink-0 items-center rounded-full bg-[#F8DADF] px-2.5 py-0.5 text-[11px] font-bold text-[#8C2332]">
                        {t('Đang luyện')}
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center rounded-full border border-[#E3D4D6] bg-[#EDE2E3] px-2.5 py-0.5 text-[11px] font-semibold text-[#524345]">
                        {t('Chưa luyện')}
                      </span>
                    )}
                  </div>

                  <div className="relative mt-6 space-y-2.5">
                    <Meter value={pct} label={t('Tiến độ Test {test}', { test: toeicTest.test })} tone={tone} />
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold tabular-nums text-zinc-500">
                        {isDone ? '100%' : `${s.practised}/${s.total}`}
                      </span>
                      {isActive && nextItem ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStart({ ...specForItem(toeicTest, nextItem), initialMode: practiceType });
                          }}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-full font-bold text-[#8C2332] hover:underline ${focusRing}`}
                        >
                          {t('Tiếp tục {label}', { label: nextItem.label })} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      ) : !isDone ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-600 opacity-0 transition-opacity group-hover:opacity-100">
                          {t('Bắt đầu')} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Thống kê tổng quan gọn nhẹ */}
        <section
          aria-label={t('Tổng quan tiến độ luyện nghe')}
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#EFE4E4] bg-white/90 px-5 py-3.5 shadow-2xs"
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div>
              <span className="text-zinc-500">{t('Tổng số câu đã luyện:')} </span>
              <strong className="font-extrabold tabular-nums text-[#231F20]">
                {t('{practised}/{total} câu', { practised: totalPractised, total: totalItems })}
              </strong>
              <span className="ml-1.5 font-semibold tabular-nums text-rose-600">({overallPctLabel})</span>
            </div>
            <div>
              <span className="text-zinc-500">{t('Đang luyện:')} </span>
              <strong className="font-extrabold tabular-nums text-[#8C2332]">{t('{count} đề', { count: activeTestsCount })}</strong>
            </div>
            <div>
              <span className="text-zinc-500">{t('Hoàn thành:')} </span>
              <strong className="font-extrabold tabular-nums text-[#146C32]">
                {t('{done}/{total} đề', { done: doneTestsCount, total: tests.length })}
              </strong>
            </div>
          </div>
          <div className="w-full sm:w-44">
            <Meter value={overallBarValue} label={t('Tiến độ tổng thể')} tone={overallPct === 100 ? 'done' : totalPractised > 0 ? 'active' : 'idle'} />
          </div>
        </section>
      </div>
    );
  }

  // ---------- Trang 2: Chi tiết đề (ETS 2026 · Test X) ----------
  const shownItems = shownItemsOf(test);
  const shownParts = partsOf(test).filter((p) => SHOWN_PARTS.includes(p));
  const partStats = (p: ToeicPart) =>
    summarize(
      progress,
      test.items.filter((i) => i.part === p).map((i) => progressKey(test, i)),
    );
  const nextItem =
    shownItems.find((i) => {
      const entry = progress[progressKey(test, i)];
      return !entry || entry.best < PASS_SCORE;
    }) ?? shownItems[0];

  return (
    <div className="space-y-5">
      {/* Breadcrumb & Tiêu đề */}
      <div className="space-y-2">
        <nav aria-label={t('Đường dẫn')} className="flex items-center gap-2 text-xs font-semibold text-[#524345]">
          <button
            type="button"
            onClick={() => onNavChange({ testId: null, part: 1, year })}
            className={`cursor-pointer hover:text-[#8C2332] ${focusRing}`}
          >
            {t('Luyện nghe')}
          </button>
          <span>/</span>
          <span className="text-[#231F20]">{test.title}</span>
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavChange({ testId: null, part: 1, year })}
            aria-label={t('Quay lại danh sách đề')}
            className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-transparent text-[#231F20] transition-colors hover:bg-[#F3E4E6]/60 ${focusRing}`}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#231F20]">{test.title}</h2>
        </div>
      </div>

      {/* Hàng điều khiển */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t('Chế độ luyện tập')} className="inline-flex h-10 items-center rounded-xl border border-[#DFC7CA] bg-[#EAD6D8] p-1">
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
              className={`inline-flex h-full cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-all ${focusRing} ${
                practiceType === id ? 'bg-white text-[#8C2332] shadow-xs' : 'text-[#524345] hover:text-[#231F20]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {id === 'dictation' ? t('Chép chính tả') : label}
            </button>
          ))}
        </div>

        {nextItem && (
          <button
            type="button"
            onClick={() => onStart({ ...specForItem(test, nextItem), initialMode: practiceType })}
            className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#8C2332] to-[#B03244] px-5 text-sm font-bold text-white shadow-sm transition-all hover:brightness-110 ${focusRing}`}
          >
            <span>{t('Tiếp tục luyện tập')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Tiến độ từng Part + danh sách câu dạng viên thuốc tròn */}
      {shownParts.map((p) => {
        const stats = partStats(p);
        const pct = Math.round((stats.practised / Math.max(1, stats.total)) * 100);
        return (
          <section key={p} aria-labelledby={`part-title-${p}`} className="space-y-3.5 rounded-2xl bg-gradient-to-br from-white via-white to-[#FDF6F7] p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8C2332] to-[#B03244] text-sm font-black text-white shadow-xs">
                  P{p}
                </span>
                <div>
                  <h3 id={`part-title-${p}`} className="text-base font-extrabold text-[#231F20]">
                    {PART_INFO[p].title}{' '}
                    <span className="text-xs font-semibold text-zinc-500">{PART_INFO[p].subtitle}</span>
                  </h3>
                  <p className="text-xs font-semibold tabular-nums text-zinc-500">
                    {t('Đã luyện {practised}/{total} câu', { practised: stats.practised, total: stats.total })}
                    {stats.practised > 0 && ` · ${t('TB {score}%', { score: stats.averageBest })}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onStart({ ...specForPart(test, p), initialMode: practiceType })}
                className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#F8E7E9] px-4 text-xs font-bold text-[#8C2332] transition-colors hover:bg-[#8C2332] hover:text-white ${focusRing}`}
              >
                <ListChecks className="h-3.5 w-3.5" /> {t('Luyện cả {part}', { part: PART_INFO[p].title })}
              </button>
            </div>
            <Meter value={pct} label={t('Tiến độ {part}', { part: PART_INFO[p].title })} tone={stats.passed === stats.total && stats.total > 0 ? 'done' : stats.practised > 0 ? 'active' : 'idle'} />
            <ul className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10">
              {shownItems
                .filter((i) => i.part === p)
                .map((item) => (
                  <ItemPill
                    key={item.id}
                    item={item}
                    best={progress[progressKey(test, item)]?.best}
                    onStart={() => onStart({ ...specForItem(test, item), initialMode: practiceType })}
                  />
                ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
