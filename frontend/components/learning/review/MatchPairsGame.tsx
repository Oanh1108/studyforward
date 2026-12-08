"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Shuffle,
  Star,
  Target,
  Volume2,
} from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { Select } from "@/components/ui/Select";
import { SpacedWordItem, analyzeWordStructure } from "@/lib/spacedRepetition";
import { playEffectSound } from "./shared";

// ==========================================
// GAME 1: MATCH PAIRS (GHÉP CẶP THẺ)
// ==========================================
export interface MatchCard {
  id: string;
  wordId: string;
  type: "en" | "vi";
  text: string;
  subText?: string;
  rawWord?: string;
  isMatched: boolean;
}

export function MatchPairsGame({
  wordPool,
  soundEnabled,
  onSpeech,
  onWordAnswered,
  onGameComplete,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onSpeech: (word: string) => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onGameComplete?: () => void;
}) {
  const [round, setRound] = useState(1);
  /** Words mismatched in this round: finding them later does not count as remembering them. */
  const missed = useRef(new Set<string>());
  const [cards, setCards] = useState<MatchCard[]>([]);
  const [selectedCards, setSelectedCards] = useState<MatchCard[]>([]);
  const [wrongCards, setWrongCards] = useState<string[]>([]);
  const [matchedCount, setMatchedCount] = useState(0);
  const [moves, setMoves] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [isRoundWon, setIsRoundWon] = useState(false);

  const [pairsPerRound, setPairsPerRound] = useState<4 | 6 | 8>(6);
  const totalRounds = Math.max(1, Math.ceil(wordPool.length / pairsPerRound));

  const startNewRound = useCallback(
    (roundNum: number, currentPairsCount: number = pairsPerRound) => {
      if (wordPool.length === 0) return;
      const startIndex = ((roundNum - 1) * currentPairsCount) % wordPool.length;
      let roundWords = wordPool.slice(startIndex, startIndex + currentPairsCount);
      if (roundWords.length < currentPairsCount && wordPool.length >= currentPairsCount) {
        roundWords = [...roundWords, ...wordPool.slice(0, currentPairsCount - roundWords.length)];
      }

      const generated: MatchCard[] = [];
      roundWords.forEach((item, idx) => {
        const itemAnalysis = analyzeWordStructure(item.word);
        generated.push({
          id: `en-${item.id}-${idx}`,
          wordId: item.id,
          type: "en",
          text: itemAnalysis.headword,
          subText: itemAnalysis.posTags.join(" "),
          rawWord: item.word,
          isMatched: false,
        });
        generated.push({
          id: `vi-${item.id}-${idx}`,
          wordId: item.id,
          type: "vi",
          text: item.meaning || "Không có nghĩa",
          subText: itemAnalysis.synonym ? `= ${itemAnalysis.synonym}` : undefined,
          rawWord: item.word,
          isMatched: false,
        });
      });

      // Fisher-Yates shuffle
      for (let i = generated.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [generated[i], generated[j]] = [generated[j], generated[i]];
      }

      missed.current = new Set();
      setCards(generated);
      setSelectedCards([]);
      setWrongCards([]);
      setMatchedCount(0);
      setMoves(0);
      setIsRoundWon(false);
      setSeconds(0);
    },
    [wordPool, pairsPerRound]
  );

  useEffect(() => {
    startNewRound(round, pairsPerRound);
  }, [round, pairsPerRound, startNewRound]);

  // Timer
  useEffect(() => {
    if (isRoundWon || cards.length === 0) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isRoundWon, cards]);

  const handleCardClick = (card: MatchCard) => {
    if (card.isMatched || selectedCards.some((c) => c.id === card.id) || selectedCards.length >= 2) {
      return;
    }

    playEffectSound("click", soundEnabled);
    if (card.rawWord) {
      onSpeech(card.rawWord);
    }

    const nextSelected = [...selectedCards, card];
    setSelectedCards(nextSelected);

    if (nextSelected.length === 2) {
      setMoves((m) => m + 1);
      const [first, second] = nextSelected;

      // Check if one is 'en' and the other is 'vi' and both belong to the same wordId
      // Two words can share a meaning, so any card with the right text is a match.
      const english = first.type === "en" ? first : second;
      const vietnamese = first.type === "en" ? second : first;
      const meaningOf = wordPool.find((w) => w.id === english.wordId)?.meaning;
      if (first.type !== second.type && (first.wordId === second.wordId || vietnamese.text === meaningOf)) {
        // MATCH!
        playEffectSound("correct", soundEnabled);
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        const addedScore = 100 * nextStreak + Math.max(10, 50 - seconds);
        setScore((s) => s + addedScore);

        setCards((prev) =>
          prev.map((c) => (c.id === first.id || c.id === second.id ? { ...c, isMatched: true } : c))
        );
        setSelectedCards([]);

        // Record successful pair match into DB & advance Leitner stage
        const matchedItem = wordPool.find((w) => w.id === english.wordId);
        if (matchedItem) {
          onWordAnswered?.(matchedItem, !missed.current.has(matchedItem.id));
        }

        const newMatched = matchedCount + 1;
        setMatchedCount(newMatched);

        const totalPairsInRound = Math.floor(cards.length / 2);
        if (newMatched >= totalPairsInRound) {
          setIsRoundWon(true);
          playEffectSound("victory", soundEnabled);
          onGameComplete?.();
        }
      } else {
        // MISMATCH!
        if (first.type !== second.type) missed.current.add(english.wordId);
        playEffectSound("wrong", soundEnabled);
        setStreak(0);
        setWrongCards([first.id, second.id]);
        setTimeout(() => {
          setSelectedCards([]);
          setWrongCards([]);
        }, 700);
      }
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const totalPairsInRound = Math.floor(cards.length / 2);
  const progressPct = Math.round((matchedCount / (totalPairsInRound || 1)) * 100);

  return (
    <div className="w-full space-y-5 animate-fade-up">
      {/* Unified Tactile Game HUD */}
      <div
        className="rounded-3xl border shadow-xs overflow-hidden"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        {/* Top Row: Live Stats + Round Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--bg-subtle)] px-3 py-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Thời gian</div>
                <div className="font-mono text-sm font-extrabold tabular-nums text-[var(--text-primary)]">
                  {formatTime(seconds)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--bg-subtle)] px-3 py-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/12 text-amber-500">
                <Star className="h-4 w-4 fill-current" aria-hidden="true" />
              </span>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Điểm số</div>
                <div className="font-mono text-sm font-extrabold tabular-nums text-amber-600 dark:text-amber-400">{score}</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--bg-subtle)] px-3 py-2">
              <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${streak > 1 ? "bg-rose-500/15 text-rose-500 animate-pulse" : "bg-rose-500/10 text-rose-500"}`}>
                <Flame className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Combo</div>
                <div className="font-mono text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
                  {streak > 1 ? `x${streak} 🔥` : streak}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--bg-subtle)] px-3 py-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <Target className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Đã ghép</div>
                <div className="font-mono text-sm font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {matchedCount} / {totalPairsInRound} cặp
                </div>
              </div>
            </div>
          </div>

          {/* Right: Round & Pairs controls */}
          <div className="flex flex-wrap items-center gap-2">
            {totalRounds > 1 && (
              <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => setRound((r) => Math.max(1, r - 1))}
                  disabled={round <= 1}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-card)] disabled:opacity-30"
                  title="Hiệp trước"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <Select
                  value={round}
                  onChange={(val) => setRound(Number(val))}
                  options={Array.from({ length: totalRounds }).map((_, i) => ({
                    value: i + 1,
                    label: `Hiệp ${i + 1}/${totalRounds}`,
                  }))}
                  className="w-28 text-xs font-bold"
                />
                <button
                  type="button"
                  onClick={() => setRound((r) => Math.min(totalRounds, r + 1))}
                  disabled={round >= totalRounds}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-card)] disabled:opacity-30"
                  title="Hiệp tiếp theo"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1 text-xs font-bold">
              <span className="px-2 text-[11px] text-[var(--text-muted)]">Số cặp:</span>
              {([4, 6, 8] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => {
                    setPairsPerRound(count);
                    setRound(1);
                  }}
                  className={`h-7 min-w-7 rounded-lg px-2 transition-all cursor-pointer ${
                    pairsPerRound === count
                      ? "bg-[var(--brand)] text-[var(--text-inverse)] shadow-2xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => startNewRound(round, pairsPerRound)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-bold text-[var(--text-secondary)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-text)] cursor-pointer"
              title="Xáo lại hiệp này"
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xáo lại</span>
            </button>
          </div>
        </div>

        {/* Full-bleed Progress Strip */}
        <div className="h-1.5 w-full bg-[var(--bg-muted)]">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Tactile 3D Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-4 select-none">
        {cards.map((card) => {
          const isSelected = selectedCards.some((c) => c.id === card.id);
          const isWrong = wrongCards.includes(card.id);
          const isEn = card.type === "en";

          return (
            <div
              key={card.id}
              role="button"
              tabIndex={card.isMatched ? -1 : 0}
              onClick={() => handleCardClick(card)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && !card.isMatched) {
                  e.preventDefault();
                  handleCardClick(card);
                }
              }}
              className={`group relative flex min-h-[126px] sm:min-h-[140px] flex-col items-center justify-center rounded-2xl border-2 p-4 text-center transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] ${
                card.isMatched
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 opacity-65 scale-[0.97] pointer-events-none"
                  : isWrong
                    ? "border-rose-500 bg-rose-500/15 text-rose-600 shadow-[0_4px_0_0_rgba(244,63,94,0.35)] animate-shake"
                    : isSelected
                      ? "border-[var(--brand)] bg-[var(--brand-light)]/70 shadow-[0_4px_0_0_var(--brand)] -translate-y-0.5 ring-4 ring-[var(--brand)]/15"
                      : isEn
                        ? "border-[var(--border)] bg-[var(--bg-card)] shadow-[0_4px_0_0_var(--border)] hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-[0_5px_0_0_rgba(99,102,241,0.35)] active:translate-y-[2px] active:shadow-none"
                        : "border-[var(--border)] bg-[var(--bg-card)] shadow-[0_4px_0_0_var(--border)] hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-[0_5px_0_0_rgba(16,185,129,0.35)] active:translate-y-[2px] active:shadow-none"
              }`}
            >
              {/* Top Bar: Language Pill + Speaker */}
              <div className="absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                    isEn
                      ? "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400"
                      : "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${isEn ? "bg-indigo-500" : "bg-emerald-500"}`} />
                  {isEn ? "English" : "Nghĩa Việt"}
                </span>

                {isEn && card.rawWord && !card.isMatched && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (card.rawWord) onSpeech(card.rawWord);
                    }}
                    aria-label={`Nghe phát âm ${card.text}`}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--brand-light)] hover:text-[var(--brand-text)]"
                    title="Nghe phát âm"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}

                {card.isMatched && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                )}
              </div>

              {/* Main text */}
              <p
                className={`mt-4 leading-snug line-clamp-3 ${
                  isEn
                    ? "text-lg sm:text-xl font-black tracking-tight text-indigo-600 dark:text-indigo-400"
                    : "text-sm sm:text-base font-bold text-[var(--text-primary)]"
                }`}
              >
                {card.text}
              </p>

              {/* Subtext (pos or synonym) */}
              {card.subText && (
                <span className="mt-1.5 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] line-clamp-1">
                  {card.subText}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Victory Modal */}
      <ModalDialog isOpen={isRoundWon} onClose={() => setIsRoundWon(false)} maxWidth="max-w-md">
        <div className="space-y-5 p-6 text-center sm:p-7">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
            <Star className="h-8 w-8 fill-current" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Xuất sắc
            </p>
            <h3 className="mt-1 text-2xl font-black text-[var(--text-primary)]">
              Hoàn thành hiệp {round}!
            </h3>
          </div>

          <dl className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
              <dt className="text-[11px] font-bold text-[var(--text-muted)]">Thời gian</dt>
              <dd className="mt-1 font-mono text-base font-extrabold text-[var(--text-primary)]">{formatTime(seconds)}</dd>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
              <dt className="text-[11px] font-bold text-[var(--text-muted)]">Số lần ghép</dt>
              <dd className="mt-1 font-mono text-base font-extrabold text-[var(--text-primary)]">{moves}</dd>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
              <dt className="text-[11px] font-bold text-[var(--text-muted)]">Điểm số</dt>
              <dd className="mt-1 font-mono text-base font-extrabold text-amber-500">+{score}</dd>
            </div>
          </dl>

          <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => startNewRound(round)}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-5 text-sm font-bold text-[var(--text-secondary)] transition-colors hover:border-[var(--brand)] hover:text-[var(--text-primary)] sm:w-auto cursor-pointer"
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" /> Chơi lại hiệp này
            </button>
            <button
              type="button"
              onClick={() => {
                const next = round < totalRounds ? round + 1 : 1;
                setRound(next);
                startNewRound(next);
              }}
              className="btn-primary inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold shadow-md transition-transform hover:scale-[1.02] active:scale-[0.98] sm:w-auto cursor-pointer"
            >
              {round < totalRounds ? `Hiệp tiếp theo (${round + 1}/${totalRounds})` : "Chơi lại từ đầu"}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
