"use client";

import { useEffect, useState, useCallback, useRef } from "react";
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
  const currentWordStart = (round - 1) * pairsPerRound + 1;
  const currentWordEnd = Math.min(round * pairsPerRound, wordPool.length);

  return (
    <div className="w-full space-y-5 animate-fade-up">
      {/* Top Multi-round Navigation & Settings */}
      <div
        className="p-3.5 sm:p-4 rounded-2xl border shadow-xs flex flex-wrap items-center justify-between gap-3"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        {/* Round Pagination & Jump */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setRound((r) => Math.max(1, r - 1))}
            disabled={round <= 1}
            className="w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-bold hover:bg-[var(--bg-muted)] transition-all cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
            style={{ borderColor: "var(--border)" }}
            title="Hiệp trước"
          >
            ◀
          </button>

          <div className="flex items-center gap-1.5 text-xs font-bold">
            <span style={{ color: "var(--text-primary)" }}>Hiệp</span>
            <Select
              value={round}
              onChange={(val) => setRound(Number(val))}
              options={Array.from({ length: totalRounds }).map((_, i) => ({
                value: i + 1,
                label: `Hiệp ${i + 1} / ${totalRounds} (Từ ${i * pairsPerRound + 1} - ${Math.min((i + 1) * pairsPerRound, wordPool.length)})`
              }))}
              className="w-48 text-xs font-bold"
            />
          </div>

          <button
            type="button"
            onClick={() => setRound((r) => Math.min(totalRounds, r + 1))}
            disabled={round >= totalRounds}
            className="w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-bold hover:bg-[var(--bg-muted)] transition-all cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
            style={{ borderColor: "var(--border)" }}
            title="Hiệp tiếp theo"
          >
            ▶
          </button>

          <span className="text-[11px] font-semibold text-[var(--text-muted)] ml-1 hidden sm:inline">
            (Đang chơi từ {currentWordStart} - {currentWordEnd} trên tổng {wordPool.length} từ)
          </span>
        </div>

        {/* Pairs per round switcher & Shuffle */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)]">
            <span>Số cặp/hiệp:</span>
            {([4, 6, 8] as const).map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => {
                  setPairsPerRound(count);
                  setRound(1);
                }}
                className={`px-2 py-1 rounded-lg transition-all text-xs font-bold cursor-pointer ${
                  pairsPerRound === count
                    ? "bg-purple-600 text-white shadow-2xs"
                    : "border hover:bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                }`}
                style={{ borderColor: pairsPerRound === count ? "transparent" : "var(--border)" }}
              >
                {count}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => startNewRound(round, pairsPerRound)}
            className="px-2.5 py-1 rounded-xl border text-xs font-bold hover:bg-[var(--bg-muted)] transition-all flex items-center gap-1 cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
            title="Xáo lại hiệp này"
          >
            <span>🔄</span>
            <span>Xáo lại</span>
          </button>
        </div>
      </div>

      {/* Game Stats Bar */}
      <div
        className="p-4 sm:p-5 rounded-2xl border shadow-xs flex flex-wrap items-center justify-between gap-4"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xl">⏱️</span>
            <div>
              <div className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Thời gian</div>
              <div className="font-mono text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
                {formatTime(seconds)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xl">⭐</span>
            <div>
              <div className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Điểm số</div>
              <div className="font-mono text-base font-extrabold text-amber-500">{score}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xl">🔥</span>
            <div>
              <div className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Combo Streak</div>
              <div className="font-mono text-base font-extrabold text-rose-500">
                {streak > 1 ? `x${streak} Combo!` : `${streak}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xl">🎯</span>
            <div>
              <div className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Đã ghép</div>
              <div className="font-mono text-base font-extrabold text-emerald-500">
                {matchedCount} / {totalPairsInRound} cặp
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Progress bar of current round */}
          <div className="flex items-center gap-2">
            <div className="w-24 sm:w-32 h-2 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-800">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${(matchedCount / (totalPairsInRound || 1)) * 100}%` }}
              />
            </div>
            <span className="text-[11px] font-bold text-[var(--text-muted)]">
              {Math.round((matchedCount / (totalPairsInRound || 1)) * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4 select-none">
        {cards.map((card) => {
          const isSelected = selectedCards.some((c) => c.id === card.id);
          const isWrong = wrongCards.includes(card.id);

          return (
            <div
              key={card.id}
              onClick={() => handleCardClick(card)}
              className={`min-h-[105px] sm:min-h-[120px] p-3.5 sm:p-4 rounded-2xl border-2 flex flex-col items-center justify-center text-center transition-all cursor-pointer relative overflow-hidden group shadow-2xs ${
                card.isMatched
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 opacity-60 scale-95 pointer-events-none"
                  : isWrong
                  ? "bg-rose-500/20 border-rose-500 text-rose-600 animate-shake"
                  : isSelected
                  ? "bg-blue-500/15 border-blue-500 ring-4 ring-blue-400/25 scale-102 shadow-md"
                  : "hover:scale-102 hover:border-blue-500/40 active:scale-98"
              }`}
              style={{
                background: card.isMatched
                  ? undefined
                  : isSelected || isWrong
                  ? undefined
                  : "var(--bg-card)",
                borderColor: card.isMatched || isSelected || isWrong ? undefined : "var(--border)",
              }}
            >
              {/* Type badge */}
              <div className="absolute top-2 left-2.5 flex items-center gap-1">
                <span
                  className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md ${
                    card.type === "en"
                      ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                      : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {card.type === "en" ? "🇬🇧 EN" : "🇻🇳 VI"}
                </span>
              </div>

              {card.type === "en" && card.rawWord && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (card.rawWord) onSpeech(card.rawWord);
                  }}
                  className="absolute top-2 right-2 text-xs opacity-40 group-hover:opacity-100 hover:scale-110 transition-all"
                  title="Nghe phát âm"
                >
                  🔊
                </button>
              )}

              {/* Main text */}
              <p
                className={`text-sm sm:text-base font-extrabold mt-2 leading-snug line-clamp-2 ${
                  card.type === "en" ? "text-blue-600 dark:text-blue-400" : ""
                }`}
                style={{ color: card.type === "en" ? undefined : "var(--text-primary)" }}
              >
                {card.text}
              </p>

              {/* Subtext (pos or synonym) */}
              {card.subText && (
                <span className="text-[11px] font-medium opacity-65 mt-1 block line-clamp-1">
                  {card.subText}
                </span>
              )}

              {card.isMatched && (
                <span className="absolute bottom-1 right-2 text-xs text-emerald-500 font-bold">
                  ✓
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Victory Modal */}
      {isRoundWon && (
        <div className="p-6 sm:p-8 rounded-3xl border text-center space-y-5 animate-fade-up shadow-xl" style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}>
          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center text-3xl mx-auto animate-bounce">
            🎉
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-black" style={{ color: "var(--text-primary)" }}>
              Hoàn thành hiệp {round}!
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
              Thời gian: <strong>{formatTime(seconds)}</strong> • Số lần lật thẻ: <strong>{moves}</strong> • Điểm đạt được: <strong className="text-amber-500">+{score} pts</strong>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => startNewRound(round)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold hover:bg-[var(--bg-muted)] transition-all cursor-pointer"
              style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
            >
              🔄 Chơi lại hiệp này
            </button>
            <button
              type="button"
              onClick={() => {
                const next = round < totalRounds ? round + 1 : 1;
                setRound(next);
                startNewRound(next);
              }}
              className="w-full sm:w-auto btn-primary px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-md hover:scale-102 active:scale-98 transition-transform cursor-pointer"
            >
              {round < totalRounds ? `Hiệp tiếp theo (${round + 1}/${totalRounds}) ➔` : "Chơi lại từ đầu ➔"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
