"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  Eye,
  Lightbulb,
  RotateCcw,
  Shuffle,
  SkipForward,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { shuffle } from "@/lib/shuffle";
import { SpacedWordItem, analyzeWordStructure } from "@/lib/spacedRepetition";
import { eligible, wordAndSynonyms } from "@/lib/vocabulary/games";
import { useT } from "@/lib/i18n/useT";

type Outcome = "right" | "helped" | "missed" | "skipped";
type Status = "playing" | "right" | "wrong" | "revealed";

interface PoolTile {
  id: number;
  ch: string;
  pts: number;
  tilt: number;
}

const SCRABBLE_POINTS: Record<string, number> = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

function playWoodSound(kind: "clack" | "right" | "wrong") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === "clack") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(340 + Math.random() * 50, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.045);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } else if (kind === "right") {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t0 = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.1, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.19);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.linearRampToValueAtTime(95, now + 0.15);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }
    window.setTimeout(() => ctx.close().catch(() => {}), 400);
  } catch {
    /* audio blocked */
  }
}

function buildTiles(word: string): PoolTile[] {
  const letters = word.toUpperCase().split("");
  let tiles = letters.map((ch, i) => ({
    id: i,
    ch,
    pts: SCRABBLE_POINTS[ch] ?? 1,
    tilt: Number((((i % 5) - 2) * 1.15).toFixed(2)),
  }));
  // Ensure scrambled order differs from answer when > 1 unique letter
  if (new Set(letters).size > 1) {
    for (let tries = 0; tries < 8; tries++) {
      const s = shuffle(tiles);
      if (s.map((x) => x.ch).join("") !== word.toUpperCase()) {
        tiles = s;
        break;
      }
    }
  }
  return tiles;
}

