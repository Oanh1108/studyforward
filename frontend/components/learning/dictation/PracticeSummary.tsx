"use client";

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Dumbbell, RotateCcw, Volume2, X } from 'lucide-react';
import type { PracticeSegment, SegmentOutcome } from './types';
import { MarkedSentence } from './WeakWords';
import { useT } from '@/lib/i18n/useT';
import { translateSubtitle } from './PracticeParts';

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
  const t = useT();
  const [open, setOpen] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const left = remaining?.count ? remaining : undefined;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  const scoreOf = (s: PracticeSegment) => outcomes.find((o) => o.segmentId === s.id)?.score ?? 0;
  const total = queue.length;
  const average = total ? Math.round(queue.reduce((n, s) => n + scoreOf(s), 0) / total) : 0;
  const weak = queue.filter((s) => scoreOf(s) < 100);
  const perfect = total - weak.length;
  const worstFirst = [...weak].sort((a, b) => scoreOf(a) - scoreOf(b));
  const rawVerdict = selfRated
    ? {
        label: weak.length ? t('Đang tiến bộ') : t('Xuất sắc'),
        hint: weak.length
          ? t('Luyện đọc lại những {unit} bạn đã đánh dấu khó.', { unit: t(unit) })
          : t('Bạn đọc theo được tất cả các {unit}.', { unit: t(unit) }),
        good: weak.length === 0,
      }
    : (() => {
        const v = verdict(average);
        return { label: t(v.label), hint: t(v.hint), good: v.good };
      })();
  const { label, hint, good } = rawVerdict;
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
                  {translateSubtitle(subtitle, t)}
                  {left && ` · ${t('còn {n} {unit}', { n: left.count, unit: t(unit) })}`}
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
                aria-label={t('Tiến độ cả bài')}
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
                {selfRated ? (unit === 'câu' ? t('Câu đọc ổn') : t('Đoạn đọc ổn')) : t('Từ đúng (trung bình)')}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#231F20]">
                <span>{selfRated ? t('Đọc ổn') : t('Đúng hoàn toàn')}</span>
                <span className="tabular-nums">
                  {unit === 'đoạn' ? t('{a}/{b} đoạn', { a: perfect, b: total }) : t('{a}/{b} câu', { a: perfect, b: total })}
                </span>
              </div>
              <ol className={`flex ${total > 60 ? 'gap-0' : 'gap-1.5'}`} aria-label={t('Kết quả từng {unit}', { unit: t(unit) })}>
                {queue.map((s, i) => {
                  const ok = scoreOf(s) >= 100;
                  return (
                    <li
                      key={s.id}
                      className={`h-2 flex-1 rounded-full ${ok ? 'bg-[#15803D]' : 'bg-amber-400'}`}
                      aria-label={t('{unit} {n}: {status}', { unit: unit === 'câu' ? t('Câu') : t('Đoạn'), n: i + 1, status: ok ? t('đúng hoàn toàn') : `${scoreOf(s)}%` })}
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
              <span>{left ? t('Xong lượt này') : t('Hoàn thành bài luyện')}</span>
            </h2>
            <p className="text-xs leading-relaxed text-zinc-500">{hint}</p>

            {left && (
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={left.onContinue}
                  className={`inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#8C2332] px-5 text-sm font-bold text-white transition-all hover:brightness-110 ${focusRing}`}
                >
                  {t('Học tiếp từ {unit} {from}', { unit: t(unit), from: left.from })} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Một hàng ba nút, chỉ có biểu tượng: Luyện lại đoạn sai | Về danh sách | Làm lại từ đầu */}
        <footer className="border-t border-[#EFE4E4] pt-4">
          {confirming ? (
            <div
              role="group"
              aria-label={t('Xác nhận làm lại từ đầu')}
              onKeyDown={(e) => e.key === 'Escape' && setConfirming(false)}
              className="flex flex-wrap items-center gap-2"
            >
              <p className="w-full text-xs font-semibold text-[#231F20]">
                {t('Xoá kết quả {n} {unit} đã làm?', { n: left ? left.total - left.count : total, unit: t(unit) })}
              </p>
              <button
                type="button"
                onClick={onRestartAll}
                className={`h-9 cursor-pointer rounded-full bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700 ${focusRing}`}
              >
                {t('Xoá và làm lại')}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => setConfirming(false)}
                className={`h-9 cursor-pointer rounded-full px-3 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 ${focusRing}`}
              >
                {t('Huỷ')}
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onExit}
                aria-label={t('Về danh sách')}
                title={t('Về danh sách')}
                className={`inline-flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full border border-[#EFE4E4] bg-white px-3 text-zinc-700 transition-colors hover:bg-[#FAF3F3] ${focusRing}`}
              >
                <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
              {weak.length > 0 && (
                <button
                  type="button"
                  onClick={() => onRestartWeak(weak)}
                  aria-label={`${selfRated ? t('Luyện lại {unit} khó', { unit: t(unit) }) : t('Luyện lại {unit} sai', { unit: t(unit) })} (${weak.length})`}
                  title={`${selfRated ? t('Luyện lại {unit} khó', { unit: t(unit) }) : t('Luyện lại {unit} sai', { unit: t(unit) })} (${weak.length})`}
                  className={`inline-flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3 text-sm font-bold transition-all ${
                    left
                      ? 'border border-[#8C2332] bg-white text-[#8C2332] hover:bg-[#FAF3F3]'
                      : 'bg-[#8C2332] text-white hover:brightness-110'
                  } ${focusRing}`}
                >
                  <Dumbbell className="h-[18px] w-[18px]" aria-hidden="true" />
                  <span className="tabular-nums" aria-hidden="true">{weak.length}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirming(true)}
                aria-label={t('Làm lại từ đầu')}
                title={t('Làm lại từ đầu')}
                className={`inline-flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full border border-[#EFE4E4] bg-white px-3 text-zinc-700 transition-colors hover:bg-[#FAF3F3] ${focusRing}`}
              >
                <RotateCcw className="h-[18px] w-[18px]" aria-hidden="true" />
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
            {unit === 'đoạn' ? t('Các đoạn cần luyện lại ({n})', { n: weak.length }) : t('Các câu cần luyện lại ({n})', { n: weak.length })}
          </h3>
          {!selfRated && typedFor && weak.some((s) => typedFor(s) === undefined) && (
            <p className="mt-1 text-xs text-zinc-500">
              {t('{unit} không tô màu được làm từ trước, khi app chưa lưu chữ bạn gõ. Bấm “Luyện lại đoạn sai” để xem chỗ sai.', { unit: unit === 'câu' ? t('Câu') : t('Đoạn') })}
            </p>
          )}

          <ul className="mt-3 divide-y divide-[#EFE4E4]">
            {worstFirst.map((s) => {
              const typed = selfRated ? undefined : typedFor?.(s);
              const expanded = open === s.id && typed !== undefined;
              const sentence = typed === undefined ? <span>{s.text}</span> : <MarkedSentence target={s.text} typed={typed} />;
              const playing = player?.id === s.id;
              const score = (
                <span data-score className="shrink-0 text-xs font-extrabold leading-6 tabular-nums text-amber-700">
                  {selfRated ? t('Khó') : `${scoreOf(s)}%`}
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
                      aria-label={t('Nghe lại: {text}', { text: s.text })}
                      title={t('Nghe lại câu này')}
                      className={`-mt-1 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-[#8C2332] shadow-2xs transition-colors hover:bg-[#8C2332] hover:text-white ${focusRing}`}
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
                        <div className="flex h-6 shrink-0 items-center gap-1">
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
                            {t('Bạn gõ:')} <span className="font-medium text-zinc-700">{typed}</span>
                          </>
                        ) : (
                          t('Bạn đã xem đáp án mà chưa gõ {unit} này.', { unit: t(unit) })
                        )}
                      </p>
                    )}
                  </div>

                  {playing && (
                    <div
                      ref={(el) => el?.scrollIntoView({ block: 'nearest' })}
                      className="mt-1 flex basis-full items-start gap-1 pb-1 sm:pl-10"
                    >
                      {player.node}
                      <button
                        type="button"
                        onClick={player.onClose}
                        aria-label={t('Đóng video')}
                        title={t('Đóng video')}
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
