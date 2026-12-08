"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { shuffle } from "@/lib/shuffle";
import { addFarmStars } from "@/lib/farmSystem";
import { Bomb, Lightbulb, Shuffle, Star, Zap } from "lucide-react";
import { SpacedWordItem, analyzeWordStructure } from "@/lib/spacedRepetition";
import { SHOW_FARM, playEffectSound } from "./shared";
import { ownId, synonymPairs, type SynonymPair } from "@/lib/vocabulary/games";

// ==========================================
// GAME: SYNONYM BLOCK BLAST (NỔ KHỐI ĐỒNG NGHĨA)
// ==========================================

// Built-in English & TOEIC Synonym Dictionary for guaranteed high-quality gameplay
export const TOEIC_SYNONYM_PAIRS: { w1: string; w2: string; meaning: string }[] = [
  { w1: "opening", w2: "vacancy", meaning: "vị trí trống, việc làm cần tuyển" },
  { w1: "requirement", w2: "prerequisite", meaning: "điều kiện tiên quyết, yêu cầu" },
  { w1: "meet", w2: "satisfy", meaning: "thỏa mãn, đáp ứng yêu cầu" },
  { w1: "qualified", w2: "certified", meaning: "đủ trình độ, có chứng nhận" },
  { w1: "candidate", w2: "applicant", meaning: "ứng viên xin việc" },
  { w1: "purchase", w2: "buy", meaning: "mua sắm, mua hàng" },
  { w1: "commence", w2: "start", meaning: "bắt đầu, khởi đầu" },
  { w1: "terminate", w2: "end", meaning: "chấm dứt, kết thúc" },
  { w1: "annual", w2: "yearly", meaning: "hàng năm, thường niên" },
  { w1: "obtain", w2: "acquire", meaning: "đạt được, thu được" },
  { w1: "notify", w2: "inform", meaning: "thông báo cho ai đó" },
  { w1: "permit", w2: "allow", meaning: "cho phép làm gì" },
  { w1: "finish", w2: "complete", meaning: "hoàn thành, xong" },
  { w1: "expand", w2: "enlarge", meaning: "mở rộng quy mô" },
  { w1: "provide", w2: "supply", meaning: "cung cấp, tiếp tế" },
  { w1: "assist", w2: "help", meaning: "trợ giúp, hỗ trợ" },
  { w1: "modify", w2: "change", meaning: "thay đổi, chỉnh sửa" },
  { w1: "revenue", w2: "income", meaning: "doanh thu, thu nhập" },
  { w1: "client", w2: "customer", meaning: "khách hàng" },
  { w1: "objective", w2: "goal", meaning: "mục tiêu phấn đấu" },
  { w1: "evaluate", w2: "assess", meaning: "đánh giá, thẩm định" },
  { w1: "propose", w2: "suggest", meaning: "đề xuất, gợi ý" },
  { w1: "reduce", w2: "decrease", meaning: "giảm thiểu, hạ bớt" },
  { w1: "contract", w2: "agreement", meaning: "hợp đồng, thỏa thuận" },
  { w1: "policy", w2: "regulation", meaning: "chính sách, quy định" },
  { w1: "deadline", w2: "due date", meaning: "hạn chót hoàn thành" },
  { w1: "colleague", w2: "coworker", meaning: "đồng nghiệp công ty" },
  { w1: "guideline", w2: "instruction", meaning: "hướng dẫn, chỉ dẫn" },
  { w1: "confirm", w2: "verify", meaning: "xác nhận, kiểm chứng" },
  { w1: "cancel", w2: "call off", meaning: "hủy bỏ lịch trình" },
  { w1: "renovate", w2: "repair", meaning: "sửa chữa, tân trang" },
  { w1: "reimburse", w2: "refund", meaning: "hoàn tiền, bồi hoàn" },
  { w1: "mandatory", w2: "compulsory", meaning: "bắt buộc, cưỡng chế" },
  { w1: "exhibit", w2: "display", meaning: "trưng bày, triển lãm" },
  { w1: "oversee", w2: "supervise", meaning: "giám sát, quản lý" },
  { w1: "emphasize", w2: "highlight", meaning: "nhấn mạnh, làm nổi bật" },
  { w1: "achieve", w2: "accomplish", meaning: "đạt được thành tựu" },
  { w1: "rapid", w2: "fast", meaning: "nhanh chóng, tốc độ" },
  { w1: "sufficient", w2: "enough", meaning: "đầy đủ, thỏa đáng" },
  { w1: "opportunity", w2: "chance", meaning: "cơ hội, thời cơ" },
];

