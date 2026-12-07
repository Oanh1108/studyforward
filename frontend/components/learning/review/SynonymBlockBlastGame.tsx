"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { shuffle } from "@/lib/shuffle";
import { addFarmStars } from "@/lib/farmSystem";
import { SpacedWordItem, analyzeWordStructure, recordWordProgressToDb } from "@/lib/spacedRepetition";
import { playEffectSound } from "./shared";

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

  const TARGET_PAIRS = 12; // Complete stage after 12 blasts

  // 1. Extract synonym pairs from current wordPool + fallback to TOEIC synonyms
  const availableSynonymPairs = useMemo(() => {
    const list: { w1: string; w2: string; meaning: string }[] = [];
    const seen = new Set<string>();

    // Step A: Extract directly from pool words that have "=" (e.g. opening = vacancy)
    wordPool.forEach((item) => {
      const parsed = analyzeWordStructure(item.word);
      if (parsed.synonym && parsed.headword) {
        const h = parsed.headword.toLowerCase().trim();
        const s = parsed.synonym.toLowerCase().trim();
        const key = [h, s].sort().join("<->");
        if (h && s && h !== s && !seen.has(key)) {
          seen.add(key);
          list.push({ w1: h, w2: s, meaning: item.meaning || "Từ đồng nghĩa" });
        }
      }
    });

    // Step B: Match wordPool words against TOEIC_SYNONYM_PAIRS
    const poolWordSet = new Set(
      wordPool.map((w) => analyzeWordStructure(w.word).headword.toLowerCase().trim())
    );

    TOEIC_SYNONYM_PAIRS.forEach((p) => {
      const key = [p.w1, p.w2].sort().join("<->");
      if (!seen.has(key)) {
        if (poolWordSet.has(p.w1) || poolWordSet.has(p.w2) || list.length < TARGET_PAIRS) {
          seen.add(key);
          list.push(p);
        }
      }
    });

    // Supplement with remaining pairs if needed
    TOEIC_SYNONYM_PAIRS.forEach((p) => {
      const key = [p.w1, p.w2].sort().join("<->");
      if (!seen.has(key) && list.length < 24) {
        seen.add(key);
        list.push(p);
      }
    });

    return shuffle(list);
  }, [wordPool]);

  // Queue of remaining synonym pairs to drop into the board
  const pairQueueRef = useRef<{ w1: string; w2: string; meaning: string }[]>([]);

  // 2. Initialize Game Board (16 blocks: 8 pairs)
  const initBoard = useCallback(() => {
    const pairs = [...availableSynonymPairs].sort(() => Math.random() - 0.5);
    const initialPairs = pairs.slice(0, 8);
    pairQueueRef.current = pairs.slice(8);

    const newTiles: BlockTile[] = [];
    initialPairs.forEach((pair, idx) => {
      const colorIndex = idx % BLOCK_COLORS.length;
      const groupId = `grp-${Date.now()}-${idx}-${Math.random()}`;

      newTiles.push({
        id: `tile-${groupId}-1`,
        word: pair.w1,
        meaning: pair.meaning,
        groupId,
        colorIndex,
        state: "normal",
      });
      newTiles.push({
        id: `tile-${groupId}-2`,
        word: pair.w2,
        meaning: pair.meaning,
        groupId,
        colorIndex,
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
  const handleBlockClick = (clickedBlock: BlockTile) => {
    if (clickedBlock.state === "blasting" || isGameOver) return;

    playEffectSound("click", soundEnabled);
    onSpeech(clickedBlock.word);
    setActiveTooltip({ word: clickedBlock.word, meaning: clickedBlock.meaning });

    // If no block currently selected, select this one
    if (!selectedBlockId) {
      setSelectedBlockId(clickedBlock.id);
      setBlocks((prev) =>
        prev.map((b) => (b.id === clickedBlock.id ? { ...b, state: "selected" } : b))
      );
      return;
    }

    // If clicking same block, deselect
    if (selectedBlockId === clickedBlock.id) {
      setSelectedBlockId(null);
      setBlocks((prev) =>
        prev.map((b) => (b.id === clickedBlock.id ? { ...b, state: "normal" } : b))
      );
      return;
    }

    // Two blocks chosen! Check if they are synonyms (same groupId)
    const firstBlock = blocks.find((b) => b.id === selectedBlockId);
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

      // Record to DB & Leitner
      const matchedItem = wordPool.find(
        (w) =>
          w.word.toLowerCase().includes(firstBlock.word.toLowerCase()) ||
          w.word.toLowerCase().includes(clickedBlock.word.toLowerCase())
      );
      if (matchedItem && onWordAnswered) {
        onWordAnswered(matchedItem, true);
      } else {
        recordWordProgressToDb({
          word: `${firstBlock.word} = ${clickedBlock.word}`,
          meaning: clickedBlock.meaning,
          isCorrect: true,
        });
      }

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
        const nextBlastedTotal = blastedPairsCount + 1;
        if (nextBlastedTotal >= TARGET_PAIRS) {
          setIsGameOver(true);
          playEffectSound("victory", soundEnabled);
          onGameComplete?.();
          return;
        }

        // Get a new pair from queue or fallback
        let nextPair = pairQueueRef.current.shift();
        if (!nextPair) {
          // Recycle from available pairs
          const fresh = [...availableSynonymPairs].sort(() => Math.random() - 0.5);
          nextPair = fresh[0];
          pairQueueRef.current = fresh.slice(1);
        }

        const newGroupId = `grp-rep-${Date.now()}-${Math.random()}`;
        const colorIndex = Math.floor(Math.random() * BLOCK_COLORS.length);

        const newTileA: BlockTile = {
          id: `tile-${newGroupId}-A`,
          word: nextPair.w1,
          meaning: nextPair.meaning,
          groupId: newGroupId,
          colorIndex,
          state: "normal",
        };
        const newTileB: BlockTile = {
          id: `tile-${newGroupId}-B`,
          word: nextPair.w2,
          meaning: nextPair.meaning,
          groupId: newGroupId,
          colorIndex,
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
      setSelectedBlockId(b1.id);
      handleBlockClick(b2);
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

        <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)]">
          <div className="flex flex-col items-center">
            <span className="text-xl sm:text-2xl font-black text-purple-600 dark:text-purple-400">{score}</span>
            <span className="text-[11px] font-bold text-[var(--text-muted)]">Điểm số</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xl sm:text-2xl font-black text-amber-500">🔥 x{maxCombo}</span>
            <span className="text-[11px] font-bold text-[var(--text-muted)]">Combo cao nhất</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xl sm:text-2xl font-black text-emerald-500">+{starsEarned} ⭐</span>
            <span className="text-[11px] font-bold text-[var(--text-muted)]">Sao nông trại</span>
          </div>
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
    <div className="w-full max-w-2xl mx-auto space-y-4 animate-fade-up">
      {/* Top Header stats toolbar */}
      <div
        className="p-3.5 sm:p-4 rounded-2xl border shadow-xs flex items-center justify-between gap-3 relative overflow-hidden"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap text-xs sm:text-sm font-extrabold">
          <span className="px-2.5 py-1 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center gap-1.5 shadow-2xs">
            <span>💥 Block Blast Đồng Nghĩa</span>
          </span>
          <span className="text-[var(--text-muted)]">•</span>
          <span className="text-[var(--text-primary)]">
            🎯 Đã nổ: <strong className="text-purple-600 dark:text-purple-400">{blastedPairsCount}/{TARGET_PAIRS}</strong> cặp
          </span>
          {combo > 1 && (
            <span className="px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black text-xs animate-bounce shadow-xs">
              🔥 x{combo}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[10px] font-bold text-[var(--text-muted)] block">ĐIỂM</span>
            <span className="text-base sm:text-lg font-black text-purple-600 dark:text-purple-400">
              {score}
            </span>
          </div>
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              className="text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer px-2 py-1 rounded-lg border border-[var(--border)]"
              title="Đổi thiết lập / Thoát game"
            >
              ⚙️ Thoát
            </button>
          )}
        </div>

        {/* Dynamic Combo Floating Banner */}
        {comboBanner && (
          <div className="absolute inset-0 bg-purple-600/90 backdrop-blur-xs flex items-center justify-center text-white font-black text-base sm:text-lg tracking-wider animate-in zoom-in-75 duration-150 z-30 shadow-lg">
            {comboBanner}
          </div>
        )}
      </div>

      {/* Progress Bar towards Stage Target */}
      <div className="w-full h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
        <div
          className="h-full bg-gradient-to-r from-purple-600 via-indigo-600 to-emerald-500 rounded-full transition-all duration-300"
          style={{ width: `${Math.min(100, (blastedPairsCount / TARGET_PAIRS) * 100)}%` }}
        />
      </div>

      {/* Main Block Blast Game Board (Chunky 3D Block Grid) */}
      <div
        className="p-4 sm:p-6 rounded-3xl border shadow-xl relative select-none space-y-4"
        style={{
          background: "linear-gradient(180deg, var(--bg-card) 0%, var(--bg-subtle) 100%)",
          borderColor: "var(--border)",
        }}
      >
        {/* Instruction pill */}
        <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)] px-1">
          <span className="flex items-center gap-1">
            <span>👉</span> Chọn 2 khối chứa <strong>từ đồng nghĩa</strong> để kích hoạt nổ!
          </span>
          <span className="text-[11px] text-purple-600 dark:text-purple-400 font-extrabold">
            +{starsEarned} ⭐
          </span>
        </div>

        {/* 4x4 Grid of Chunky 3D Word Blocks */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
          {blocks.map((b) => {
            const isSelected = selectedBlockId === b.id;
            const isBlasting = b.state === "blasting";
            const isHinted = b.state === "hinted";
            const styleColor = BLOCK_COLORS[b.colorIndex % BLOCK_COLORS.length];

            return (
              <button
                key={b.id}
                type="button"
                onClick={() => handleBlockClick(b)}
                className={`relative min-h-[76px] sm:min-h-[88px] p-2.5 sm:p-3 rounded-2xl flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-150 group overflow-hidden ${
                  isBlasting
                    ? "scale-115 rotate-3 bg-white text-purple-700 ring-4 ring-amber-400 animate-ping opacity-75"
                    : isSelected
                    ? `bg-gradient-to-b ${styleColor.bg} ring-4 ring-white shadow-2xl scale-106 -translate-y-1.5 z-20`
                    : isHinted
                    ? `bg-gradient-to-b from-amber-400 to-yellow-500 border-b-4 border-yellow-700 text-slate-900 ring-4 ring-amber-300 animate-pulse scale-104 z-10`
                    : `bg-gradient-to-b ${styleColor.bg} hover:scale-103 hover:-translate-y-1 active:scale-95 active:translate-y-0.5`
                }`}
                title={`Bấm để chọn: "${b.word}"`}
              >
                {/* Shiny top glass highlight */}
                <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent pointer-events-none rounded-t-2xl" />

                {/* English Word */}
                <span className="font-black text-xs sm:text-sm tracking-wide capitalize z-10 drop-shadow-sm line-clamp-2 px-1">
                  {b.word}
                </span>

                {/* Selected or Hinted Badge */}
                {isSelected && (
                  <span className="text-[10px] font-black uppercase tracking-wider bg-white/30 px-2 py-0.2 rounded-full mt-1 z-10">
                    Đang chọn
                  </span>
                )}
                {isHinted && (
                  <span className="text-[10px] font-black uppercase tracking-wider bg-black/20 text-white px-2 py-0.2 rounded-full mt-1 z-10">
                    Gợi ý 💡
                  </span>
                )}

                {/* Sparkle burst decoration on blast */}
                {isBlasting && (
                  <div className="absolute inset-0 flex items-center justify-center text-2xl animate-spin pointer-events-none">
                    ✨
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Tooltip & Word Meaning Banner */}
        <div
          className="p-3 sm:p-3.5 rounded-2xl border text-center transition-all min-h-[50px] flex items-center justify-center shadow-inner"
          style={{ background: "var(--bg-subtle)", borderColor: "var(--border)" }}
        >
          {activeTooltip ? (
            <div className="text-xs sm:text-sm animate-fade-up">
              <span className="font-extrabold text-purple-600 dark:text-purple-400 uppercase">
                &ldquo;{activeTooltip.word}&rdquo;
              </span>
              <span className="text-[var(--text-muted)] mx-1.5">•</span>
              <span className="text-[var(--text-primary)] font-semibold">
                {activeTooltip.meaning}
              </span>
            </div>
          ) : (
            <span className="text-xs text-[var(--text-muted)] italic">
              Bấm vào bất kỳ khối nào để nghe phát âm và xem nghĩa tiếng Việt
            </span>
          )}
        </div>

        {/* Boosters & Power-ups */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-2">
            {/* Gợi ý Booster */}
            <button
              type="button"
              onClick={handleUseHint}
              disabled={hintsRemaining <= 0 || isGameOver}
              className="px-3 py-1.5 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer hover:bg-[var(--bg-muted)] disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
              style={{ borderColor: "var(--border)" }}
              title="Tìm và soi sáng 1 cặp từ đồng nghĩa trên bảng"
            >
              <span>💡 Gợi ý</span>
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-black">
                {hintsRemaining}
              </span>
            </button>

            {/* Bom nổ Booster */}
            <button
              type="button"
              onClick={handleUseBomb}
              disabled={bombsRemaining <= 0 || isGameOver}
              className="px-3 py-1.5 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer hover:bg-[var(--bg-muted)] disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
              style={{ borderColor: "var(--border)" }}
              title="Kích nổ tự động 1 cặp từ đồng nghĩa bất kỳ"
            >
              <span>💣 Bom nổ</span>
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-black">
                {bombsRemaining}
              </span>
            </button>
          </div>

          {/* Đảo bảng Booster */}
          <button
            type="button"
            onClick={handleShuffleBoard}
            className="px-3 py-1.5 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer hover:bg-[var(--bg-muted)] shadow-2xs"
            style={{ borderColor: "var(--border)" }}
            title="Xáo trộn lại vị trí các khối trên bảng"
          >
            <span>🔄 Đảo bảng</span>
          </button>
        </div>
      </div>
    </div>
  );
}
