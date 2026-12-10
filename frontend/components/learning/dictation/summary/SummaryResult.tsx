"use client";

import { AlertCircle, ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import type { SummaryEvaluation } from '@/lib/mediaApi';
import { primaryButton, quietButton } from '../PracticeParts';

export function SummaryResult({
  result,
  original,
  onRetry,
  onNext,
  embedded = false,
}: {
  result: SummaryEvaluation;
  original: string;
  onRetry: () => void;
  onNext?: () => void;
  embedded?: boolean;
}) {
  const tone = result.score >= 80 ? '#10b981' : result.score >= 50 ? '#f59e0b' : '#e11d48';
  const lists = [
    { title: 'Bạn đã nắm', points: result.coveredPoints, Icon: CheckCircle2, color: 'text-emerald-700 dark:text-emerald-300' },
    { title: 'Còn thiếu', points: result.missedPoints, Icon: AlertCircle, color: 'text-amber-700 dark:text-amber-300' },
  ];

  return (
    <section
      aria-label="Kết quả"
      className={embedded ? 'space-y-4 animate-fade-up' : 'space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 animate-fade-up'}
    >
      <div className="flex items-center gap-4">
        <div role="img" aria-label={`Hiểu ${result.score}%`} className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(${tone} ${result.score}%, var(--bg-muted) 0)` }}>
          <div className="flex h-[78px] w-[78px] items-center justify-center rounded-full bg-[var(--bg-card)] text-2xl font-black tabular-nums text-[var(--text-primary)]">{result.score}%</div>
        </div>
        <p className="text-base font-bold text-[var(--text-primary)]">{result.verdict}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {lists.map(({ title, points, Icon, color }) => (
          <div key={title} className="rounded-2xl bg-[var(--bg-subtle)] p-3">
            <h3 className={`flex items-center gap-1.5 text-sm font-extrabold ${color}`}>
              <Icon className="h-4 w-4" aria-hidden="true" /> {title}
            </h3>
            {points.length ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
                {points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-[var(--text-muted)]">Không có.</p>
            )}
          </div>
        ))}
      </div>

      {result.idealSummary && (
        <div className="rounded-2xl border border-[var(--border)] p-3">
          <h3 className="text-sm font-extrabold text-[var(--brand-text)]">Tóm tắt mẫu</h3>
          <p className="mt-1 text-sm leading-6 text-[var(--text-primary)]">{result.idealSummary}</p>
        </div>
      )}

      <details className="rounded-2xl border border-[var(--border)] p-3 text-sm">
        <summary className="cursor-pointer font-bold text-[var(--text-secondary)]">Xem bản gốc</summary>
        <p className="mt-2 max-h-52 overflow-y-auto whitespace-pre-line leading-6 text-[var(--text-secondary)]">{original}</p>
      </details>

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onRetry} className={quietButton}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Làm lại
        </button>
        {onNext && (
          <button type="button" onClick={onNext} className={primaryButton}>
            Đoạn tiếp theo <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
