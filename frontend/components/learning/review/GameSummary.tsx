"use client";

import { RotateCcw, Volume2 } from "lucide-react";
import { focusRing, primaryButton, quietButton } from "../dictation/PracticeParts";
import type { SpacedWordItem } from "@/lib/spacedRepetition";

/** The end of a round: how it went, which words to look at again, and what to do next. */
export function GameSummary({
  right,
  total,
  stats,
  weak,
  onSpeech,
  onReplay,
  onBack,
}: {
  /** Words got right without help. */
  right: number;
  total: number;
  stats: { name: string; value: string | number }[];
  weak: SpacedWordItem[];
  onSpeech: (word: string) => void;
  /** Called to play the weak words again, or the whole round when there are none. */
  onReplay: () => void;
  onBack?: () => void;
}) {
  const percent = total ? Math.round((right / total) * 100) : 0;
  const title = percent === 100 ? "Trọn vẹn!" : percent >= 70 ? "Làm tốt lắm!" : percent >= 40 ? "Đang tiến bộ!" : "Ôn thêm một lượt nhé!";

  return (
    <section aria-labelledby="round-done" className="mx-auto w-full max-w-2xl space-y-4 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 text-center shadow-sm animate-fade-up md:p-7">
      <div
        aria-hidden="true"
        className="mx-auto flex h-28 w-28 items-center justify-center rounded-full"
        style={{ background: `conic-gradient(#10b981 ${percent}%, var(--bg-muted) 0)` }}
      >
        <div className="flex h-[92px] w-[92px] flex-col items-center justify-center rounded-full bg-[var(--bg-card)]">
          <span className="text-2xl font-black tabular-nums text-[var(--text-primary)]">{right}/{total}</span>
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{percent}%</span>
        </div>
      </div>
      <div>
        <h2 id="round-done" className="text-xl font-extrabold text-[var(--text-primary)]">{title}</h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {weak.length ? `Còn ${weak.length} từ nên xem lại.` : "Bạn nhớ hết các từ trong lượt này."}
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-3 text-left">
        {stats.map((s) => (
          <div key={s.name} className="rounded-2xl bg-[var(--bg-subtle)] p-3">
            <dt className="text-xs font-semibold text-[var(--text-muted)]">{s.name}</dt>
            <dd className="mt-0.5 text-lg font-extrabold tabular-nums text-[var(--text-primary)]">{s.value}</dd>
          </div>
        ))}
      </dl>

      {weak.length > 0 && (
        <div className="text-left">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Từ cần xem lại ({weak.length})</h3>
          <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto">
            {weak.map((w, i) => (
              <li key={`${w.id}-${i}`} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] px-4 py-2">
                <span className="font-bold text-[var(--text-primary)]">{w.word}</span>
                <span className="min-w-0 flex-1 text-sm text-[var(--text-secondary)]">{w.meaning}</span>
                <button type="button" onClick={() => onSpeech(w.word)} aria-label={`Nghe phát âm ${w.word}`} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--brand-text)] cursor-pointer ${focusRing}`}>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-2 pt-1">
        {onBack && (
          <button type="button" onClick={onBack} className={quietButton}>Chọn trò khác</button>
        )}
        <button type="button" onClick={onReplay} className={primaryButton}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> {weak.length ? "Chơi lại từ cần xem" : "Chơi lại"}
        </button>
      </div>
    </section>
  );
}
