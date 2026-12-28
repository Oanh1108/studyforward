"use client";

import { ArrowLeft, CheckCircle2, RotateCcw, Sparkles, Trophy, Volume2 } from "lucide-react";
import { focusRing } from "../dictation/PracticeParts";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { useT } from "@/lib/i18n/useT";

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
  const t = useT();
  const percent = total ? Math.round((right / total) * 100) : 0;
  const title =
    percent === 100
      ? t("Trọn vẹn!")
      : percent >= 70
        ? t("Làm tốt lắm!")
        : percent >= 40
          ? t("Đang tiến bộ!")
          : t("Ôn thêm một lượt nhé!");

  const ringColor =
    percent >= 70 ? "#10b981" : percent >= 40 ? "#f59e0b" : "#e11d48";
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  return (
    <section
      aria-labelledby="round-done"
      className="mx-auto w-full max-w-2xl overflow-hidden rounded-[28px] border border-rose-100/90 bg-[var(--bg-card)] shadow-[0_20px_50px_-24px_rgba(140,35,50,0.18)] animate-fade-up dark:border-[var(--border)]"
    >
      {/* Top celebratory banner */}
      <div className="border-b border-rose-100/80 bg-gradient-to-br from-rose-50/85 via-white to-amber-50/45 px-6 py-7 text-center dark:border-[var(--border)] dark:from-rose-950/25 dark:via-[var(--bg-card)] dark:to-amber-950/15 sm:px-8">
        <div className="relative mx-auto flex h-28 w-28 items-center justify-center">
          <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              className="text-rose-100 dark:text-[var(--bg-muted)]"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-black tracking-tight tabular-nums text-[var(--text-primary)]">
              {right}/{total}
            </span>
            <span className="text-xs font-extrabold tabular-nums" style={{ color: ringColor }}>
              {percent}%
            </span>
          </div>
          {percent === 100 && (
            <span className="absolute -right-1 -top-1 flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-sm ring-2 ring-white dark:ring-[var(--bg-card)]">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
        </div>

        <div className="mt-4">
          {percent === 100 && (
            <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-800/60">
              <Sparkles className="h-3 w-3" aria-hidden="true" /> {t("Hoàn hảo")}
            </span>
          )}
          <h2 id="round-done" className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            {title}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {weak.length
              ? t("Còn {n} từ nên xem lại.", { n: weak.length })
              : t("Bạn nhớ hết các từ trong lượt này.")}
          </p>
        </div>
      </div>

      {/* Body: stats + weak words + actions */}
      <div className="space-y-5 p-6 sm:px-8 sm:py-6">
        <dl className="grid grid-cols-3 gap-3 text-left">
          {stats.map((s) => (
            <div
              key={s.name}
              className="rounded-2xl border border-rose-100/70 bg-[#FAF6F5] px-4 py-3 dark:border-[var(--border)] dark:bg-[var(--bg-subtle)]"
            >
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {s.name}
              </dt>
              <dd className="mt-1 text-xl font-black tabular-nums text-[var(--text-primary)] sm:text-2xl">
                {s.value}
              </dd>
            </div>
          ))}
        </dl>

        {weak.length > 0 ? (
          <div className="text-left">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t("Từ cần xem lại ({n})", { n: weak.length })}
            </h3>
            <ul className="mt-2.5 max-h-44 space-y-2 overflow-y-auto pr-1">
              {weak.map((w, i) => (
                <li
                  key={`${w.id}-${i}`}
                  className="flex items-center gap-3 rounded-2xl border border-rose-100/80 bg-[var(--bg-subtle)]/60 px-4 py-2.5 dark:border-[var(--border)]"
                >
                  <span className="font-bold text-[var(--text-primary)]">{w.word}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-[var(--text-secondary)]">
                    {w.meaning}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSpeech(w.word)}
                    aria-label={t("Nghe phát âm {word}", { word: w.word })}
                    className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-[#8C2332] shadow-xs ring-1 ring-rose-100 transition-colors hover:bg-rose-50 dark:bg-[var(--bg-card)] dark:text-[var(--brand-text)] dark:ring-[var(--border)] ${focusRing}`}
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-200/70 bg-emerald-50/60 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t("Tuyệt vời — không có từ nào bị bỏ sót!")}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 text-sm font-bold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-[var(--border)] dark:bg-[var(--bg-subtle)] dark:text-[var(--text-primary)] ${focusRing}`}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {t("Chọn trò khác")}
            </button>
          )}
          <button
            type="button"
            onClick={onReplay}
            className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#8C2332] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#761C29] ${focusRing}`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {weak.length ? t("Chơi lại từ cần xem") : t("Chơi lại")}
          </button>
        </div>
      </div>
    </section>
  );
}
