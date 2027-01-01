"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { shuffle } from "@/lib/shuffle";
import { ArrowLeft, Bomb, Flame, Lightbulb, RotateCcw, Shuffle, Trophy, Volume2, VolumeX } from "lucide-react";
import { SpacedWordItem, analyzeWordStructure } from "@/lib/spacedRepetition";
import { playEffectSound } from "./shared";
import { ownId, synonymPairs, type SynonymPair } from "@/lib/vocabulary/games";
import { BUILTIN_SYNONYM_BANK } from "@/lib/vocabulary/synonymBank";

export const TOEIC_SYNONYM_PAIRS: { w1: string; w2: string; meaning: string }[] =
  BUILTIN_SYNONYM_BANK.map(({ w1, w2, meaning }) => ({ w1, w2, meaning }));

export interface BlockTile {
  id: string;
  word: string;
  meaning: string;
  groupId: string;
  itemId?: string;
  colorIndex: number;
  state: "normal" | "selected" | "blasting" | "hinted";
}

interface BlastSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

export function SynonymBlockBlastGame({
  wordPool,
  soundEnabled,
  onToggleSound,
  onSpeech,
  onBackToSetup,
  onWordAnswered,
  onGameComplete,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onToggleSound?: () => void;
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
  const [comboBanner, setComboBanner] = useState<string | null>(null);
  const [activeTooltip, setActiveTooltip] = useState<{ word: string; meaning: string } | null>(null);
  const [isGameOver, setIsGameOver] = useState(false);
  const [hintsRemaining, setHintsRemaining] = useState(3);
  const [bombsRemaining, setBombsRemaining] = useState(2);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<BlastSpark[]>([]);
  const tileRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const availableSynonymPairs = useMemo(() => {
    const pairs = synonymPairs(wordPool);
    if (pairs.length < 8 || wordPool.every((w) => ownId(w.id) === null)) {
      const used = new Set(pairs.flatMap((p) => [p.w1.toLowerCase(), p.w2.toLowerCase()]));
      for (const p of shuffle(TOEIC_SYNONYM_PAIRS)) {
        if (used.has(p.w1) || used.has(p.w2)) continue;
        used.add(p.w1).add(p.w2);
        pairs.push(p);
        if (pairs.length >= 24) break;
      }
    }
    return shuffle(pairs).slice(0, 24);
  }, [wordPool]);

  const TARGET_PAIRS = Math.min(12, availableSynonymPairs.length);

  const pairQueueRef = useRef<SynonymPair[]>([]);
  const blastedRef = useRef(0);
  const missed = useRef(new Set<string>());

  // Canvas2D explosion sparks
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const next: BlastSpark[] = [];
      for (const s of sparksRef.current) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.12;
        s.alpha -= 0.025;
        if (s.alpha > 0.02) {
          next.push(s);
          ctx.save();
          ctx.globalAlpha = s.alpha;
          ctx.fillStyle = s.color;
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      sparksRef.current = next;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const burstAtTile = (tileId: string) => {
    const el = tileRefs.current[tileId];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ["#FDE047", "#F43F5E", "#FB923C", "#34D399"];
    for (let i = 0; i < 20; i++) {
      const a = (Math.PI * 2 * i) / 20 + Math.random() * 0.2;
      const spd = 2.2 + Math.random() * 5;
      sparksRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.5,
        r: 2 + Math.random() * 3,
        alpha: 1,
        color: colors[i % colors.length],
      });
    }
  };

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
        colorIndex: idx % 5,
        state: "normal",
      });
      newTiles.push({
        id: `tile-${groupId}-2`,
        word: pair.w2,
        meaning: pair.meaning,
        groupId,
        itemId: pair.itemId,
        colorIndex: idx % 5,
        state: "normal",
      });
    });

    setBlocks([...newTiles].sort(() => Math.random() - 0.5));
    setSelectedBlockId(null);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setBlastedPairsCount(0);
    setComboBanner(null);
    setActiveTooltip(null);
    setIsGameOver(false);
    setHintsRemaining(3);
    setBombsRemaining(2);
  }, [availableSynonymPairs]);

  useEffect(() => {
    initBoard();
  }, [initBoard]);

  const handleBlockClick = (clickedBlock: BlockTile, chosenId: string | null = selectedBlockId, byBomb = false) => {
    if (clickedBlock.state === "blasting" || isGameOver) return;

    playEffectSound("click", soundEnabled);
    onSpeech(clickedBlock.word);
    setActiveTooltip({ word: clickedBlock.word, meaning: clickedBlock.meaning });

    if (!chosenId) {
      setSelectedBlockId(clickedBlock.id);
      setBlocks((prev) =>
        prev.map((b) => (b.id === clickedBlock.id ? { ...b, state: "selected" } : b)),
      );
      return;
    }

    if (chosenId === clickedBlock.id) {
      setSelectedBlockId(null);
      setBlocks((prev) =>
        prev.map((b) => (b.id === clickedBlock.id ? { ...b, state: "normal" } : b)),
      );
      return;
    }

    const firstBlock = blocks.find((b) => b.id === chosenId);
    if (!firstBlock) return;

    if (firstBlock.groupId === clickedBlock.groupId) {
      playEffectSound("correct", soundEnabled);
      burstAtTile(firstBlock.id);
      burstAtTile(clickedBlock.id);

      const newCombo = combo + 1;
      setCombo(newCombo);
      if (newCombo > maxCombo) setMaxCombo(newCombo);

      const comboMultiplier = Math.min(newCombo, 5);
      const points = 100 * comboMultiplier;
      setScore((s) => s + points);
      setBlastedPairsCount((c) => c + 1);

      const matchedItem = wordPool.find((w) => w.id === firstBlock.itemId);
      if (matchedItem && !byBomb) onWordAnswered?.(matchedItem, !missed.current.has(matchedItem.id));

      if (newCombo >= 4) {
        setComboBanner(`💎 MEGA BLAST x${newCombo}! +${points} XP`);
      } else if (newCombo >= 2) {
        setComboBanner(`🔥 COMBO x${newCombo}! +${points} XP`);
      } else {
        setComboBanner(`💥 BLAST! +${points} XP`);
      }
      setTimeout(() => setComboBanner(null), 1300);

      setBlocks((prev) =>
        prev.map((b) =>
          b.id === firstBlock.id || b.id === clickedBlock.id
            ? { ...b, state: "blasting" }
            : b,
        ),
      );
      setSelectedBlockId(null);

      setTimeout(() => {
        onSpeech(clickedBlock.word);
      }, 350);

      setTimeout(() => {
        blastedRef.current += 1;
        const done = blastedRef.current >= TARGET_PAIRS;

        setBlocks((prev) => {
          const remaining = prev.filter(
            (b) => b.id !== firstBlock.id && b.id !== clickedBlock.id,
          );
          if (done) return remaining;

          const nextPair = pairQueueRef.current.shift();
          if (nextPair) {
            const newGroupId = `grp-${Date.now()}-${Math.random()}`;
            const b1: BlockTile = {
              id: `tile-${newGroupId}-1`,
              word: nextPair.w1,
              meaning: nextPair.meaning,
              groupId: newGroupId,
              itemId: nextPair.itemId,
              colorIndex: Math.floor(Math.random() * 5),
              state: "normal",
            };
            const b2: BlockTile = {
              id: `tile-${newGroupId}-2`,
              word: nextPair.w2,
              meaning: nextPair.meaning,
              groupId: newGroupId,
              itemId: nextPair.itemId,
              colorIndex: Math.floor(Math.random() * 5),
              state: "normal",
            };
            const combined = [...remaining];
            combined.splice(Math.floor(Math.random() * (combined.length + 1)), 0, b1);
            combined.splice(Math.floor(Math.random() * (combined.length + 1)), 0, b2);
            return combined;
          }
          return remaining;
        });

        if (done) {
          setIsGameOver(true);
          onGameComplete?.();
        }
      }, 280);
    } else {
      playEffectSound("wrong", soundEnabled);
      setCombo(0);
      setSelectedBlockId(null);

      const firstItem = wordPool.find((w) => w.id === firstBlock.itemId);
      const secondItem = wordPool.find((w) => w.id === clickedBlock.itemId);
      if (firstItem) missed.current.add(firstItem.id);
      if (secondItem) missed.current.add(secondItem.id);

      const wClean = analyzeWordStructure(clickedBlock.word).cleanForSpeech;
      setActiveTooltip({
        word: `${firstBlock.word} ≠ ${wClean}`,
        meaning: "Không đồng nghĩa! Chọn cặp khác nhé.",
      });
      setBlocks((prev) => prev.map((b) => ({ ...b, state: "normal" })));
    }
  };

  const handleUseHint = () => {
    if (hintsRemaining <= 0 || isGameOver) return;
    playEffectSound("click", soundEnabled);
    setHintsRemaining((h) => h - 1);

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
          b.id === b1.id || b.id === b2.id ? { ...b, state: "hinted" } : b,
        ),
      );
      setActiveTooltip({
        word: `${b1.word} = ${b2.word}`,
        meaning: `Cặp đồng nghĩa: ${b1.meaning}`,
      });
      setTimeout(() => {
        setBlocks((prev) =>
          prev.map((b) => (b.state === "hinted" ? { ...b, state: "normal" } : b)),
        );
      }, 2400);
    }
  };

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

  const handleShuffleBoard = () => {
    playEffectSound("click", soundEnabled);
    setSelectedBlockId(null);
    setBlocks((prev) => [...prev].sort(() => Math.random() - 0.5));
  };

  return (
    <div className="relative flex h-dvh w-screen flex-col justify-between overflow-hidden bg-[#1D0B0F] text-[#FFFDF9] select-none">
      {/* Full-bleed Background */}
      <img
        src="/images/game-covers/blockblast.jpg"
        alt=""
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-[#1A0A0E]/60 via-[#1A0A0E]/35 to-[#1A0A0E]/75" />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-30 h-full w-full" />

      {/* Top Blended HUD */}
      <header className="relative z-20 flex items-center justify-between bg-gradient-to-b from-[#1A0A0E]/45 via-[#1A0A0E]/15 to-transparent px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label="Quay lại"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-amber-100 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <span className="font-mono text-xs font-extrabold text-[#FDE047] tabular-nums sm:text-sm">
            {score} XP
          </span>
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 px-2.5 py-0.5 text-xs font-extrabold text-[#FDE047]">
              <Flame className="h-3.5 w-3.5" /> {combo}x
            </span>
          )}
          <span className="font-mono text-xs font-bold text-amber-100/85 tabular-nums">
            {blastedPairsCount}/{TARGET_PAIRS}
          </span>
        </div>

        <div className="flex items-center gap-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
          <button
            type="button"
            onClick={handleUseHint}
            disabled={hintsRemaining <= 0 || isGameOver}
            title={`Gợi ý (${hintsRemaining})`}
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border-0 bg-transparent px-2.5 text-xs font-bold text-amber-300 hover:bg-white/10 disabled:opacity-40"
          >
            <Lightbulb className="h-4 w-4" />
            <span className="tabular-nums">{hintsRemaining}</span>
          </button>
          <button
            type="button"
            onClick={handleUseBomb}
            disabled={bombsRemaining <= 0 || isGameOver}
            title={`Bom nổ cặp (${bombsRemaining})`}
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border-0 bg-transparent px-2.5 text-xs font-bold text-rose-300 hover:bg-white/10 disabled:opacity-40"
          >
            <Bomb className="h-4 w-4" />
            <span className="tabular-nums">{bombsRemaining}</span>
          </button>
          <button
            type="button"
            onClick={handleShuffleBoard}
            title="Đảo bảng"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-amber-100 hover:bg-white/10"
          >
            <Shuffle className="h-4 w-4" />
          </button>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label="Âm thanh"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-amber-100 hover:bg-white/10"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-white/45" />}
            </button>
          )}
        </div>
      </header>

      {/* Combo Toast */}
      {comboBanner && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-full border border-[#FDE047] bg-[#580C20]/90 px-4 py-1 text-xs font-extrabold text-[#FDE047] shadow-lg backdrop-blur-md">
          {comboBanner}
        </div>
      )}

      {/* Centered 4x4 Synonym Block Grid */}
      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 items-center justify-center px-4">
        <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-3.5">
          {blocks.map((b) => {
            const isSelected = selectedBlockId === b.id;
            const isBlasting = b.state === "blasting";
            const isHinted = b.state === "hinted";

            return (
              <button
                key={b.id}
                ref={(el) => {
                  tileRefs.current[b.id] = el;
                }}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleBlockClick(b)}
                className={`relative flex min-h-[74px] cursor-pointer items-center justify-center rounded-2xl border-2 px-3 py-2 text-center transition-all duration-150 sm:min-h-[86px] ${
                  isBlasting
                    ? "scale-110 border-emerald-400 bg-emerald-500/30 text-emerald-100 opacity-0"
                    : isSelected
                      ? "-translate-y-1 scale-[1.03] border-[#FDE047] bg-gradient-to-b from-[#9F1239] to-[#580C20] text-[#FFFDF9] ring-4 ring-[#FDE047]/35 shadow-xl"
                      : isHinted
                        ? "border-emerald-300 bg-gradient-to-b from-amber-200 to-amber-300 text-[#2A1519] ring-4 ring-emerald-400/40 animate-pulse"
                        : "border-[#D4B07F] bg-gradient-to-b from-[#FFFDF9] to-[#F5EBDF] text-[#2A1519] shadow-[0_5px_0_#9E7E57,0_12px_24px_rgba(0,0,0,0.4)] hover:-translate-y-0.5 hover:border-[#FDE047]"
                }`}
              >
                <span className="line-clamp-2 text-sm font-extrabold capitalize sm:text-base">{b.word}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Compact Meaning Bar */}
      <div className="relative z-20 mx-auto mb-4 w-[calc(100%-2rem)] max-w-[660px]">
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#D4B07F] bg-gradient-to-b from-[#FFFDF9] to-[#F5EBDF] px-5 py-3 text-[#2A1519] shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
          {activeTooltip ? (
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="shrink-0 rounded-lg bg-[#9F1239] px-2.5 py-0.5 text-xs font-extrabold capitalize text-white">
                {activeTooltip.word}
              </span>
              <span className="truncate text-sm font-bold">{activeTooltip.meaning}</span>
            </div>
          ) : (
            <p className="text-xs font-bold text-[#6E5659] sm:text-sm">
              Chọn 2 khối từ đồng nghĩa để nổ cặp và nghe phát âm.
            </p>
          )}
        </div>
      </div>

      {/* Victory Modal */}
      {isGameOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border-2 border-[#D4B07F] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] p-6 text-center text-[#2A1519] shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-[#FDE047] shadow-md">
              <Trophy className="h-7 w-7" />
            </div>
            <h2 className="mt-3 font-serif text-2xl font-extrabold">Chiến thắng Nổ khối!</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#6E5659]">Điểm</p>
                <p className="mt-0.5 text-lg font-black text-[#9F1239] tabular-nums">{score}</p>
              </div>
              <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#6E5659]">Combo cao nhất</p>
                <p className="mt-0.5 text-lg font-black text-[#D97706] tabular-nums">{maxCombo}x</p>
              </div>
            </div>
            <div className="mt-5 flex gap-2.5">
              {onBackToSetup && (
                <button
                  type="button"
                  onClick={onBackToSetup}
                  className="h-11 flex-1 cursor-pointer rounded-xl border border-[#D4B07F] bg-white px-4 text-sm font-bold text-[#2A1519] hover:bg-amber-50"
                >
                  Đổi trò chơi
                </button>
              )}
              <button
                type="button"
                onClick={initBoard}
                className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#9F1239] px-4 text-sm font-bold text-white hover:bg-[#580C20]"
              >
                <RotateCcw className="h-4 w-4" /> Chơi lại
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
