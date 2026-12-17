"use client";

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, RotateCcw, Volume2, X } from 'lucide-react';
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

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C2332]';

function verdict(average: number) {
  if (average >= 90) return { label: 'Xuất sắc', hint: 'Bạn nghe và chép gần như chính xác.', good: true };
  if (average >= 70) return { label: 'Đang tiến bộ', hint: 'Còn vài chỗ nghe sót, luyện lại sẽ chắc hơn.', good: false };
  return { label: 'Đang tiến bộ', hint: 'Nghe chậm lại rồi luyện lại những chỗ chưa đúng.', good: false };
}

export function PracticeSummary({
  title,
  subtitle,
  queue,
  outcomes,
  onExit,
  onRestartAll,
  onRestartWeak,
  selfRated,
  children,
  remaining,
  typedFor,
  onReplay,
  player,
  unit = 'câu',
}: PracticeSummaryProps) {
  const [open, setOpen] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const left = remaining?.count ? remaining : undefined;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  const scoreOf = (s: PracticeSegment) => outcomes.find((o) => o.segmentId === s.id)?.score ?? 0;
  const total = queue.length;
  const redo = selfRated ? 'Đọc lại' : 'Gõ lại';
  const average = total ? Math.round(queue.reduce((n, s) => n + scoreOf(s), 0) / total) : 0;
  const weak = queue.filter((s) => scoreOf(s) < 100);
  const perfect = total - weak.length;
  const worstFirst = [...weak].sort((a, b) => scoreOf(a) - scoreOf(b));
  const { label, hint, good } = selfRated
    ? {
        label: weak.length ? 'Đang tiến bộ' : 'Xuất sắc',
        hint: weak.length ? `Luyện đọc lại những ${unit} bạn đã đánh dấu khó.` : `Bạn đọc theo được tất cả các ${unit}.`,
        good: weak.length === 0,
      }
    : verdict(average);
  const Icon = good ? CheckCircle2 : AlertCircle;

  return (
    <section
      aria-labelledby="summary-title"
      className={`mb-24 w-full animate-fade-up ${weak.length ? 'grid grid-cols-1 gap-5 lg:grid-cols-12' : 'mx-auto max-w-2xl'}`}
    >
      {/* Cột trái (5 cột): Thẻ trắng tóm tắt điểm & CTA */}
      <div className={`${weak.length ? 'lg:col-span-5' : ''} flex flex-col justify-between gap-5 rounded-2xl bg-white p-6 shadow-xs`}>
        <div className="space-y-5">
          {/* Header: ETS 2026 · Test X + Tên Part + Badge */}
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-base font-extrabold text-[#231F20]">{title}</p>
              {subtitle && (
                <p className="mt-0.5 truncate text-xs font-medium text-zinc-500">
                  {subtitle}
                  {left && ` · còn ${left.count} ${unit}`}
                </p>
              )}
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                good ? 'bg-[#DCF2E4] text-[#146C32]' : 'bg-[#F8DADF] text-[#8C2332]'
              }`}
            >
              {label}
            </span>
          </header>

          {left && (
            <div className="flex items-center gap-3">
              <div
                role="progressbar"
                aria-label="Tiến độ cả bài"
                aria-valuemin={0}
                aria-valuemax={left.total}
                aria-valuenow={left.total - left.count}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EFE4E4]"
              >
                <div
                  className="h-full rounded-full bg-[#8C2332]"
                  style={{ width: `${Math.max(1, ((left.total - left.count) / left.total) * 100)}%` }}
                />
              </div>
              <span className="shrink-0 text-xs font-bold tabular-nums text-zinc-600">
                {Math.round(((left.total - left.count) / left.total) * 100)}%
              </span>
            </div>
          )}

          {/* Hộp điểm số % + thanh phân bổ 4 đoạn */}
          <div className="space-y-3 rounded-xl bg-[#FCF6F7] p-4">
            <div className="flex items-baseline gap-2">
              <p className="text-5xl font-black leading-none tabular-nums tracking-tight text-[#231F20]">
                {average}
                <span className="text-2xl font-bold text-zinc-400">%</span>
              </p>
              <p className="text-xs font-semibold text-zinc-500">
                {selfRated ? (unit === 'câu' ? 'Câu đọc ổn' : 'Đoạn đọc ổn') : 'Từ đúng (trung bình)'}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#231F20]">
                <span>{selfRated ? 'Đọc ổn' : 'Đúng hoàn toàn'}</span>
                <span className="tabular-nums">
                  {perfect}/{total} {unit}
                </span>
              </div>
              <ol className={`flex ${total > 60 ? 'gap-0' : 'gap-1.5'}`} aria-label={`Kết quả từng ${unit}`}>
                {queue.map((s, i) => {
                  const ok = scoreOf(s) >= 100;
                  return (
                    <li
                      key={s.id}
                      className={`h-2 flex-1 rounded-full ${ok ? 'bg-[#15803D]' : 'bg-amber-400'}`}
                      aria-label={`${unit === 'câu' ? 'Câu' : 'Đoạn'} ${i + 1}: ${ok ? 'đúng hoàn toàn' : `${scoreOf(s)}%`}`}
                    />
                  );
                })}
              </ol>
            </div>
          </div>

          {/* Thông báo trạng thái + cụm CTA */}
          <div className="space-y-3">
            <h2
              id="summary-title"
              ref={headingRef}
              tabIndex={-1}
              className="flex items-center gap-2 text-base font-extrabold text-[#231F20] outline-none"
            >
              <Icon className={`h-5 w-5 shrink-0 ${good ? 'text-[#15803D]' : 'text-amber-600'}`} aria-hidden="true" />
              <span>{left ? 'Xong lượt này' : 'Hoàn thành bài luyện'}</span>
            </h2>
            <p className="text-xs leading-relaxed text-zinc-500">{hint}</p>

            {(left || weak.length > 0) && (
              <div className="flex flex-col gap-2 pt-1">
                {left && (
                  <button
                    type="button"
                    onClick={left.onContinue}
                    className={`inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#8C2332] px-5 text-sm font-bold text-white transition-all hover:brightness-110 ${focusRing}`}
                  >
                    Học tiếp từ {unit} {left.from} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                {weak.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onRestartWeak(weak)}
                    className={`inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition-all ${
                      left
                        ? 'border border-[#8C2332] bg-white text-[#8C2332] hover:bg-[#FAF3F3]'
                        : 'bg-[#8C2332] text-white hover:brightness-110'
                    } ${focusRing}`}
                  >
                    {selfRated ? `Luyện lại ${unit} khó` : `Luyện lại ${unit} sai`} ({weak.length})
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Hàng 2 nút phụ: Về danh sách | Làm lại từ đầu */}
        <footer className="border-t border-[#EFE4E4] pt-4">
          {confirming ? (
            <div
              role="group"
              aria-label="Xác nhận làm lại từ đầu"
              onKeyDown={(e) => e.key === 'Escape' && setConfirming(false)}
              className="flex flex-wrap items-center gap-2"
            >
              <p className="w-full text-xs font-semibold text-[#231F20]">
                Xoá kết quả {left ? left.total - left.count : total} {unit} đã làm?
              </p>
              <button
                type="button"
                onClick={onRestartAll}
                className={`h-9 cursor-pointer rounded-full bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700 ${focusRing}`}
              >
                Xoá và làm lại
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => setConfirming(false)}
                className={`h-9 cursor-pointer rounded-full px-3 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 ${focusRing}`}
              >
                Huỷ
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExit}
                className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#EFE4E4] bg-white px-3 text-xs font-bold text-zinc-700 transition-colors hover:bg-[#FAF3F3] ${focusRing}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Về danh sách
              </button>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#EFE4E4] bg-white px-3 text-xs font-bold text-zinc-700 transition-colors hover:bg-[#FAF3F3] ${focusRing}`}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Làm lại từ đầu
              </button>
            </div>
          )}
        </footer>

        {children && <div className="border-t border-[#EFE4E4] pt-3 empty:hidden">{children}</div>}
      </div>

      {/* Cột phải (7 cột): Nền #FDF7F7 danh sách các đoạn cần luyện lại */}
      {weak.length > 0 && (
        <div className="rounded-2xl bg-[#FDF7F7] p-6 lg:col-span-7">
          <h3 className="text-sm font-extrabold text-[#231F20]">
            Các {unit} cần luyện lại ({weak.length})
          </h3>
          {!selfRated && typedFor && weak.some((s) => typedFor(s) === undefined) && (
            <p className="mt-1 text-xs text-zinc-500">
              {unit === 'câu' ? 'Câu' : 'Đoạn'} không tô màu được làm từ trước, khi app chưa lưu chữ bạn gõ. Bấm “{redo}” để xem chỗ sai.
            </p>
          )}

          <ul className="mt-3 divide-y divide-[#EFE4E4]">
            {worstFirst.map((s) => {
              const typed = selfRated ? undefined : typedFor?.(s);
              const expanded = open === s.id && typed !== undefined;
              const sentence = typed === undefined ? <span>{s.text}</span> : <MarkedSentence target={s.text} typed={typed} />;
              const playing = player?.id === s.id;
              const score = (
                <span data-score className="shrink-0 text-xs font-extrabold tabular-nums text-amber-700">
                  {selfRated ? 'Khó' : `${scoreOf(s)}%`}
                </span>
              );

              return (
                <li
                  key={s.id}
                  className={`flex flex-wrap items-start gap-2.5 py-3 text-sm ${playing ? 'rounded-xl bg-[#F8E7E9] px-2' : ''}`}
                >
                  {onReplay && (
                    <button
                      type="button"
                      onClick={() => onReplay(s)}
                      aria-label={`Nghe lại: ${s.text}`}
                      title="Nghe lại câu này"
                      className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-[#8C2332] shadow-2xs transition-colors hover:bg-[#8C2332] hover:text-white ${focusRing}`}
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    {typed === undefined ? (
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 leading-6 text-[#231F20]">{sentence}</div>
                        {score}
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setOpen(expanded ? null : s.id)}
                        className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-lg text-left ${focusRing}`}
                      >
                        <div className="min-w-0 flex-1 leading-6">{sentence}</div>
                        <div className="flex shrink-0 items-center gap-1 pt-0.5">
                          {score}
                          <ChevronDown
                            className={`h-4 w-4 text-zinc-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    )}

                    {/* Hiển thị sẵn dòng nghĩa tiếng Việt mờ ngay bên dưới mỗi câu */}
                    {s.translation && (
                      <p className="text-xs leading-relaxed text-zinc-500/85">{s.translation}</p>
                    )}

                    {expanded && typed !== undefined && (
                      <p className="pt-0.5 text-xs text-zinc-500">
                        {typed.trim() ? (
                          <>
                            Bạn gõ: <span className="font-medium text-zinc-700">{typed}</span>
                          </>
                        ) : (
                          `Bạn đã xem đáp án mà chưa gõ ${unit} này.`
                        )}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onRestartWeak([s])}
                    aria-label={`${redo} ${unit}: ${s.text}`}
                    className={`h-8 shrink-0 cursor-pointer rounded-full bg-white px-3 text-xs font-bold text-[#8C2332] shadow-2xs transition-colors hover:bg-[#8C2332] hover:text-white ${focusRing}`}
                  >
                    {redo}
                  </button>

                  {playing && (
                    <div
                      ref={(el) => el?.scrollIntoView({ block: 'nearest' })}
                      className="mt-1 flex basis-full items-start gap-1 pb-1 sm:pl-10"
                    >
                      {player.node}
                      <button
                        type="button"
                        onClick={player.onClose}
                        aria-label="Đóng video"
                        title="Đóng video"
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-white ${focusRing}`}
                      >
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
    </section>
  );
}
