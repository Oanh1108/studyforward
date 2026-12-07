"use client";

/** Pieces of the practice screen shared by TOEIC and YouTube lessons. */

import React from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import type { WordComparison } from '@/lib/speechAudio';

export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';
export const primaryButton = `inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--brand)] px-6 text-sm font-bold text-[var(--text-inverse)] shadow-[0_8px_20px_-8px_var(--brand)] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${focusRing}`;
export const quietButton = `inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 sm:px-5 ${focusRing}`;

/** Keyboard hint, hidden on narrow screens where there is no keyboard to speak of. */
export function Key({ children, onBrand }: { children: React.ReactNode; onBrand?: boolean }) {
  return (
    <kbd className={`hidden rounded-md px-1.5 py-0.5 font-sans text-[11px] font-semibold md:inline ${onBrand ? 'bg-white/25' : 'border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'}`}>
      {children}
    </kbd>
  );
}

export function PracticeHeader({ title, subtitle, position, total, onExit }: { title: string; subtitle?: string; position: number; total: number; onExit: () => void }) {
  return (
    <header className="mb-4 flex items-center justify-between gap-4">
      <button type="button" onClick={onExit} className={`-ml-2 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${focusRing}`}>
        <ArrowLeft className="h-4 w-4" /> Thoát
      </button>
      <div className="min-w-0 text-center">
        <h1 className="truncate text-base font-extrabold tracking-tight text-[var(--text-primary)] md:text-lg">{title}</h1>
        {subtitle && <p className="truncate text-xs text-[var(--text-muted)]">{subtitle}</p>}
      </div>
      <p className="shrink-0 rounded-full bg-[var(--brand-light)] px-3 py-1.5 text-sm font-bold tabular-nums text-[var(--brand-text)]" aria-label={`Câu ${position + 1} trên ${total}`}>
        {position + 1}<span className="font-semibold opacity-60"> / {total}</span>
      </p>
    </header>
  );
}

/** Above this many sentences, one mark each would be too thin to see (or vanish on a phone). */
const MAX_MARKS = 24;

/** One mark per sentence for a short session, one continuous bar for a long one. */
export function ProgressTrack({ scores, current }: { scores: (number | undefined)[]; current: number }) {
  const tone = (score: number | undefined, i: number) =>
    score === undefined ? (i === current ? 'bg-[var(--brand)]' : 'bg-[var(--bg-muted)]') : score >= 100 ? 'bg-emerald-500' : 'bg-amber-400';

  if (scores.length <= MAX_MARKS) {
    return (
      <ol className="mb-5 flex gap-1.5" aria-label="Tiến độ bài luyện">
        {scores.map((score, i) => (
          <li key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${tone(score, i)}`} aria-current={i === current ? 'step' : undefined} />
        ))}
      </ol>
    );
  }
  const answered = scores.filter((s) => s !== undefined).length;
  return (
    <div role="progressbar" aria-label="Tiến độ bài luyện" aria-valuemin={0} aria-valuemax={scores.length} aria-valuenow={answered} className="mb-5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
      <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${(answered / scores.length) * 100}%` }} />
    </div>
  );
}

export function ResultView({
  result,
  typed,
  translation,
  onRetryTranslation,
}: {
  result: WordComparison;
  /** What the learner typed; empty when they asked for the answer. */
  typed: string;
  /** undefined while loading, null when it failed */
  translation: string | null | undefined;
  onRetryTranslation: () => void;
}) {
  const perfect = result.score === 100 && result.extra.length === 0;
  const revealed = !typed.trim();
  return (
    <div role="status" className="space-y-3 rounded-[20px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4 animate-fade-up">
      <p className={`flex items-center gap-2 text-sm font-bold ${perfect ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-primary)]'}`}>
        {perfect ? <Check className="h-4 w-4" /> : null}
        {perfect ? 'Chính xác hoàn toàn!' : revealed ? 'Đáp án' : `Bạn nghe đúng ${result.score}% số từ`}
      </p>

      <p className="flex flex-wrap gap-1.5 text-lg leading-relaxed">
        {result.words.map((word, i) => (
          <span
            key={i}
            className={`rounded-lg px-1.5 ${
              revealed
                ? 'text-[var(--text-primary)]'
                : word.status === 'wrong'
                  ? 'bg-rose-100 font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                  : word.status === 'correct'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-[var(--text-muted)]'
            }`}
          >
            {word.text}
            {!revealed && word.status === 'wrong' && <span className="sr-only"> (chưa đúng)</span>}
          </span>
        ))}
      </p>

      {result.extra.length > 0 && (
        <p className="text-sm text-[var(--text-secondary)]">
          Từ bạn gõ thừa hoặc sai:{' '}
          {result.extra.map((w, i) => (
            <span key={i} className="mr-1.5 inline-block rounded-md bg-amber-100 px-1.5 font-medium text-amber-800 line-through dark:bg-amber-500/15 dark:text-amber-300">
              {w}
            </span>
          ))}
        </p>
      )}

      <div className="space-y-1 border-t border-[var(--border)] pt-3">
        <p className="text-xs font-semibold text-[var(--text-muted)]">Nghĩa tiếng Việt</p>
        {translation === undefined ? (
          <p className="text-sm text-[var(--text-muted)]">Đang dịch...</p>
        ) : translation === null ? (
          <p className="text-sm text-[var(--text-secondary)]">
            Chưa dịch được.{' '}
            <button type="button" onClick={onRetryTranslation} className="font-semibold text-[var(--brand-text)] hover:underline">
              Thử lại
            </button>
          </p>
        ) : (
          <p className="text-base text-[var(--text-primary)]">{translation}</p>
        )}
      </div>
    </div>
  );
}
