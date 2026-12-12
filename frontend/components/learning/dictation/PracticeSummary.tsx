"use client";

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Volume2, RotateCcw, X } from 'lucide-react';
import type { PracticeSegment, SegmentOutcome } from './types';
import { MarkedSentence } from './WeakWords';

interface PracticeSummaryProps {
  title: string;
  subtitle?: string;
  /** The sentences of this run, in the order they were practised. */
  queue: PracticeSegment[];
  outcomes: SegmentOutcome[];
  onExit: () => void;
  onRestartAll: () => void;
  onRestartWeak: (weak: PracticeSegment[]) => void;
  /** Shadowing: the learner marks each sentence good or hard, so nothing here is a measured accuracy. */
  selfRated?: boolean;
  /** Extra material about this lesson, shown before the buttons. */
  children?: React.ReactNode;
  /** The lesson goes on past this run: how many sentences are not done, of how many, the first of them, and how to carry on. */
  remaining?: { count: number; total: number; from: number; onContinue: () => void };
  /** What one step is called: a YouTube lesson is done sentence by sentence, a TOEIC item in smaller pieces. */
  unit?: 'câu' | 'đoạn';
  /** What was typed for a sentence, so its mistakes can be looked at; undefined when it was not kept. */
  typedFor?: (segment: PracticeSegment) => string | undefined;
  /** Plays one sentence again. */
  onReplay?: (segment: PracticeSegment) => void;
  /** A visible player, for recordings that need one (YouTube), shown under the sentence it is saying. */
  player?: { id: string; node: React.ReactNode; onClose: () => void };
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';

/** Verdict for the average score. Colour is never the only signal: each tone has its own words and icon. */
function verdict(average: number) {
  if (average >= 90) return { label: 'Rất tốt', hint: 'Bạn nghe và chép gần như chính xác.', good: true };
  if (average >= 70) return { label: 'Khá tốt', hint: 'Còn vài chỗ nghe sót, luyện lại sẽ chắc hơn.', good: false };
  return { label: 'Cần luyện thêm', hint: 'Nghe chậm lại rồi luyện lại những chỗ chưa đúng.', good: false };
}

const buttonBase = `inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold sm:w-auto sm:px-3.5 ${focusRing}`;

export function PracticeSummary({ title, subtitle, queue, outcomes, onExit, onRestartAll, onRestartWeak, selfRated, children, remaining, typedFor, onReplay, player, unit = 'câu' }: PracticeSummaryProps) {
  const [open, setOpen] = useState<string | null>(null);
  // starting over throws away every result, so it is asked twice
  const [confirming, setConfirming] = useState(false);
  const left = remaining?.count ? remaining : undefined;
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Move focus to the result so a screen reader announces it and Tab continues from the actions.
  useEffect(() => headingRef.current?.focus(), []);

  const scoreOf = (s: PracticeSegment) => outcomes.find((o) => o.segmentId === s.id)?.score ?? 0;
  const total = queue.length;
  const redo = selfRated ? 'Đọc lại' : 'Gõ lại';
  const average = total ? Math.round(queue.reduce((n, s) => n + scoreOf(s), 0) / total) : 0;
  const weak = queue.filter((s) => scoreOf(s) < 100);
  const perfect = total - weak.length;
  // the worst first; ties stay in the order practised
  const worstFirst = [...weak].sort((a, b) => scoreOf(a) - scoreOf(b));
  const { label, hint, good } = selfRated
    ? { label: weak.length ? `Còn ${unit} khó` : 'Rất tốt', hint: weak.length ? `Luyện đọc lại những ${unit} bạn đã đánh dấu khó.` : `Bạn đọc theo được tất cả các ${unit}.`, good: weak.length === 0 }
    : verdict(average);
  const Icon = good ? CheckCircle2 : AlertCircle;

  return (
    <section aria-labelledby="summary-title" className={`mb-24 w-full animate-fade-up overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] ${weak.length ? '' : 'mx-auto max-w-3xl'}`}>
      <header className="border-b border-[var(--border)] px-5 py-4 md:px-8">
        <p className="truncate text-sm font-semibold text-[var(--brand-text)]">{title}</p>
        {subtitle && <p className="truncate text-xs text-[var(--text-muted)]">{subtitle}{left && ` · còn ${left.count} ${unit}`}</p>}
        {left && (
          <div className="mt-2 flex items-center gap-3">
          <div role="progressbar" aria-label="Tiến độ cả bài" aria-valuemin={0} aria-valuemax={left.total} aria-valuenow={left.total - left.count} className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]">
            <div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${Math.max(1, ((left.total - left.count) / left.total) * 100)}%` }} />
          </div>
          <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--text-secondary)]">{Math.round(((left.total - left.count) / left.total) * 100)}%</span>
          </div>
        )}
      </header>

      <div className={weak.length ? 'lg:grid lg:grid-cols-[minmax(320px,2fr)_minmax(0,3fr)] lg:grid-rows-[auto_1fr]' : ''}>
      <div className="space-y-4 px-5 py-5 md:px-8 md:py-6 lg:col-start-1 lg:row-start-1">
        <div className="flex items-baseline gap-1">
          <p className="text-6xl font-extrabold leading-none tabular-nums tracking-tight text-[var(--text-primary)] md:text-7xl">
            {average}
            <span className="text-3xl font-bold text-[var(--text-muted)]">%</span>
          </p>
          <p className="ml-2 text-sm font-semibold text-[var(--text-secondary)]">{selfRated ? unit === 'câu' ? 'Câu đọc ổn' : 'Đoạn đọc ổn' : 'Từ đúng (trung bình)'}</p>
        </div>

        <div className="min-w-0 space-y-2">
          <h2 id="summary-title" ref={headingRef} tabIndex={-1} className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-[var(--text-primary)] outline-none md:text-2xl">
            <Icon className={`h-6 w-6 shrink-0 ${good ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`} aria-hidden="true" />
            {left ? 'Xong lượt này' : 'Hoàn thành bài luyện'} · {label}
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">{hint}</p>

          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {selfRated ? 'Đọc ổn' : 'Đúng hoàn toàn'} {perfect}/{total} {unit}
          </p>
          {/* one bar per sentence, in the order practised; the legend below says what the colours mean */}
          <ol className={`flex ${total > 60 ? 'gap-0' : 'gap-1'}`} aria-label={`Kết quả từng ${unit}`}>
            {queue.map((s, i) => {
              const ok = scoreOf(s) >= 100;
              return <li key={s.id} className={`h-2 flex-1 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-400'}`} aria-label={`${unit === 'câu' ? 'Câu' : 'Đoạn'} ${i + 1}: ${ok ? 'đúng hoàn toàn' : `${scoreOf(s)}%`}`} />;
            })}
          </ol>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />{selfRated ? 'Đọc ổn' : 'Đúng hoàn toàn'}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />Cần luyện lại</span>
          </p>
          {/* what to do next, here and not under the list */}
          {(left || weak.length > 0) && (
            <div className="!mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {left && (
                <button type="button" onClick={left.onContinue} className={`${buttonBase} bg-[var(--brand)] text-[var(--text-inverse)] hover:brightness-95`}>
                  Học tiếp từ {unit} {left.from} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              {weak.length > 0 && (
                <button type="button" onClick={() => onRestartWeak(weak)} className={`${buttonBase} ${left ? 'border border-[var(--brand)] text-[var(--brand-text)] hover:bg-[var(--brand-light)]' : 'bg-[var(--brand)] text-[var(--text-inverse)] hover:brightness-95'}`}>
                  {selfRated ? `Luyện lại ${unit} khó` : `Luyện lại ${unit} sai`} ({weak.length})
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {weak.length > 0 && (
        <div className="border-t border-[var(--border)] bg-[var(--bg-subtle)] px-5 py-4 md:px-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-l lg:border-t-0 lg:py-6">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Các {unit} cần luyện lại ({weak.length})</h3>
          {!selfRated && typedFor && weak.some((s) => typedFor(s) === undefined) && (
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {unit === 'câu' ? 'Câu' : 'Đoạn'} không tô màu được làm từ trước, khi app chưa lưu chữ bạn gõ. Bấm “{redo}” để xem chỗ sai.
            </p>
          )}
          <ul className="mt-2 divide-y divide-[var(--border)]">
            {worstFirst.map((s) => {
              const typed = selfRated ? undefined : typedFor?.(s);
              const expanded = open === s.id && typed !== undefined;
              // what went wrong is marked in the line itself, so nothing has to be opened to see it
              const sentence = typed === undefined ? s.text : <MarkedSentence target={s.text} typed={typed} />;
              const playing = player?.id === s.id;
              const score = <span data-score className="shrink-0 font-bold leading-7 tabular-nums text-amber-700 dark:text-amber-300">{selfRated ? 'Khó' : `${scoreOf(s)}%`}</span>;
              return (
                <li key={s.id} className={`flex flex-wrap items-start gap-2 py-2 text-sm ${playing ? 'rounded-lg bg-[var(--brand-light)]' : ''}`}>
                  {onReplay && (
                    <button type="button" onClick={() => onReplay(s)} aria-label={`Nghe lại: ${s.text}`} title="Nghe lại câu này" className={`-my-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--brand-text)] hover:bg-[var(--brand-light)] ${focusRing}`}>
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  <div className="min-w-0 flex-1">
                    {typed === undefined ? (
                      <div className="flex items-start justify-between gap-4">
                        <span className="min-w-0 leading-7 text-[var(--text-secondary)]">{sentence}</span>
                        {score}
                      </div>
                    ) : (
                      <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : s.id)} className={`flex w-full items-start justify-between gap-3 rounded-lg text-left ${focusRing}`}>
                        <span className="min-w-0 flex-1 leading-7 text-[var(--text-secondary)]">{sentence}</span>
                        {score}
                        <ChevronDown className={`mt-1.5 h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                      </button>
                    )}
                    {expanded && (
                      <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                        {typed.trim() ? <>Bạn gõ: <span className="text-[var(--text-secondary)]">{typed}</span></> : `Bạn đã xem đáp án mà chưa gõ ${unit} này.`}
                      </p>
                    )}
                  </div>
                  <button type="button" onClick={() => onRestartWeak([s])} aria-label={`${redo} ${unit}: ${s.text}`} className={`-my-1 min-h-9 shrink-0 rounded-lg px-2 text-xs font-bold text-[var(--brand-text)] hover:bg-[var(--brand-light)] ${focusRing}`}>
                    {redo}
                  </button>
                  {/* on a line of its own, so a phone gives it the full width */}
                  {playing && (
                    <div ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className="mt-1 flex basis-full items-start gap-1 pb-1 sm:pl-11">
                      {player.node}
                      <button type="button" onClick={player.onClose} aria-label="Đóng video" title="Đóng video" className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <footer className="flex flex-col-reverse gap-3 border-t border-[var(--border)] px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center md:px-8 lg:col-start-1 lg:row-start-2 lg:items-end lg:border-t-0 lg:pb-6 lg:pt-0">
        {confirming ? (
          <div role="group" aria-label="Xác nhận làm lại từ đầu" onKeyDown={(e) => e.key === 'Escape' && setConfirming(false)} className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-[var(--text-primary)]">Xoá kết quả {left ? left.total - left.count : total} {unit} đã làm?</p>
            <button type="button" onClick={onRestartAll} className={`min-h-11 rounded-xl border border-rose-300 px-3 text-sm font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-700 dark:text-rose-300 dark:hover:bg-rose-950/40 ${focusRing}`}>
              Xoá và làm lại
            </button>
            <button type="button" autoFocus onClick={() => setConfirming(false)} className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
              Huỷ
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-1 sm:justify-start">
            <button type="button" onClick={onExit} className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Về danh sách
            </button>
            <button type="button" onClick={() => setConfirming(true)} className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Làm lại từ đầu
            </button>
          </div>
        )}
      </footer>
      </div>

      {children && <div className="border-t border-[var(--border)] px-5 py-3 empty:hidden md:px-8">{children}</div>}
    </section>
  );
}