export interface BlockTile {
  id: string;
  word: string;
  meaning: string;
  groupId: string;
  /** The learner's word behind this tile, if any. */
  itemId?: string;
  colorIndex: number;
  state: "normal" | "selected" | "blasting" | "hinted";
}

export const BLOCK_COLORS = [
  {
    bg: "from-purple-500 to-indigo-600 border-indigo-700 shadow-purple-500/25",
    glow: "ring-purple-400 text-white",
  },
  {
    bg: "from-emerald-400 to-teal-600 border-teal-700 shadow-emerald-500/25",
    glow: "ring-emerald-400 text-white",
  },
  {
    bg: "from-amber-400 to-orange-500 border-orange-700 shadow-amber-500/25",
    glow: "ring-amber-400 text-white",
  },
  {
    bg: "from-blue-500 to-cyan-600 border-blue-700 shadow-blue-500/25",
    glow: "ring-blue-400 text-white",
  },
  {
    bg: "from-rose-500 to-pink-600 border-pink-700 shadow-rose-500/25",
    glow: "ring-rose-400 text-white",
  },
];

export function SynonymBlockBlastGame({
  wordPool,
  soundEnabled,
  onSpeech,
  onBackToSetup,
  onWordAnswered,
  onGameComplete,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onSpeech: (word: string) => void;
  gameInfo?: { gameName: string; folderName: string; totalWords: number };
  onBackToSetup?: () => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onGameComplete?: () => void;
}) {
  const [blocks, setBlocks] = useState<BlockTile[]>([]);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [blastedPairsCount, setBlastedPairsCount] = useState(0);
  const [starsEarned, setStarsEarned] = useState(0);
  const [comboBanner, setComboBanner] = useState<string | null>(null);
  const [activeTooltip, setActiveTooltip] = useState<{ word: string; meaning: string } | null>(null);
  const [isGameOver, setIsGameOver] = useState(false);
  const [hintsRemaining, setHintsRemaining] = useState(3);
  const [bombsRemaining, setBombsRemaining] = useState(2);

  // 1. The learner's own synonyms; built-in pairs only when playing with the practice words.
  const availableSynonymPairs = useMemo(() => {
    const pairs = synonymPairs(wordPool);
    if (wordPool.every((w) => ownId(w.id) === null)) {
      const used = new Set(pairs.flatMap((p) => [p.w1, p.w2]));
      for (const p of shuffle(TOEIC_SYNONYM_PAIRS)) {
        if (used.has(p.w1) || used.has(p.w2)) continue;
        used.add(p.w1).add(p.w2);
        pairs.push(p);
      }
    }
    return shuffle(pairs).slice(0, 24);
  }, [wordPool]);

  const TARGET_PAIRS = Math.min(12, availableSynonymPairs.length); // Complete stage after this many blasts

  // Queue of remaining synonym pairs to drop into the board
  const pairQueueRef = useRef<SynonymPair[]>([]);
  const blastedRef = useRef(0);
  const missed = useRef(new Set<string>());

  // 2. Initialize Game Board (16 blocks: 8 pairs)
  const initBoard = useCallback(() => {
    const pairs = shuffle(availableSynonymPairs);
    const initialPairs = pairs.slice(0, 8);
    pairQueueRef.current = pairs.slice(8);
    blastedRef.current = 0;
    missed.current = new Set();

    const newTiles: BlockTile[] = [];
    initialPairs.forEach((pair, idx) => {
      const groupId = `grp-${Date.now()}-${idx}-${Math.random()}`;

      newTiles.push({
        id: `tile-${groupId}-1`,
        word: pair.w1,
        meaning: pair.meaning,
        groupId,
        itemId: pair.itemId,
        colorIndex: Math.floor(Math.random() * BLOCK_COLORS.length),
        state: "normal",
      });
      newTiles.push({
        id: `tile-${groupId}-2`,
        word: pair.w2,
        meaning: pair.meaning,
        groupId,
        itemId: pair.itemId,
        colorIndex: Math.floor(Math.random() * BLOCK_COLORS.length),
        state: "normal",
      });
    });

    // Shuffle the 16 blocks on the board
    setBlocks([...newTiles].sort(() => Math.random() - 0.5));
    setSelectedBlockId(null);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setBlastedPairsCount(0);
    setStarsEarned(0);
    setComboBanner(null);
    setActiveTooltip(null);
    setIsGameOver(false);
    setHintsRemaining(3);
    setBombsRemaining(2);
  }, [availableSynonymPairs]);

  useEffect(() => {
    initBoard();
  }, [initBoard]);

  // 3. Handle Tile Click / Selection
  const handleBlockClick = (clickedBlock: BlockTile, chosenId: string | null = selectedBlockId, byBomb = false) => {
    if (clickedBlock.state === "blasting" || isGameOver) return;

    playEffectSound("click", soundEnabled);
    onSpeech(clickedBlock.word);
    setActiveTooltip({ word: clickedBlock.word, meaning: clickedBlock.meaning });

    // If no block currently selected, select this one
    if (!chosenId) {
      setSelectedBlockId(clickedBlock.id);
      setBlocks((prev) =>
        prev.map((b) => (b.id === clickedBlock.id ? { ...b, state: "selected" } : b))
      );
      return;
    }

    // If clicking same block, deselect
    if (chosenId === clickedBlock.id) {
      setSelectedBlockId(null);
      setBlocks((prev) =>
        prev.map((b) => (b.id === clickedBlock.id ? { ...b, state: "normal" } : b))
      );
      return;
    }

    // Two blocks chosen! Check if they are synonyms (same groupId)
    const firstBlock = blocks.find((b) => b.id === chosenId);
    if (!firstBlock) return;

    if (firstBlock.groupId === clickedBlock.groupId) {
      // 💥 MATCH! BLOCK BLAST!
      playEffectSound("correct", soundEnabled);

      const newCombo = combo + 1;
      setCombo(newCombo);
      if (newCombo > maxCombo) setMaxCombo(newCombo);

      const comboMultiplier = Math.min(newCombo, 5);
      const points = 100 * comboMultiplier;
      setScore((s) => s + points);
      setBlastedPairsCount((c) => c + 1);

      const stars = 20 * comboMultiplier;
      setStarsEarned((st) => st + stars);
      addFarmStars(stars);

      const matchedItem = wordPool.find((w) => w.id === firstBlock.itemId);
      if (matchedItem && !byBomb) onWordAnswered?.(matchedItem, !missed.current.has(matchedItem.id));

      // Announce Combo
      if (newCombo >= 4) {
        setComboBanner(`💎 MEGA BLAST x${newCombo}! +${points} pts`);
      } else if (newCombo >= 2) {
        setComboBanner(`🔥 COMBO BLAST x${newCombo}! +${points} pts`);
      } else {
        setComboBanner(`💥 BLAST! +${points} pts`);
      }
      setTimeout(() => setComboBanner(null), 1400);

      // Play blasting animation
      setBlocks((prev) =>
        prev.map((b) =>
          b.id === firstBlock.id || b.id === clickedBlock.id
            ? { ...b, state: "blasting" }
            : b
        )
      );
      setSelectedBlockId(null);

      // Pronounce synonym word
      setTimeout(() => {
        onSpeech(clickedBlock.word);
      }, 350);

      // Replenish new pair after blast animation
      setTimeout(() => {
        blastedRef.current += 1;
        if (blastedRef.current >= TARGET_PAIRS) {
          setIsGameOver(true);
          playEffectSound("victory", soundEnabled);
          onGameComplete?.();
          return;
        }

        // Every pair is shown once: when none are left the board just empties.
        const nextPair = pairQueueRef.current.shift();
        if (!nextPair) {
          setBlocks((prev) => prev.filter((b) => b.id !== firstBlock.id && b.id !== clickedBlock.id));
          return;
        }

        const newGroupId = `grp-rep-${Date.now()}-${Math.random()}`;

        const newTileA: BlockTile = {
          id: `tile-${newGroupId}-A`,
          word: nextPair.w1,
          meaning: nextPair.meaning,
          groupId: newGroupId,
          itemId: nextPair.itemId,
          colorIndex: Math.floor(Math.random() * BLOCK_COLORS.length),
          state: "normal",
        };
        const newTileB: BlockTile = {
          id: `tile-${newGroupId}-B`,
          word: nextPair.w2,
          meaning: nextPair.meaning,
          itemId: nextPair.itemId,
          groupId: newGroupId,
          colorIndex: Math.floor(Math.random() * BLOCK_COLORS.length),
          state: "normal",
        };

        setBlocks((prev) => {
          const filtered = prev.filter(
            (b) => b.id !== firstBlock.id && b.id !== clickedBlock.id
          );
          // Drop into board at random positions
          const updated = [...filtered];
          const insertIdx1 = Math.floor(Math.random() * (updated.length + 1));
          updated.splice(insertIdx1, 0, newTileA);
          const insertIdx2 = Math.floor(Math.random() * (updated.length + 1));
          updated.splice(insertIdx2, 0, newTileB);
          return updated;
        });
      }, 400);
    } else {
      // ❌ WRONG! Not a synonym pair
      for (const id of [firstBlock.itemId, clickedBlock.itemId]) if (id) missed.current.add(id);
      playEffectSound("wrong", soundEnabled);
      setCombo(0);

      // Shake animation
      setBlocks((prev) =>
        prev.map((b) =>
          b.id === firstBlock.id || b.id === clickedBlock.id
            ? { ...b, state: "normal" }
            : b
        )
      );
      setSelectedBlockId(null);
    }
  };

  // Booster: 💡 Gợi ý 1 cặp từ
  const handleUseHint = () => {
    if (hintsRemaining <= 0 || isGameOver) return;
    playEffectSound("click", soundEnabled);
    setHintsRemaining((h) => h - 1);

    // Find any existing group with 2 blocks on the board
    const groupMap = new Map<string, BlockTile[]>();
    blocks.forEach((b) => {
      const arr = groupMap.get(b.groupId) || [];
      arr.push(b);
      groupMap.set(b.groupId, arr);
    });

    const matchingGroup = Array.from(groupMap.values()).find((arr) => arr.length >= 2);
    if (matchingGroup) {
      const [b1, b2] = matchingGroup;
      if (b1.itemId) missed.current.add(b1.itemId);
      setBlocks((prev) =>
        prev.map((b) =>
          b.id === b1.id || b.id === b2.id ? { ...b, state: "hinted" } : b
        )
      );
      setActiveTooltip({
        word: `${b1.word} = ${b2.word}`,
        meaning: `Cặp từ đồng nghĩa: ${b1.meaning}`,
      });
      setTimeout(() => {
        setBlocks((prev) =>
          prev.map((b) => (b.state === "hinted" ? { ...b, state: "normal" } : b))
        );
      }, 2500);
    }
  };

  // Booster: 💣 Bom nổ ngẫu nhiên 1 cặp
  const handleUseBomb = () => {
    if (bombsRemaining <= 0 || isGameOver) return;
    playEffectSound("click", soundEnabled);
    setBombsRemaining((b) => b - 1);

    const groupMap = new Map<string, BlockTile[]>();
    blocks.forEach((b) => {
      const arr = groupMap.get(b.groupId) || [];
      arr.push(b);
      groupMap.set(b.groupId, arr);
    });

    const matchingGroup = Array.from(groupMap.values()).find((arr) => arr.length >= 2);
    if (matchingGroup) {
      const [b1, b2] = matchingGroup;
      handleBlockClick(b2, b1.id, true);
    }
  };

  // Booster: 🔄 Đảo khối trên bảng
  const handleShuffleBoard = () => {
    playEffectSound("click", soundEnabled);
    setSelectedBlockId(null);
    setBlocks((prev) => [...prev].sort(() => Math.random() - 0.5));
  };

  // Victory Game Over Screen
  if (isGameOver) {
    return (
      <div
        className="w-full max-w-xl mx-auto p-6 sm:p-8 rounded-3xl border shadow-2xl text-center space-y-6 animate-fade-up my-auto"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-amber-400 to-purple-600 text-white flex items-center justify-center text-4xl mx-auto shadow-lg shadow-purple-500/30 animate-bounce">
          💥
        </div>
        <div className="space-y-1.5">
          <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-600 via-indigo-600 to-emerald-500">
            CHIẾN THẮNG BLOCK BLAST!
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            Bạn đã nổ tung {blastedPairsCount} cặp từ đồng nghĩa với chuỗi combo cực đỉnh!
          </p>
        </div>

        <div className={`${SHOW_FARM ? "grid-cols-3" : "grid-cols-2"} grid gap-3 p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)]`}>
          <div className="flex flex-col items-center">
            <span className="text-xl sm:text-2xl font-black text-purple-600 dark:text-purple-400">{score}</span>
            <span className="text-[11px] font-bold text-[var(--text-muted)]">Điểm số</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xl sm:text-2xl font-black text-amber-500">🔥 x{maxCombo}</span>
            <span className="text-[11px] font-bold text-[var(--text-muted)]">Combo cao nhất</span>
          </div>
          {SHOW_FARM && (
            <div className="flex flex-col items-center">
              <span className="text-xl sm:text-2xl font-black text-emerald-500">+{starsEarned} ⭐</span>
              <span className="text-[11px] font-bold text-[var(--text-muted)]">Sao nông trại</span>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <button
            type="button"
            onClick={initBoard}
            className="w-full sm:flex-1 py-3.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black text-xs sm:text-sm shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 hover:scale-102 active:scale-98"
          >
            <span>🔄</span>
            <span>Chơi vòng mới</span>
          </button>
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              className="w-full sm:flex-1 py-3.5 rounded-xl border hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] font-bold text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-2"
              style={{ borderColor: "var(--border)" }}
            >
              <span>⚙️</span>
              <span>Đổi trò chơi</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full max-w-4xl mx-auto space-y-4 overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-4 shadow-sm select-none sm:p-6 animate-fade-up">
      {/* Progress, score and combo */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full bg-[var(--bg-subtle)] px-4 py-2 text-sm font-bold text-[var(--text-primary)]">
          Đã ghép <strong className="text-[var(--brand-text)] tabular-nums">{blastedPairsCount}/{TARGET_PAIRS}</strong>
        </span>
        <div aria-hidden="true" className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)] sm:max-w-56">
          <div className="h-full rounded-full bg-[var(--brand)] transition-all duration-300" style={{ width: `${Math.min(100, (blastedPairsCount / TARGET_PAIRS) * 100)}%` }} />
        </div>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold tabular-nums text-[var(--text-primary)]">
          <Star className="h-4 w-4" aria-hidden="true" /> Điểm: {score}
        </span>
        {combo > 1 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 px-4 py-2 text-sm font-bold text-orange-700 dark:text-orange-300">
            <Zap className="h-4 w-4" aria-hidden="true" /> Combo x{combo}
          </span>
        )}
      </div>

      {/* Meaning of the tapped word */}
      <div aria-live="polite" className="flex min-h-16 flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--bg-subtle)] px-4 py-3">
        {activeTooltip ? (
          <p className="flex flex-wrap items-center gap-3">
            <span className="rounded-xl bg-[var(--brand)] px-3 py-1.5 text-sm font-black capitalize text-[var(--text-inverse)]">{activeTooltip.word}</span>
            <span className="text-base font-bold text-[var(--text-primary)]">{activeTooltip.meaning}</span>
          </p>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">Bấm vào một khối để nghe phát âm và xem nghĩa</p>
        )}
        <p className="text-sm font-semibold text-[var(--text-secondary)]">Chọn 2 từ đồng nghĩa để phá khối</p>
      </div>

      <div className={`grid grid-cols-2 gap-3 sm:grid-cols-4 ${blocks.length > 16 ? "lg:grid-cols-6" : ""}`}>
        {blocks.map((b) => {
          const isSelected = selectedBlockId === b.id;
          const isBlasting = b.state === "blasting";
          const isHinted = b.state === "hinted";

          return (
            <button
              key={b.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleBlockClick(b)}
              className={`relative flex min-h-20 items-center justify-center rounded-2xl border-2 p-2 text-center transition-all duration-150 cursor-pointer ${blocks.length > 16 ? "sm:min-h-20" : "sm:min-h-28"} ${
                isBlasting
                  ? "border-emerald-500 bg-emerald-500/20 text-emerald-700 motion-safe:animate-ping dark:text-emerald-200"
                  : isSelected
                  ? "border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)] ring-4 ring-[var(--brand)]/20"
                  : isHinted
                  ? "border-dashed border-amber-500 bg-amber-500/15 text-amber-800 motion-safe:animate-pulse dark:text-amber-200"
                  : "border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs hover:border-[var(--brand)] motion-safe:hover:-translate-y-1 motion-safe:active:scale-95"
              }`}
              title={`Bấm để chọn: "${b.word}"`}
            >
              <span className="line-clamp-2 text-base font-black capitalize sm:text-lg">{b.word}</span>
            </button>
          );
        })}
      </div>

      {/* Power-ups */}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={handleUseHint} disabled={hintsRemaining <= 0 || isGameOver} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-[var(--border)] px-4 text-sm font-bold text-[var(--text-primary)] hover:border-[var(--brand)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer" title="Soi sáng 1 cặp từ đồng nghĩa trên bảng">
          <Lightbulb className="h-4 w-4" aria-hidden="true" /> Gợi ý <span className="rounded-full bg-[var(--brand-light)] px-2 py-0.5 text-xs font-black text-[var(--brand-text)]">{hintsRemaining}</span>
        </button>
        <button type="button" onClick={handleUseBomb} disabled={bombsRemaining <= 0 || isGameOver} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-[var(--border)] px-4 text-sm font-bold text-[var(--text-primary)] hover:border-[var(--brand)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer" title="Tự động phá 1 cặp từ đồng nghĩa">
          <Bomb className="h-4 w-4" aria-hidden="true" /> Bom nổ <span className="rounded-full bg-[var(--brand-light)] px-2 py-0.5 text-xs font-black text-[var(--brand-text)]">{bombsRemaining}</span>
        </button>
        <button type="button" onClick={handleShuffleBoard} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-[var(--border)] px-4 text-sm font-bold text-[var(--text-primary)] hover:border-[var(--brand)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer" title="Xáo trộn lại vị trí các khối">
          <Shuffle className="h-4 w-4" aria-hidden="true" /> Đảo bảng
        </button>
      </div>

      {comboBanner && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center bg-[var(--brand)] py-5 text-lg font-black tracking-wide text-[var(--text-inverse)]">
          {comboBanner}
        </div>
      )}
    </div>
  );
}
