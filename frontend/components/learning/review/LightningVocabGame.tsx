"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Clock,
  RotateCcw,
  SkipForward,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { useT } from "@/lib/i18n/useT";
import { shuffle } from "@/lib/shuffle";
import { wordAndSynonyms } from "@/lib/vocabulary/games";
import { sharesMeaning, spacedPasses } from "@/lib/vocabulary/multiChoice";

const TOTAL_SECONDS = 120;
const GOAL_STREAK = 10;

// Locked 16:9 rail coordinates (%) aligned to /images/game-covers/lightning.jpg
const RAIL_START = { x: 12, y: 91 };
const RAIL_END = { x: 73, y: 53 };

function getRailPos(step: number) {
  const t = Math.max(0, Math.min(1, step / GOAL_STREAK));
  return {
    x: RAIL_START.x + t * (RAIL_END.x - RAIL_START.x),
    y: RAIL_START.y + t * (RAIL_END.y - RAIL_START.y),
  };
}

type Question = {
  item: SpacedWordItem;
  options: string[];
  correctIdx: number;
};

function playRampSfx(type: "up" | "slide" | "win", step: number, enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === "up") {
      const base = 420 + step * 55;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.14);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (type === "slide") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.42);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);
    } else {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        gain.gain.setValueAtTime(0.11, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.36);
      });
    }
  } catch {
    // Ignore audio context restrictions
  }
}

function buildDeck(pool: SpacedWordItem[]): Question[] {
  const allMeanings = [...new Set(pool.map((w) => w.meaning.trim()).filter(Boolean))];
  const expanded = spacedPasses(pool, 3, (a, b) => a.id === b.id);
  return expanded.map((item) => {
    // a wrong option must not list a meaning the word also has ("trèo, leo" next to "leo"), or two options are right
    const own = item.meaning.trim();
    const clear = allMeanings.filter((m) => m.toLowerCase() !== own.toLowerCase() && !sharesMeaning(m, own));
    const near = allMeanings.filter((m) => m.toLowerCase() !== own.toLowerCase() && sharesMeaning(m, own));
    const distractors = [...shuffle(clear), ...shuffle(near)].slice(0, 3);
    const options = shuffle([item.meaning.trim(), ...distractors]);
    return {
      item,
      options,
      correctIdx: options.indexOf(item.meaning.trim()),
    };
  });
}

