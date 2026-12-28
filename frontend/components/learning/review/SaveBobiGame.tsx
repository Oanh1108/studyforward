"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Gift,
  Lightbulb,
  Lock,
  MapPin,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { analyzeWordStructure } from "@/lib/spacedRepetition";
import { wordAndSynonyms } from "@/lib/vocabulary/games";
import { useT } from "@/lib/i18n/useT";
import { playEffectSound } from "./shared";

const WORDS_PER_STAGE = 20;
const REWARD_EVERY = 3;
const STORAGE_KEY = "bobi-home:progress:v1";

const KEYBOARD_ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  ["z", "x", "c", "v", "b", "n", "m"],
];

const HOUSE_PHASES = [
  { pct: 0, label: "0% · Cắm cọc", quote: "Cùng học 60 từ đầu tiên để dựng nền gỗ nhé!" },
  { pct: 33, label: "33% · Nền gỗ & Lối đá", quote: "Nền gỗ vững rồi! Học tiếp để dựng vách nhà nào!" },
  { pct: 66, label: "66% · Khung vách gỗ", quote: "Nhà lên khung đẹp quá! Chỉ còn 1 chặng nữa thôi!" },
  { pct: 100, label: "100% · Hoàn thiện!", quote: "Nhà Tết hoàn thiện rồi! Học thêm để trang trí vườn nhé!" },
] as const;

const TRAIL_OFFSETS = [
  "translate-x-0",
  "translate-x-10",
  "-translate-x-10",
  "translate-x-6",
  "-translate-x-6",
] as const;

interface SavedProgress {
  completedIds: string[];
  currentStageIdx: number;
  maxUnlockedIdx: number;
  unlockedRewards: number[];
}

function rewardTitleForMilestone(stageNumber: number): string {
  if (stageNumber === 3) return "Nền gỗ & Lối đá";
  if (stageNumber === 6) return "Khung vách gỗ";
  if (stageNumber === 9) return "Hoàn thiện nhà Tết";
  const gardenIdx = Math.max(1, Math.floor((stageNumber - 9) / 3));
  return `Trang trí vườn #${gardenIdx}`;
}