export function WordScrambleGame({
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
  onBackToSetup?: () => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onGameComplete?: () => void;
}) {
  const t = useT();
  const initialWords = useMemo(() => shuffle(eligible("scramble", wordPool)), [wordPool]);
  const [queue, setQueue] = useState<SpacedWordItem[]>(initialWords);
  const [position, setPosition] = useState(0);
  const [score, setScore] = useState(0);
  const [outcomes, setOutcomes] = useState<Record<number, Outcome>>({});
  const [finished, setFinished] = useState(false);

  const item = queue[position];
  const target = useMemo(() => (item ? wordAndSynonyms(item).head.toUpperCase() : ""), [item]);
  const posLabel = useMemo(
    () => (item ? analyzeWordStructure(item.word).posTags.join(", ") : ""),
    [item],
  );

  const [pool, setPool] = useState<PoolTile[]>(() => (target ? buildTiles(target) : []));
  const [slots, setSlots] = useState<(PoolTile | null)[]>(() => Array(target.length).fill(null));
  const [locked, setLocked] = useState<boolean[]>(() => Array(target.length).fill(false));
  const [status, setStatus] = useState<Status>("playing");
  const [usedHint, setUsedHint] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; tone: "ok" | "err" | "hint" } | null>(null);

  const timerRef = useRef<number | null>(null);

  const resetWord = useCallback((w: string) => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPool(buildTiles(w));
    setSlots(Array(w.length).fill(null));
    setLocked(Array(w.length).fill(false));
    setStatus("playing");
    setUsedHint(false);
    setFeedback(null);
  }, []);

  useEffect(() => {
    if (target) resetWord(target);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [position, target, resetWord]);

  const placedIds = useMemo(
    () => new Set(slots.filter((s): s is PoolTile => s !== null).map((s) => s.id)),
    [slots],
  );

  const advance = useCallback(() => {
    if (position + 1 >= queue.length) {
      setFinished(true);
      onGameComplete?.();
    } else {
      setPosition((p) => p + 1);
    }
  }, [position, queue.length, onGameComplete]);

  const checkAttempt = useCallback(
    (nextSlots: (PoolTile | null)[], nextLocked: boolean[], wasHinted: boolean) => {
      if (!item || nextSlots.some((s) => s === null)) return;
      const attemptStr = nextSlots.map((s) => s!.ch).join("");

      if (attemptStr === target) {
        if (soundEnabled) playWoodSound("right");
        setStatus("right");
        const firstTry = outcomes[position] === undefined;
        if (firstTry) {
          setOutcomes((o) => ({ ...o, [position]: wasHinted ? "helped" : "right" }));
          setScore((sc) => sc + 100);
          onWordAnswered?.(item, !wasHinted);
        }
        setFeedback({ text: "+100", tone: "ok" });
        onSpeech(target.toLowerCase());
        timerRef.current = window.setTimeout(() => advance(), 1050);
      } else {
        if (soundEnabled) playWoodSound("wrong");
        setStatus("wrong");
        if (outcomes[position] === undefined) {
          setOutcomes((o) => ({ ...o, [position]: "missed" }));
          onWordAnswered?.(item, false);
        }
        setFeedback({ text: t("Chưa đúng!"), tone: "err" });
        timerRef.current = window.setTimeout(() => {
          setSlots((cur) => cur.map((s, i) => (nextLocked[i] ? s : null)));
          setStatus("playing");
        }, 620);
      }
    },
    [item, target, soundEnabled, outcomes, position, onWordAnswered, onSpeech, advance, t],
  );

  const placeTile = useCallback(
    (tile: PoolTile) => {
      if (status !== "playing" || placedIds.has(tile.id)) return;
      const emptyIdx = slots.findIndex((s) => s === null);
      if (emptyIdx === -1) return;
      if (soundEnabled) playWoodSound("clack");
      const nextSlots = [...slots];
      nextSlots[emptyIdx] = tile;
      setSlots(nextSlots);
      checkAttempt(nextSlots, locked, usedHint);
    },
    [status, placedIds, slots, soundEnabled, checkAttempt, locked, usedHint],
  );

  const removeSlot = useCallback(
    (slotIdx: number) => {
      if (status !== "playing" || locked[slotIdx] || !slots[slotIdx]) return;
      if (soundEnabled) playWoodSound("clack");
      const next = [...slots];
      next[slotIdx] = null;
      setSlots(next);
    },
    [status, locked, slots, soundEnabled],
  );

  const removeLastUnlocked = useCallback(() => {
    if (status !== "playing") return;
    for (let i = slots.length - 1; i >= 0; i--) {
      if (slots[i] && !locked[i]) {
        removeSlot(i);
        break;
      }
    }
  }, [status, slots, locked, removeSlot]);

  const clearUnlocked = () => {
    if (status !== "playing") return;
    if (soundEnabled) playWoodSound("clack");
    setSlots((cur) => cur.map((s, i) => (locked[i] ? s : null)));
  };

  const shufflePool = useCallback(() => {
    if (soundEnabled) playWoodSound("clack");
    setPool((cur) => shuffle(cur));
  }, [soundEnabled]);

  const giveHint = () => {
    if (status !== "playing") return;
    const targetIdx = slots.findIndex((s, i) => !locked[i] && (!s || s.ch !== target[i]));
    if (targetIdx === -1) return;
    const neededChar = target[targetIdx];

    // Find an unlocked tile with neededChar (either in pool or in an unlocked wrong slot)
    let tile = pool.find((p) => p.ch === neededChar && !placedIds.has(p.id));
    const nextSlots = [...slots];
    if (!tile) {
      const wrongSlotIdx = nextSlots.findIndex((s, i) => s && !locked[i] && s.ch === neededChar);
      if (wrongSlotIdx !== -1) {
        tile = nextSlots[wrongSlotIdx]!;
        nextSlots[wrongSlotIdx] = null;
      }
    }
    if (!tile) return;

    if (soundEnabled) playWoodSound("clack");
    nextSlots[targetIdx] = tile;
    const nextLocked = [...locked];
    nextLocked[targetIdx] = true;
    setSlots(nextSlots);
    setLocked(nextLocked);
    setUsedHint(true);
    setScore((sc) => Math.max(0, sc - 20));
    setFeedback({ text: t("Gợi ý (-20 điểm)"), tone: "hint" });
    checkAttempt(nextSlots, nextLocked, true);
  };

  const skipWord = () => {
    if (!item || status === "right") return;
    if (outcomes[position] === undefined) {
      setOutcomes((o) => ({ ...o, [position]: "skipped" }));
      onWordAnswered?.(item, false);
    }
    advance();
  };

  const revealAnswer = () => {
    if (!item || status === "right" || status === "revealed") return;
    if (outcomes[position] === undefined) {
      setOutcomes((o) => ({ ...o, [position]: "missed" }));
      onWordAnswered?.(item, false);
    }
    const revealedSlots = target.split("").map((ch, i) => ({
      id: 100 + i,
      ch,
      pts: SCRABBLE_POINTS[ch] ?? 1,
      tilt: 0,
    }));
    setSlots(revealedSlots);
    setLocked(Array(target.length).fill(true));
    setStatus("revealed");
    setFeedback({ text: target, tone: "hint" });
    onSpeech(target.toLowerCase());
    timerRef.current = window.setTimeout(() => advance(), 1400);
  };

  // Physical keyboard support: A-Z, Backspace, Space
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || status !== "playing") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Backspace") {
        e.preventDefault();
        removeLastUnlocked();
      } else if (e.key === " ") {
        e.preventDefault();
        shufflePool();
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        const ch = e.key.toUpperCase();
        const found = pool.find((p) => p.ch === ch && !placedIds.has(p.id));
        if (found) {
          e.preventDefault();
          placeTile(found);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finished, status, pool, placedIds, placeTile, removeLastUnlocked, shufflePool]);

  const startNewRound = (onlyMissed = false) => {
    const missedItems = queue.filter((_, i) => outcomes[i] !== "right");
    const nextQueue = shuffle(onlyMissed && missedItems.length > 0 ? missedItems : initialWords);
    setQueue(nextQueue);
    setPosition(0);
    setScore(0);
    setOutcomes({});
    setFinished(false);
  };

  const rightTotal = Object.values(outcomes).filter((v) => v === "right").length;
  const weakWords = queue.filter((_, i) => outcomes[i] !== "right");
  const progressPct = queue.length ? ((position + (status === "right" ? 1 : 0)) / queue.length) * 100 : 0;

  return (
    <div
      className="relative flex h-dvh w-screen flex-col overflow-hidden"
      style={{
        background:
          "radial-gradient(50% 45% at 12% 8%, rgba(251, 191, 36, 0.14), transparent 65%), repeating-linear-gradient(90deg, rgba(255,255,255,0.015) 0px, rgba(255,255,255,0.015) 2px, transparent 2px, transparent 8px), linear-gradient(165deg, #4B3123 0%, #372218 52%, #24150F 100%)",
      }}
    >
      {/* 1. Single Walnut HUD */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label={t("Quay lại")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-amber-200/20 bg-black/30 text-[#FAF5F0] backdrop-blur-xs transition-colors hover:bg-black/45"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="text-sm font-extrabold text-[#FAF5F0] sm:text-base">{t("Xếp chữ")}</h1>
        </div>

        {/* Center Progress + Score Pill */}
        <div className="flex items-center gap-3 rounded-full border border-amber-200/20 bg-black/30 px-4 py-1.5 text-xs font-extrabold text-[#FAF5F0] backdrop-blur-xs sm:gap-4">
          <span className="tabular-nums">
            {t("Từ")} {position + 1} / {queue.length}
          </span>
          <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-white/15 sm:block">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, progressPct)}%`,
                background: "linear-gradient(90deg, #D97706, #FBBF24)",
              }}
            />
          </div>
          <span className="inline-flex items-center gap-1 tabular-nums text-amber-300">
            <Coins className="h-3.5 w-3.5" /> {score}
          </span>
        </div>

        {/* Right Sound Toggle */}
        {onToggleSound ? (
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={t("Bật/tắt âm thanh")}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-amber-200/20 bg-black/30 text-[#FAF5F0] backdrop-blur-xs transition-colors hover:bg-black/45"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        ) : (
          <span className="w-9" />
        )}
      </header>

      {/* Main Board */}
      {item && (
        <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-3 px-4 pb-4 pt-1 sm:px-6">
          {/* 2. Cream Linen Prompt Plaque */}
          <div
            className="w-full max-w-2xl rounded-2xl border border-[#D9B88C] px-5 py-4 text-center sm:px-7"
            style={{
              background: "linear-gradient(180deg, #FFFDF8 0%, #F8EFE4 100%)",
              boxShadow: "0 4px 0 #B89162, 0 14px 28px rgba(0,0,0,0.32)",
            }}
          >
            <div className="flex items-center justify-center gap-2">
              <span className="rounded-md bg-[#9F1239]/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                {t("NGHĨA CẦN XẾP")}
              </span>
              <span className="text-xs font-semibold text-[#6E5659]">
                {t("{n} chữ cái", { n: target.length })}
                {posLabel ? ` · ${posLabel}` : ""}
              </span>
            </div>

            <p className="mt-2 text-2xl font-extrabold text-[#2A1A14] sm:text-3xl">
              {item.meaning}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onSpeech(target.toLowerCase())}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#9F1239] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#7A1B2E]"
              >
                <Volume2 className="h-3.5 w-3.5" /> {t("Nghe phát âm")}
              </button>
              {feedback && (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                    feedback.tone === "ok"
                      ? "bg-emerald-100 text-emerald-800"
                      : feedback.tone === "err"
                        ? "bg-rose-100 text-[#9F1239]"
                        : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {feedback.text}
                </span>
              )}
            </div>
          </div>

          {/* 3. Burgundy Wooden Rack with Deep Recessed Slots */}
          <div
            className={`w-full max-w-3xl rounded-2xl border border-[#F5C676]/30 p-3 sm:p-4 ${
              status === "wrong" ? "animate-bounce" : ""
            }`}
            style={{
              background: "linear-gradient(180deg, #5E242A 0%, #44161D 55%, #300F14 100%)",
              boxShadow: "0 8px 0 #21090D, 0 18px 34px rgba(0,0,0,0.45)",
            }}
          >
            <div
              className="flex flex-wrap items-center justify-center gap-2 rounded-xl px-3 py-3 sm:gap-2.5 sm:py-4"
              style={{
                background: "linear-gradient(180deg, #210B0F 0%, #2D1016 100%)",
                boxShadow: "inset 0 4px 12px rgba(0,0,0,0.7)",
              }}
            >
              {slots.map((tile, i) => {
                const isLocked = locked[i];
                const isRight = status === "right";
                const isWrong = status === "wrong" && tile && !isLocked;

                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!tile || isLocked || status !== "playing"}
                    onClick={() => removeSlot(i)}
                    className={`relative flex h-[46px] w-[41px] items-center justify-center rounded-xl transition-all sm:h-[62px] sm:w-[56px] ${
                      tile
                        ? isRight
                          ? "cursor-default text-emerald-950 -translate-y-1"
                          : isWrong
                            ? "cursor-default text-rose-950"
                            : isLocked
                              ? "cursor-default text-amber-950"
                              : "cursor-pointer text-[#291A12] hover:-translate-y-0.5"
                        : "cursor-default border border-dashed border-[#F5CE92]/35 bg-black/35"
                    }`}
                    style={
                      tile
                        ? {
                            background: isRight
                              ? "linear-gradient(180deg, #D1FAE5 0%, #34D399 100%)"
                              : isWrong
                                ? "linear-gradient(180deg, #FFE4E6 0%, #FB7185 100%)"
                                : isLocked
                                  ? "linear-gradient(180deg, #FEF3C7 0%, #F5C95C 100%)"
                                  : "linear-gradient(180deg, #FCF4E6 0%, #F1E0C4 55%, #E4CAA3 100%)",
                            boxShadow: isRight
                              ? "0 5px 0 #059669"
                              : isLocked
                                ? "0 5px 0 #D97706"
                                : "0 5px 0 #A98255",
                          }
                        : undefined
                    }
                  >
                    {tile && (
                      <span className="text-lg font-extrabold sm:text-2xl">{tile.ch}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. 3D Ivory Wood Scrabble Tile Pool */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 py-1 sm:gap-3.5">
            {pool.map((tile) => {
              const used = placedIds.has(tile.id);
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={used || status !== "playing"}
                  onClick={() => placeTile(tile)}
                  style={{
                    transform: used ? undefined : `rotate(${tile.tilt}deg)`,
                    background: used
                      ? "rgba(0,0,0,0.22)"
                      : "linear-gradient(180deg, #FCF4E6 0%, #F1E0C4 55%, #E4CAA3 100%)",
                    boxShadow: used ? "none" : "0 6px 0 #A98255, 0 10px 16px rgba(0,0,0,0.35)",
                  }}
                  className={`relative flex h-[46px] w-[41px] select-none items-center justify-center rounded-xl transition-all duration-150 sm:h-[62px] sm:w-[56px] ${
                    used
                      ? "cursor-default border border-dashed border-amber-200/15 text-transparent"
                      : "cursor-pointer text-[#291A12] hover:-translate-y-1 hover:rotate-0 active:translate-y-1"
                  }`}
                >
                  {!used && (
                    <span className="text-lg font-extrabold sm:text-2xl">{tile.ch}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 5. Action Toolbar */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={status !== "playing"}
              onClick={giveHint}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/20 px-3 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/30 disabled:opacity-40"
            >
              <Lightbulb className="h-3.5 w-3.5" /> {t("Gợi ý (-20 điểm)")}
            </button>
            <button
              type="button"
              disabled={status !== "playing"}
              onClick={shufflePool}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/25 px-3 text-xs font-bold text-[#FAF5F0] hover:bg-black/40 disabled:opacity-40"
            >
              <Shuffle className="h-3.5 w-3.5" /> {t("Xáo trộn")}
            </button>
            <button
              type="button"
              disabled={status !== "playing"}
              onClick={clearUnlocked}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/25 px-3 text-xs font-bold text-[#FAF5F0] hover:bg-black/40 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" /> {t("Xóa")}
            </button>
            <button
              type="button"
              disabled={status === "right"}
              onClick={skipWord}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/25 px-3 text-xs font-bold text-[#FAF5F0] hover:bg-black/40 disabled:opacity-40"
            >
              <SkipForward className="h-3.5 w-3.5" /> {t("Bỏ qua")}
            </button>
            <button
              type="button"
              disabled={status === "right" || status === "revealed"}
              onClick={revealAnswer}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/25 px-3 text-xs font-bold text-[#FAF5F0] hover:bg-black/40 disabled:opacity-40"
            >
              <Eye className="h-3.5 w-3.5" /> {t("Xem đáp án")}
            </button>
          </div>
        </div>
      )}

      {/* Completion Modal */}
      {finished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#D9B88C] bg-[#F8EFE4] shadow-2xl">
            <div className="border-b border-[#D9B88C]/60 bg-gradient-to-br from-[#FFFDF8] via-[#F8EFE4] to-amber-50/70 px-6 py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-white shadow-md">
                <Trophy className="h-7 w-7 text-[#FDE68A]" />
              </div>
              <h2 className="mt-3 text-2xl font-extrabold text-[#2A1A14]">
                {rightTotal === queue.length ? t("Trọn vẹn!") : t("Làm tốt lắm!")}
              </h2>
              <p className="mt-1 text-sm text-[#6E5659]">
                {weakWords.length
                  ? t("Còn {n} từ nên xem lại.", { n: weakWords.length })
                  : t("Bạn nhớ hết các từ trong lượt này.")}
              </p>
            </div>

            <div className="space-y-4 p-6">
              <dl className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-2xl border border-[#D9B88C]/70 bg-[#FFFDF8] p-3.5">
                  <dt className="text-[11px] font-bold uppercase text-[#6E5659]">{t("Tổng điểm")}</dt>
                  <dd className="mt-0.5 text-2xl font-black tabular-nums text-[#8C2332]">{score}</dd>
                </div>
                <div className="rounded-2xl border border-[#D9B88C]/70 bg-[#FFFDF8] p-3.5">
                  <dt className="text-[11px] font-bold uppercase text-[#6E5659]">{t("Xếp đúng")}</dt>
                  <dd className="mt-0.5 text-2xl font-black tabular-nums text-emerald-700">
                    {rightTotal}/{queue.length}
                  </dd>
                </div>
              </dl>

              {weakWords.length > 0 ? (
                <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {weakWords.map((w, i) => (
                    <li
                      key={`${w.id}-${i}`}
                      className="flex items-center gap-3 rounded-xl border border-[#D9B88C]/60 bg-[#FFFDF8] px-3.5 py-2 text-sm"
                    >
                      <span className="font-bold text-[#2A1A14]">{w.word}</span>
                      <span className="min-w-0 flex-1 truncate text-[#6E5659]">{w.meaning}</span>
                      <button
                        type="button"
                        onClick={() => onSpeech(wordAndSynonyms(w).head)}
                        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F3EAE3] text-[#8C2332]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t("Tuyệt vời — không có từ nào bị bỏ sót!")}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2.5 pt-1">
                {onBackToSetup && (
                  <button
                    type="button"
                    onClick={onBackToSetup}
                    className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border border-[#D9B88C] bg-[#FFFDF8] px-4 text-sm font-bold text-[#2A1A14] hover:bg-[#F3EAE3]"
                  >
                    {t("Chọn trò khác")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startNewRound(weakWords.length > 0)}
                  className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9F1239] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#7A1B2E]"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t("Chơi vòng mới")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
