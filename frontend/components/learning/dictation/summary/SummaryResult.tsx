"use client";

import { AlertCircle, ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import type { SummaryEvaluation } from '@/lib/mediaApi';
import { PASS_SCORE } from '@/lib/dictation/progress';
import { primaryButton, quietButton } from '../PracticeParts';

/** "W:", "M1:" at the start of a line of a TOEIC script. */
const SPEAKER = /^([WM])(\d?):\s*/;

function ScriptLine({ line }: { line: string }) {
  const who = SPEAKER.exec(line);
  if (!who) return <p>{line}</p>;
  return (
    <p>
      <strong className="font-extrabold text-[var(--brand-text)]">{who[1] === 'W' ? 'Nữ' : 'Nam'}{who[2] && ` ${who[2]}`}:</strong> {line.slice(who[0].length)}
    </p>
  );
}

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
  // below the pass mark the thing to do is try again; from it, move on
  const passed = result.score >= PASS_SCORE;
  const lists = [
    { title: 'Bạn đã nắm', points: result.coveredPoints, Icon: CheckCircle2, color: 'text-emerald-700 dark:text-emerald-300' },
    { title: 'Còn thiếu', points: result.missedPoints, Icon: AlertCircle, color: 'text-amber-700 dark:text-amber-300' },
  ].filter((list) => list.points.length > 0);

  return (
    <section
      aria-label="Kết quả"
      className={embedded ? 'space-y-4 animate-fade-up' : 'space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 animate-fade-up'}
    >
      {/* score, advice and what to do about it read as one thing */}
      <div className="flex items-start gap-4 rounded-2xl bg-[var(--bg-subtle)] p-4">
        <div role="img" aria-label={`Hiểu ${result.score}%`} className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(${tone} ${result.score}%, var(--border) 0)` }}>
          <div className="flex h-[66px] w-[66px] items-center justify-center rounded-full bg-[var(--bg-card)] text-xl font-black tabular-nums text-[var(--text-primary)]">{result.score}%</div>
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-sm font-medium leading-6 text-[var(--text-primary)]">{result.verdict}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onRetry} className={`${passed && onNext ? quietButton : primaryButton} !min-h-10`}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Làm lại
            </button>
            {onNext && (
              <button type="button" onClick={onNext} className={`${passed ? primaryButton : quietButton} !min-h-10`}>
                Đoạn tiếp theo <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className={`grid gap-3 ${lists.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {lists.map(({ title, points, Icon, color }) => (
          <div key={title} className="rounded-2xl bg-[var(--bg-subtle)] p-3">
            <h3 className={`flex items-center gap-1.5 text-sm font-extrabold ${color}`}>
              <Icon className="h-4 w-4" aria-hidden="true" /> {title}
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
              {points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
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
        <div className="mt-2 space-y-1 leading-6 text-[var(--text-primary)]">
          {original.split('\n').map((line, i) => (
            <ScriptLine key={i} line={line} />
          ))}
        </div>
      </details>
    </section>
  );
}