export function LightningVocabGame({
  wordPool,
  soundEnabled,
  onToggleSound,
  onSpeech,
  onWordAnswered,
  onGameComplete,
  onBackToSetup,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onToggleSound?: () => void;
  onSpeech: (word: string) => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onGameComplete?: () => void;
  onBackToSetup?: () => void;
}) {
  const t = useT();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [streak, setStreak] = useState(0);
  const [peak, setPeak] = useState(0);
  const [xp, setXp] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const [slidingDown, setSlidingDown] = useState(false);
  const [flash, setFlash] = useState<{ idx: number; ok: boolean } | null>(null);
  const [statusText, setStatusText] = useState("");
  const [shake, setShake] = useState(false);
  const [endState, setEndState] = useState<"won" | "timeout" | null>(null);

  const nextTimerRef = useRef<number | null>(null);
  // the round ends once: by the clock or by reaching the top, never both
  const endedRef = useRef(false);
  const remainingRef = useRef(TOTAL_SECONDS * 1000);
  const flashingRef = useRef(false);
  const finish = useCallback(
    (how: "won" | "timeout") => {
      if (endedRef.current) return;
      endedRef.current = true;
      setEndState(how);
      onGameComplete?.();
    },
    [onGameComplete],
  );

  const startRound = useCallback((pool: SpacedWordItem[]) => {
    if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    setQuestions(buildDeck(pool));
    setIndex(0);
    setStreak(0);
    setPeak(0);
    setXp(0);
    setSecondsLeft(TOTAL_SECONDS);
    setSlidingDown(false);
    setFlash(null);
    setStatusText("");
    setShake(false);
    setEndState(null);
    endedRef.current = false;
    remainingRef.current = TOTAL_SECONDS * 1000;
  }, []);

  useEffect(() => {
    startRound(wordPool);
    return () => {
      if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    };
  }, [wordPool, startRound]);

  useEffect(() => {
    if (endState !== null) return;
    // The clock is not counted from interval ticks: a tick that is restarted at every answer could be postponed forever
    // by answering fast. It adds up the time actually played, and does not run while an answer is being shown.
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      if (!flashingRef.current) remainingRef.current = Math.max(0, remainingRef.current - (now - last));
      last = now;
      setSecondsLeft(Math.ceil(remainingRef.current / 1000));
    }, 200);
    return () => window.clearInterval(id);
  }, [endState]);

  // the end is decided here and not inside the state update above, which React may run twice
  useEffect(() => {
    if (secondsLeft === 0 && endState === null) finish("timeout");
  }, [secondsLeft, endState, finish]);

  const currentQ = questions[index];
  useEffect(() => {
    flashingRef.current = flash !== null;
  }, [flash]);
  const currentHead = useMemo(
    () => (currentQ ? wordAndSynonyms(currentQ.item).head : ""),
    [currentQ],
  );
  const podPos = useMemo(() => getRailPos(streak), [streak]);

  const handleAnswer = useCallback(
    (optIdx: number) => {
      if (!currentQ || flash !== null || endState !== null) return;
      const ok = optIdx === currentQ.correctIdx;
      setFlash({ idx: optIdx, ok });
      onWordAnswered?.(currentQ.item, ok);

      if (ok) {
        const nextStreak = streak + 1;
        setSlidingDown(false);
        setStreak(nextStreak);
        setPeak((p) => Math.max(p, nextStreak));
        setXp((x) => x + 100 + nextStreak * 25);
        setStatusText(`${t("Chính xác!")} +${100 + nextStreak * 25} XP`);

        if (nextStreak >= GOAL_STREAK) {
          playRampSfx("win", nextStreak, soundEnabled);
          nextTimerRef.current = window.setTimeout(() => finish("won"), 550);
          return;
        }
        playRampSfx("up", nextStreak, soundEnabled);
      } else {
        playRampSfx("slide", 0, soundEnabled);
        setSlidingDown(true);
        setStreak(0);
        setShake(true);
        setStatusText(t("Sai rồi! Trượt về vạch 0."));
        window.setTimeout(() => setShake(false), 380);
      }

      nextTimerRef.current = window.setTimeout(() => {
        setIndex((i) => (i + 1) % Math.max(1, questions.length));
        setFlash(null);
      }, 360);
    },
    [currentQ, endState, finish, flash, onWordAnswered, questions.length, soundEnabled, streak, t],
  );

  const handleSkip = useCallback(() => {
    if (!currentQ || flash !== null || endState !== null) return;
    // skipping is not free: choosing only the words you know would make the climb easy and hide the ones you do not
    onWordAnswered?.(currentQ.item, false);
    setStreak(0);
    setStatusText(t("Đã bỏ qua · Chuỗi về 0."));
    setIndex((i) => (i + 1) % Math.max(1, questions.length));
  }, [currentQ, endState, flash, onWordAnswered, questions.length, t]);

  useEffect(() => {
    if (flash !== null || endState !== null) return;
    const onKey = (e: KeyboardEvent) => {
      const idx = ["1", "2", "3", "4"].indexOf(e.key);
      if (idx >= 0) {
        e.preventDefault();
        handleAnswer(idx);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [endState, flash, handleAnswer]);

  if (!currentQ && endState === null) return null;

  return (
    <div
      className={`relative flex h-dvh w-screen flex-col overflow-hidden select-none bg-[#18060E] text-[#FFFDF9] ${
        shake ? "animate-[shakeX_0.35s_ease-in-out]" : ""
      }`}
    >
      <style>{`
        @keyframes shakeX {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-7px); }
          75% { transform: translateX(7px); }
        }
        .pod-glide {
          transition: left 0.45s cubic-bezier(0.22, 1, 0.36, 1), top 0.45s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .is-sliding-down {
          transition: left 0.58s cubic-bezier(0.55, 0.06, 0.68, 0.19), top 0.58s cubic-bezier(0.55, 0.06, 0.68, 0.19) !important;
        }
      `}</style>

      {/* Broadcast Frosted Header */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b border-amber-300/15 bg-[#260C16]/80 px-4 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-2.5 sm:gap-3">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-amber-100 transition-colors hover:bg-white/10"
              title={t("Quay lại")}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#9F1239] px-3 py-1 text-xs font-extrabold text-amber-50">
            <Zap className="h-3.5 w-3.5 text-[#FDE047]" />
            <span>{t("Nhanh như chớp")}</span>
          </div>
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold tabular-nums ${
              secondsLeft <= 20
                ? "timer-urgent animate-pulse bg-rose-600 text-white"
                : "text-amber-200"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{secondsLeft}s</span>
          </div>
          <span className="px-2 py-1 text-xs font-bold text-[#FDE047] tabular-nums">
            {t("Chuỗi")}: {streak}/{GOAL_STREAK}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden px-2 py-1 text-xs font-bold text-amber-200 sm:inline-flex tabular-nums">
            {t("Đỉnh")}: {peak}/{GOAL_STREAK}
          </span>
          <div className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-bold text-[#FDE047] tabular-nums">
            <Trophy className="h-3.5 w-3.5" />
            <span>{xp.toLocaleString("vi-VN")} XP</span>
          </div>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-amber-100 transition-colors hover:bg-white/10"
              title={soundEnabled ? t("Tắt âm thanh") : t("Bật âm thanh")}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-amber-200/50" />}
            </button>
          )}
        </div>
      </header>

      {/* Center Stage: Locked 16:9 Ramp Container */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-3 py-2">
        <div className="relative h-full max-h-[560px] w-auto max-w-full aspect-[16/9] overflow-hidden rounded-2xl border border-amber-300/25 shadow-2xl">
          <img
            src="/images/game-covers/lightning.jpg"
            alt=""
            className="h-full w-full object-cover"
          />

          {/* 11 Numbered Lights 0..10 */}
          {Array.from({ length: GOAL_STREAK + 1 }, (_, s) => {
            const pos = getRailPos(s);
            const lit = s <= streak && s > 0;
            const isCurrent = s === streak;
            return (
              <span
                key={s}
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                className={`absolute flex h-5 w-5 -translate-x-1/2 translate-y-2 items-center justify-center rounded-full border text-[10px] font-black tabular-nums transition-all sm:h-6 sm:w-6 ${
                  isCurrent
                    ? "scale-110 border-white bg-[#FDE047] text-[#260C16] shadow-[0_0_12px_rgba(253,224,71,0.9)]"
                    : lit
                      ? "border-amber-200 bg-amber-500 text-[#260C16]"
                      : "border-amber-200/35 bg-black/60 text-amber-100/75"
                }`}
              >
                {s}
              </span>
            );
          })}

          {/* Contestant Pod */}
          <div
            style={{
              left: `${podPos.x}%`,
              top: `${podPos.y}%`,
              transform: "translate(-50%, -84%) rotate(-20deg)",
            }}
            className={`pointer-events-none absolute w-[12%] min-w-[64px] max-w-[116px] pod-glide ${
              slidingDown ? "is-sliding-down" : ""
            }`}
          >
            <div className="absolute bottom-1 left-1/2 h-2.5 w-3/4 -translate-x-1/2 rounded-full bg-black/55 blur-[3px]" />
            <img
              src="/images/lightning-quiz/contestant-pod.svg"
              alt=""
              className="relative h-auto w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)]"
            />
          </div>
        </div>
      </div>

      {/* Bottom Compact Frosted Question Plaque */}
      {currentQ && (
        <div className="relative z-20 mx-auto w-full max-w-[920px] shrink-0 px-4 pb-3 sm:pb-4">
          <div className="rounded-2xl border border-amber-300/35 bg-[#260C16]/90 p-3.5 shadow-2xl backdrop-blur-md sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="font-serif text-xl font-extrabold text-[#FFFDF9] sm:text-2xl">
                  {currentQ.item.word}
                </h2>
                {currentQ.item.phonetic && (
                  <span className="font-mono text-xs text-amber-200/80">{currentQ.item.phonetic}</span>
                )}
                {statusText && (
                  <span className="text-xs font-bold text-[#FDE047]">{statusText}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSpeech(currentHead)}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-white/10 px-3 py-1 text-xs font-bold text-amber-100 hover:bg-white/20"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#FDE047]" />
                  {t("Nghe")}
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  disabled={flash !== null}
                  className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-amber-100 hover:bg-white/20"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  {t("Bỏ qua")}
                </button>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2 lg:grid-cols-4">
              {currentQ.options.map((opt, i) => {
                const isFlashed = flash?.idx === i;
                let cls =
                  "border-amber-300/30 bg-[#18060E]/85 text-amber-50 hover:border-amber-300 hover:bg-[#3A1022]";
                if (isFlashed && flash.ok) {
                  cls = "border-emerald-300 bg-emerald-600 text-white";
                } else if (isFlashed && !flash.ok) {
                  cls = "border-rose-400 bg-[#9F1239] text-white";
                }
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={flash !== null}
                    onClick={() => handleAnswer(i)}
                    className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all sm:text-sm ${cls}`}
                  >
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-black/35 text-[11px] font-extrabold text-[#FDE047]">
                      {i + 1}
                    </span>
                    <span className="line-clamp-2">{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Completion Modal */}
      {endState !== null && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-300/50 bg-gradient-to-b from-[#2E0F1E] to-[#170710] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-[#260C16] shadow-lg">
              <Zap className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-2xl font-extrabold">
              {endState === "won" ? t("Chinh phục đỉnh Nhanh như chớp!") : t("Hết giờ 120 giây!")}
            </h3>
            <p className="mt-1 text-sm text-amber-200/80">
              {t("Đỉnh cao nhất")}: {peak}/{GOAL_STREAK}
              {endState === "won" ? ` · ${t("Còn dư")} ${secondsLeft}s` : ""}
            </p>
            <div className="mt-4 rounded-2xl border border-amber-300/30 bg-black/35 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-200/80">{t("XP đạt được")}</p>
              <p className="mt-1 text-3xl font-extrabold text-[#FDE047] tabular-nums">
                {xp.toLocaleString("vi-VN")} XP
              </p>
            </div>
            <div className="mt-6 flex items-center justify-center gap-3">
              {onBackToSetup && (
                <button
                  type="button"
                  onClick={onBackToSetup}
                  className="rounded-xl border border-amber-200/30 bg-white/5 px-4 py-2.5 text-sm font-bold text-amber-100 hover:bg-white/15"
                >
                  {t("Chọn trò khác")}
                </button>
              )}
              <button
                type="button"
                onClick={() => startRound(wordPool)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-5 py-2.5 text-sm font-extrabold text-[#260C16] shadow-md"
              >
                <RotateCcw className="h-4 w-4" />
                {t("Chinh phục lại")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