export function SaveBobiGame({
  wordPool,
  soundEnabled,
  onToggleSound,
  onWordAnswered,
  onBackToSetup,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onToggleSound?: () => void;
  onSpeech?: (word: string) => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onBackToSetup?: () => void;
}) {
  const t = useT();
  const allVocab = wordPool;
  const totalStages = Math.max(1, Math.ceil(allVocab.length / WORDS_PER_STAGE));

  const stages = useMemo(
    () =>
      Array.from({ length: totalStages }, (_, i) => ({
        id: i + 1,
        idx: i,
        words: allVocab.slice(i * WORDS_PER_STAGE, (i + 1) * WORDS_PER_STAGE),
      })),
    [allVocab, totalStages],
  );

  // Progress state with localStorage persistence
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [currentStageIdx, setCurrentStageIdx] = useState(0);
  const [maxUnlockedIdx, setMaxUnlockedIdx] = useState(0);
  const [unlockedRewards, setUnlockedRewards] = useState<number[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedProgress>;
        if (Array.isArray(parsed.completedIds)) setCompletedIds(parsed.completedIds);
        if (typeof parsed.currentStageIdx === "number") {
          setCurrentStageIdx(Math.min(Math.max(0, parsed.currentStageIdx), totalStages - 1));
        }
        if (typeof parsed.maxUnlockedIdx === "number") {
          setMaxUnlockedIdx(Math.min(Math.max(0, parsed.maxUnlockedIdx), totalStages - 1));
        }
        if (Array.isArray(parsed.unlockedRewards)) setUnlockedRewards(parsed.unlockedRewards);
      }
    } catch {
      /* ignore storage errors */
    }
    setHydrated(true);
  }, [totalStages]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: SavedProgress = {
        completedIds,
        currentStageIdx,
        maxUnlockedIdx,
        unlockedRewards,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore storage errors */
    }
  }, [hydrated, completedIds, currentStageIdx, maxUnlockedIdx, unlockedRewards]);

  // Derived house phase: each 3 unlocked/completed stages advances 1 phase (max 3)
  const completedStagesCount = useMemo(
    () =>
      stages.filter(
        (st) => st.words.length > 0 && st.words.every((w) => completedIds.includes(w.id)),
      ).length,
    [stages, completedIds],
  );

  const housePhase = Math.min(3, Math.floor(completedStagesCount / REWARD_EVERY));
  const phaseInfo = HOUSE_PHASES[housePhase];

  // Next reward hint
  const nextMilestoneStage = (Math.floor(completedStagesCount / REWARD_EVERY) + 1) * REWARD_EVERY;
  const stagesLeft = Math.max(1, nextMilestoneStage - completedStagesCount);
  const nextRewardName = rewardTitleForMilestone(nextMilestoneStage);

  // Active stage & word state
  const activeStage = stages[Math.min(currentStageIdx, stages.length - 1)] ?? stages[0];
  const [wordIdxInStage, setWordIdxInStage] = useState(0);
  const [cursorIndex, setCursorIndex] = useState(0);
  const [hintIndices, setHintIndices] = useState<Set<number>>(() => new Set());
  const [wrongFlashKey, setWrongFlashKey] = useState<string | null>(null);
  const [bobiJumping, setBobiJumping] = useState(false);
  const [trailOpen, setTrailOpen] = useState(false);
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);

  const trailScrollRef = useRef<HTMLDivElement>(null);
  const wrongFlashTimerRef = useRef<number | null>(null);

  const currentItem = activeStage?.words[wordIdxInStage] ?? activeStage?.words[0] ?? null;
  const targetWord = useMemo(
    () => (currentItem ? wordAndSynonyms(currentItem).head.toLowerCase() : ""),
    [currentItem],
  );
  const targetChars = useMemo(() => targetWord.split(""), [targetWord]);

  const advanceCursorFrom = useCallback((fromIdx: number, chars: string[]) => {
    let idx = fromIdx;
    while (idx < chars.length && !/[a-z]/.test(chars[idx])) {
      idx += 1;
    }
    return idx;
  }, []);

  // Pick first uncompleted word when switching stage
  useEffect(() => {
    if (!activeStage) return;
    const firstTodo = activeStage.words.findIndex((w) => !completedIds.includes(w.id));
    const nextWordIdx = firstTodo >= 0 ? firstTodo : 0;
    setWordIdxInStage(nextWordIdx);
    const nextItem = activeStage.words[nextWordIdx] ?? activeStage.words[0];
    const nextChars = nextItem ? wordAndSynonyms(nextItem).head.toLowerCase().split("") : [];
    setCursorIndex(advanceCursorFrom(0, nextChars));
    setHintIndices(new Set());
    setWrongFlashKey(null);
  }, [currentStageIdx, activeStage?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const structure = useMemo(
    () => (currentItem ? analyzeWordStructure(currentItem.word) : null),
    [currentItem],
  );
  const ipaText = currentItem?.phonetic?.trim() || structure?.phonetic;

  const speakCurrent = useCallback(() => {
    if (!currentItem || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const clean = analyzeWordStructure(currentItem.word).cleanForSpeech;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = "en-US";
    u.rate = 0.92;
    window.speechSynthesis.speak(u);
  }, [currentItem]);

  const triggerBobiJump = useCallback(() => {
    setBobiJumping(true);
    window.setTimeout(() => setBobiJumping(false), 900);
  }, []);

  const isWordSolved = useMemo(() => {
    if (!targetWord) return false;
    return cursorIndex >= targetChars.length;
  }, [targetWord, cursorIndex, targetChars.length]);

  const advanceToNextWord = useCallback(
    (solvedItem: SpacedWordItem) => {
      const nextCompleted = completedIds.includes(solvedItem.id)
        ? completedIds
        : [...completedIds, solvedItem.id];
      setCompletedIds(nextCompleted);
      onWordAnswered?.(solvedItem, true);
      triggerBobiJump();
      speakCurrent();

      // Check stage completion & unlock next stage / reward
      const stageDone = activeStage.words.every((w) => nextCompleted.includes(w.id));
      if (stageDone) {
        const nextIdx = Math.min(totalStages - 1, currentStageIdx + 1);
        if (nextIdx > maxUnlockedIdx) setMaxUnlockedIdx(nextIdx);
        if (activeStage.id % REWARD_EVERY === 0 && !unlockedRewards.includes(activeStage.id)) {
          setUnlockedRewards((r) => [...r, activeStage.id]);
          const rName = rewardTitleForMilestone(activeStage.id);
          setRewardBanner(t("Mở khóa: {name}!", { name: t(rName) }));
          window.setTimeout(() => setRewardBanner(null), 2600);
        }
      }

      window.setTimeout(() => {
        let nextStage = activeStage;
        let nextIdx = 0;
        if (wordIdxInStage + 1 < activeStage.words.length) {
          nextIdx = wordIdxInStage + 1;
          setWordIdxInStage(nextIdx);
        } else if (currentStageIdx + 1 < totalStages) {
          nextStage = stages[currentStageIdx + 1] ?? activeStage;
          setCurrentStageIdx((s) => s + 1);
          setWordIdxInStage(0);
          nextIdx = 0;
        } else {
          setWordIdxInStage(0);
          nextIdx = 0;
        }
        const upcomingItem = nextStage.words[nextIdx] ?? nextStage.words[0];
        const upcomingChars = upcomingItem
          ? wordAndSynonyms(upcomingItem).head.toLowerCase().split("")
          : [];
        setCursorIndex(advanceCursorFrom(0, upcomingChars));
        setHintIndices(new Set());
        setWrongFlashKey(null);
      }, 950);
    },
    [
      completedIds,
      onWordAnswered,
      triggerBobiJump,
      speakCurrent,
      activeStage,
      totalStages,
      currentStageIdx,
      maxUnlockedIdx,
      unlockedRewards,
      wordIdxInStage,
      stages,
      advanceCursorFrom,
      t,
    ],
  );

  const handleLetter = useCallback(
    (rawCh: string) => {
      if (!currentItem || isWordSolved || trailOpen) return;
      const ch = rawCh.toLowerCase();
      if (!/^[a-z]$/.test(ch)) return;
      const expected = targetChars[cursorIndex];
      if (!expected) return;

      if (ch === expected) {
        if (soundEnabled) playEffectSound("correct");
        setWrongFlashKey(null);
        const nextCursor = advanceCursorFrom(cursorIndex + 1, targetChars);
        setCursorIndex(nextCursor);
        if (nextCursor >= targetChars.length) {
          advanceToNextWord(currentItem);
        }
      } else {
        if (soundEnabled) playEffectSound("wrong");
        setWrongFlashKey(ch);
        if (wrongFlashTimerRef.current) window.clearTimeout(wrongFlashTimerRef.current);
        wrongFlashTimerRef.current = window.setTimeout(() => setWrongFlashKey(null), 360);
      }
    },
    [
      currentItem,
      isWordSolved,
      trailOpen,
      targetChars,
      cursorIndex,
      soundEnabled,
      advanceCursorFrom,
      advanceToNextWord,
    ],
  );

  const revealOneLetter = () => {
    if (!currentItem || isWordSolved || cursorIndex >= targetChars.length) return;
    if (soundEnabled) playEffectSound("click");
    const nextHint = new Set(hintIndices);
    nextHint.add(cursorIndex);
    setHintIndices(nextHint);

    const nextCursor = advanceCursorFrom(cursorIndex + 1, targetChars);
    setCursorIndex(nextCursor);
    if (nextCursor >= targetChars.length) {
      advanceToNextWord(currentItem);
    }
  };

  // Physical keyboard support (ignoring Ctrl/Meta/Alt combos)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (trailOpen) {
        if (e.key === "Escape") setTrailOpen(false);
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleLetter(e.key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [trailOpen, handleLetter]);

  // Auto-scroll stage trail modal to bottom (Stage 1) when opened
  useEffect(() => {
    if (trailOpen) {
      window.setTimeout(() => {
        if (trailScrollRef.current) {
          trailScrollRef.current.scrollTop = trailScrollRef.current.scrollHeight;
        }
      }, 40);
    }
  }, [trailOpen]);

  const stagesReversed = useMemo(() => [...stages].reverse(), [stages]);

  return (
    <div className="relative flex h-dvh w-screen flex-col justify-between overflow-hidden bg-[#241610]">
      {/* 1. Full-bleed Watercolor Background Stack (z-0) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        {[0, 1, 2, 3].map((idx) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={idx}
            src={`/images/bobi-home/stage-${idx}.jpg`}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover object-[center_54%] transition-opacity duration-[650ms] ease-out ${
              housePhase === idx ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}
        {/* Subtle top & bottom gradients for HUD/card legibility */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/55" />
      </div>

      {/* 2. Top Frosted-Glass HUD (z-20) */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/15 bg-[#2A1B14]/75 px-4 py-2.5 backdrop-blur-md sm:px-6">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label={t("Quay lại")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/25 text-[#FAF5F0] hover:bg-black/45"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setTrailOpen(true)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-amber-400 px-3.5 text-xs font-extrabold text-[#2F2018] shadow-sm transition-transform hover:scale-105"
          >
            <MapPin className="h-3.5 w-3.5" />
            <span className="tabular-nums">
              {t("Chặng")} {activeStage.id}/{totalStages}
            </span>
          </button>

          <div className="leading-tight">
            <h1 className="text-sm font-extrabold text-[#FAF5F0]">{t("Xây nhà cho Bobi")}</h1>
            <p className="text-[11px] font-medium text-amber-200/85">
              {t("Còn {n} chặng mở {reward}", { n: stagesLeft, reward: t(nextRewardName) })}
            </p>
          </div>

          <span className="hidden rounded-full border border-white/15 bg-black/25 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#FAF5F0]/85 sm:inline-flex">
            {allVocab.length} {t("từ")}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full border border-amber-300/30 bg-[#9F1239]/85 px-3 py-1 text-xs font-extrabold text-[#FAF5F0] shadow-xs">
            {t(phaseInfo.label)}
          </span>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={t("Bật/tắt âm thanh")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/25 text-[#FAF5F0] hover:bg-black/45"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          )}
        </div>
      </header>

      {/* Reward Unlock Toast */}
      {rewardBanner && (
        <div className="pointer-events-none relative z-30 mx-auto mt-2 inline-flex items-center gap-2 rounded-full border border-amber-300 bg-[#FAF5F0] px-4 py-1.5 text-xs font-extrabold text-[#8C2332] shadow-lg animate-bounce">
          <Gift className="h-4 w-4 text-[#D97706]" />
          <span>{rewardBanner}</span>
        </div>
      )}

      {/* 3. Bobi Mascot standing in yard (z-10, bottom-right) */}
      <div className="pointer-events-none relative z-10 flex flex-1 items-end justify-end px-4 pb-2 sm:px-10">
        <div className="relative flex flex-col items-end">
          {/* Speech Bubble */}
          <div className="mb-1.5 max-w-[230px] rounded-2xl border border-[#d4b892] bg-[#fffdf8]/95 px-3.5 py-2 text-xs font-bold text-[#2f2018] shadow-md">
            {t(phaseInfo.quote)}
          </div>
          <div className="relative flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bobiJumping ? "/images/bobi-home/bobi-jump.webp" : "/images/bobi-home/bobi-idle.webp"}
              alt="Bobi"
              className={`h-24 w-24 object-contain drop-shadow-md transition-transform duration-300 sm:h-32 sm:w-32 ${
                bobiJumping ? "-translate-y-4 scale-105" : "animate-pulse"
              }`}
              style={{ animationDuration: bobiJumping ? "0.4s" : "3.2s" }}
            />
            <span className="-mt-2 h-2.5 w-16 rounded-full bg-black/30 blur-[2px]" />
          </div>
        </div>
      </div>

      {/* 4. Cream Paper Word-Guessing Board (z-20) */}
      {currentItem && (
        <div className="relative z-20 mx-auto mb-3 w-[calc(100%-1.5rem)] max-w-[780px] rounded-[24px] border border-[#d4b892] bg-[#FAF5F0]/95 p-4 shadow-[0_18px_40px_rgba(24,14,8,0.4)] backdrop-blur-sm sm:mb-4 sm:p-5">
          {/* Top Prompt Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#9F1239]/10 px-2.5 py-0.5 text-[11px] font-extrabold text-[#9F1239] tabular-nums">
                  {t("Chặng")} {activeStage.id} · {t("Từ")} {wordIdxInStage + 1}/{activeStage.words.length}
                </span>
                {ipaText && (
                  <span className="font-mono text-xs font-semibold text-[#6E5659]">{ipaText}</span>
                )}
              </div>
              <p className="mt-1 truncate text-xl font-extrabold text-[#2f2018] sm:text-2xl">
                {currentItem.meaning}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={speakCurrent}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#9F1239] px-3.5 text-xs font-bold text-white shadow-xs hover:bg-[#7A1B2E]"
              >
                <Volume2 className="h-3.5 w-3.5" /> {t("Nghe")}
              </button>
              <button
                type="button"
                onClick={revealOneLetter}
                disabled={isWordSolved}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-100 px-3 text-xs font-bold text-amber-900 hover:bg-amber-200 disabled:opacity-50"
              >
                <Lightbulb className="h-3.5 w-3.5" /> {t("Mở 1 chữ")}
              </button>
            </div>
          </div>

          {/* Letter Slots (Sequential Left-to-Right) */}
          <div className="my-3.5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {targetChars.map((ch, i) => {
              const isLetter = /[a-z]/.test(ch);
              const isTyped = i < cursorIndex;
              const isHint = isTyped && hintIndices.has(i);
              const isActive = i === cursorIndex && !isWordSolved;
              const shown = !isLetter || isTyped;

              if (!isLetter) {
                return (
                  <span key={i} className="w-3 text-center font-mono text-lg font-bold text-[#6E5659]">
                    {ch}
                  </span>
                );
              }

              return (
                <span
                  key={i}
                  className={`letter-slot flex h-10 w-9 items-center justify-center rounded-xl border-2 font-mono text-lg font-black uppercase transition-all sm:h-11 sm:w-10 sm:text-xl ${
                    isHint
                      ? "border-[#d97706] bg-[#fde68a] text-amber-950"
                      : isTyped
                        ? "border-[#10b981] bg-[#d1fae5] text-emerald-950"
                        : isActive
                          ? wrongFlashKey
                            ? "border-rose-500 bg-rose-100 text-transparent ring-2 ring-rose-300"
                            : "border-[#9F1239] bg-[#FFFDF9] text-transparent ring-2 ring-[#9F1239]/25"
                          : "border-dashed border-[#b99770] bg-[#EFE7DC]/85 text-transparent"
                  }`}
                >
                  {shown ? ch : ""}
                </span>
              );
            })}
          </div>

          {/* 3-Row 3D Wooden QWERTY Keyboard */}
          <div className="flex flex-col items-center gap-1.5">
            {KEYBOARD_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex w-full justify-center gap-1 sm:gap-1.5">
                {row.map((k) => {
                  const isWrongFlash = wrongFlashKey === k;

                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={isWordSolved}
                      onClick={() => handleLetter(k)}
                      style={isWrongFlash ? undefined : { boxShadow: "0 3px 0 #baa184" }}
                      className={`flex h-9 min-w-[28px] flex-1 max-w-[44px] cursor-pointer select-none items-center justify-center rounded-lg border font-mono text-xs font-extrabold uppercase transition-all sm:h-10 sm:text-sm ${
                        isWrongFlash
                          ? "border-rose-500 bg-rose-100 text-rose-800 translate-y-0.5"
                          : "border-[#d4b892] bg-[#FFFDF9] text-[#2f2018] hover:border-[#9F1239] active:translate-y-0.5 disabled:opacity-50"
                      }`}
                    >
                      {k}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Duolingo-style Stage Trail Modal */}
      {trailOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#d4b892] bg-[#FAF5F0] shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E6D6C8] bg-[#FFFDF9] px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#2f2018]">{t("Lộ trình xây nhà")}</h2>
                <p className="text-xs text-[#6E5659]">{t("Mỗi 3 chặng mở 1 giai đoạn mới")}</p>
              </div>
              <button
                type="button"
                onClick={() => setTrailOpen(false)}
                aria-label={t("Đóng")}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#EFE7DC] text-[#2f2018] hover:bg-[#E5D5C5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Winding Trail (Stage 1 at bottom -> scrolls to bottom on open) */}
            <div
              ref={trailScrollRef}
              className="flex-1 overflow-y-auto px-6 py-8"
            >
              <div className="flex flex-col items-center gap-6 overflow-visible">
                {stagesReversed.map((st) => {
                  const doneInStage = st.words.filter((w) => completedIds.includes(w.id)).length;
                  const isCurrent = st.idx === currentStageIdx;
                  const isUnlocked = st.idx <= maxUnlockedIdx;
                  const isCompleted = st.words.length > 0 && doneInStage === st.words.length;
                  const offsetClass = TRAIL_OFFSETS[st.idx % TRAIL_OFFSETS.length];
                  const showReward = st.id % REWARD_EVERY === 0;
                  const rewardUnlocked = unlockedRewards.includes(st.id) || completedStagesCount >= st.id;

                  return (
                    <React.Fragment key={st.id}>
                      {showReward && (
                        <div
                          className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs font-bold ${
                            rewardUnlocked
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                              : "border-amber-200 bg-amber-50/80 text-amber-900"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span>🎁</span>
                            <span>
                              {t("Mốc {n} từ", { n: st.id * WORDS_PER_STAGE })} · {t(rewardTitleForMilestone(st.id))}
                            </span>
                          </span>
                          {rewardUnlocked && (
                            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                              {t("Đã mở khóa")}
                            </span>
                          )}
                        </div>
                      )}

                      <div className={`relative flex flex-col items-center overflow-visible ${offsetClass}`}>
                        {/* Fixed overflow-visible Tooltip above current node */}
                        {isCurrent && (
                          <span className="pointer-events-none mb-2 inline-flex w-max max-w-none shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#2f2018] px-3.5 py-1.5 text-xs font-extrabold text-amber-200 shadow-lg">
                            {t("Chọn để bắt đầu")}
                          </span>
                        )}

                        <button
                          type="button"
                          disabled={!isUnlocked}
                          onClick={() => {
                            setCurrentStageIdx(st.idx);
                            setTrailOpen(false);
                          }}
                          className={`relative flex h-16 w-16 items-center justify-center overflow-visible rounded-full border-4 text-lg font-black shadow-md transition-transform ${
                            isCurrent
                              ? "cursor-pointer border-[#FFFDF9] bg-[#9F1239] text-white ring-4 ring-amber-300 hover:scale-105"
                              : isUnlocked
                                ? "cursor-pointer border-emerald-200 bg-emerald-600 text-white hover:scale-105"
                                : "cursor-not-allowed border-stone-300 bg-stone-200 text-stone-500"
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="h-6 w-6" />
                          ) : isUnlocked ? (
                            <Star className="h-6 w-6 fill-current" />
                          ) : (
                            <Lock className="h-5 w-5" />
                          )}
                        </button>

                        <div className="mt-1.5 rounded-xl bg-white/90 px-2.5 py-1 text-center shadow-2xs ring-1 ring-[#E6D6C8]">
                          <p className="text-[11px] font-extrabold text-[#2f2018]">
                            {t("Chặng")} {st.id}
                          </p>
                          <p className="text-[10px] font-semibold tabular-nums text-[#6E5659]">
                            {doneInStage}/{st.words.length} {t("từ")}
                          </p>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="border-t border-[#E6D6C8] bg-[#FFFDF9] px-5 py-3 text-center text-xs font-bold text-[#6E5659] tabular-nums">
              {t("Tổng:")} {allVocab.length} {t("từ")} ({totalStages} {t("chặng")})
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
