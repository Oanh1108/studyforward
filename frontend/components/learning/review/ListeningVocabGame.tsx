"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lightbulb,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { SpacedWordItem, analyzeWordStructure } from "@/lib/spacedRepetition";
import { shuffle } from "@/lib/shuffle";
import { useT } from "@/lib/i18n/useT";

function playDeckAudio(kind: "click" | "right" | "wrong") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === "click") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.04);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (kind === "right") {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t0 = now + i * 0.05;
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.09, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.17);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.18);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(100, now + 0.15);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }
    window.setTimeout(() => ctx.close().catch(() => {}), 380);
  } catch {
    /* ignore audio errors */
  }
}

export function ListeningVocabGame({
  wordPool,
  soundEnabled,
  onToggleSound,
  onBackToSetup,
  onWordAnswered,
  onGameComplete,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onToggleSound?: () => void;
  onSpeech?: (word: string) => void;
  onBackToSetup?: () => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onGameComplete?: () => void;
}) {
  const t = useT();
  const [queue, setQueue] = useState<SpacedWordItem[]>(() => shuffle(wordPool));
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Record<number, boolean>>({});
  const [userInput, setUserInput] = useState("");
  const [status, setStatus] = useState<"idle" | "right" | "wrong" | "revealed">("idle");
  const [speechSpeed, setSpeechSpeed] = useState<0.8 | 1.0>(1.0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [revealedLetters, setRevealedLetters] = useState(0);
  const [finished, setFinished] = useState(false);
  const [shaking, setShaking] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const currentItem = queue[index];
  const structure = useMemo(
    () => (currentItem ? analyzeWordStructure(currentItem.word) : null),
    [currentItem],
  );
  const targetWord = structure ? structure.headword.trim() : "";

  const playAudio = useCallback(
    (rawWord: string, rate: number) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const clean = analyzeWordStructure(rawWord).cleanForSpeech;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = "en-US";
      u.rate = rate;
      setIsPlaying(true);
      u.onend = () => setIsPlaying(false);
      u.onerror = () => setIsPlaying(false);
      window.speechSynthesis.speak(u);
      // Safety fallback in case browser speechSynthesis misses onend
      window.setTimeout(() => setIsPlaying(false), 2600);
    },
    [],
  );

  // Auto-play when moving to a word
  useEffect(() => {
    if (!currentItem || finished) return;
    setUserInput("");
    setStatus("idle");
    setRevealedLetters(0);
    const tid = window.setTimeout(() => {
      playAudio(currentItem.word, speechSpeed);
      inputRef.current?.focus();
    }, 180);
    return () => window.clearTimeout(tid);
  }, [index, currentItem, finished, speechSpeed, playAudio]);

  const handleNext = useCallback(() => {
    if (index + 1 >= queue.length) {
      setFinished(true);
      onGameComplete?.();
    } else {
      setIndex((i) => i + 1);
    }
  }, [index, queue.length, onGameComplete]);

  const handlePrev = () => {
    if (index > 0) setIndex((i) => i - 1);
  };

  const handleCheck = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentItem || !targetWord) return;
    if (status === "right" || status === "revealed") {
      handleNext();
      return;
    }
    const cleanInput = userInput.trim().toLowerCase();
    if (!cleanInput) return;

    const cleanTarget = targetWord.toLowerCase();
    if (cleanInput === cleanTarget) {
      if (soundEnabled) playDeckAudio("right");
      setStatus("right");
      if (results[index] === undefined) {
        setResults((r) => ({ ...r, [index]: true }));
        onWordAnswered?.(currentItem, true);
      }
    } else {
      if (soundEnabled) playDeckAudio("wrong");
      setStatus("wrong");
      setShaking(true);
      window.setTimeout(() => setShaking(false), 320);
      if (results[index] === undefined) {
        setResults((r) => ({ ...r, [index]: false }));
        onWordAnswered?.(currentItem, false);
      }
    }
  };

  const handleReveal = () => {
    if (!currentItem || status === "right") return;
    if (soundEnabled) playDeckAudio("click");
    setStatus("revealed");
    setUserInput(targetWord);
    if (results[index] === undefined) {
      setResults((r) => ({ ...r, [index]: false }));
      onWordAnswered?.(currentItem, false);
    }
  };

  const openLetterHint = () => {
    if (!targetWord) return;
    if (soundEnabled) playDeckAudio("click");
    setRevealedLetters((n) => Math.min(targetWord.length, n + 1));
    inputRef.current?.focus();
  };

  // Global keyboard shortcuts: standalone Control or Tab replays audio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || !currentItem) return;
      if (e.key === "Tab" || (e.key === "Control" && !e.repeat)) {
        e.preventDefault();
        if (soundEnabled) playDeckAudio("click");
        playAudio(currentItem.word, speechSpeed);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finished, currentItem, soundEnabled, playAudio, speechSpeed]);

  const startNewRound = () => {
    setQueue(shuffle(wordPool));
    setIndex(0);
    setResults({});
    setFinished(false);
  };

  const rightTotal = Object.values(results).filter(Boolean).length;
  const accuracy = queue.length ? Math.round((rightTotal / queue.length) * 100) : 0;
  const progressPct = queue.length ? ((index + (status === "right" ? 1 : 0)) / queue.length) * 100 : 0;
  const ipaShown = currentItem?.phonetic?.trim() || structure?.phonetic;
  const posShown = structure?.posTags.join(", ");

  return (
    <div
      className="relative flex h-dvh w-screen flex-col overflow-hidden"
      style={{
        background:
          "radial-gradient(50% 45% at 12% 10%, rgba(255, 248, 235, 0.55), transparent 65%), linear-gradient(155deg, #EFE7DD 0%, #E4D8C9 52%, #D6C5B3 100%)",
      }}
    >
      {/* 1. Single Compact HUD */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label={t("Quay lại")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#261B1D] transition-colors hover:bg-black/5"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="text-sm font-extrabold text-[#261B1D] sm:text-base">{t("Nghe và gõ")}</h1>
        </div>

        {/* Center Nav + Progress Pill */}
        <div className="flex items-center gap-2.5 rounded-full border border-[#D6C6B6] bg-white/80 px-3 py-1 text-xs font-extrabold text-[#261B1D] shadow-xs backdrop-blur-sm sm:gap-3.5 sm:px-4">
          <button
            type="button"
            disabled={index === 0}
            onClick={handlePrev}
            aria-label={t("Từ trước")}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full hover:bg-[#EFE7DD] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="tabular-nums">
            {t("Từ")} {index + 1}/{queue.length}
          </span>
          <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-[#E8DDD1] sm:block">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, progressPct)}%`,
                background: "linear-gradient(90deg, #9F1239, #D97706)",
              }}
            />
          </div>
          <button
            type="button"
            onClick={handleNext}
            aria-label={t("Từ kế tiếp")}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full hover:bg-[#EFE7DD]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Right Chip + Sound */}
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1 text-xs font-extrabold tabular-nums text-emerald-700">
            {rightTotal} {t("đúng")}
          </span>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={t("Bật/tắt âm thanh")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#D6C6B6] bg-white/80 text-[#261B1D] hover:bg-white"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          )}
        </div>
      </header>

      {/* Main 2-Column Workspace */}
      {currentItem && (
        <main className="mx-auto flex min-h-0 w-full max-w-[1080px] flex-1 items-center px-4 pb-5 pt-1 sm:px-6">
          <div className="grid w-full grid-cols-1 items-stretch gap-5 sm:grid-cols-2 md:gap-6">
            {/* 2. LEFT COLUMN — ANALOG HI-FI CASSETTE DECK */}
            <section
              aria-label={t("Đài phát băng")}
              className="relative flex flex-col justify-between rounded-[24px] border border-[#FFE8C8]/16 p-4 sm:p-5"
              style={{
                background: "linear-gradient(180deg, #3C2B2F 0%, #2A1D20 55%, #1D1416 100%)",
                boxShadow: "0 10px 0 #140D0F, 0 22px 44px rgba(20, 13, 15, 0.42)",
              }}
            >
              {/* 4 Metal Corner Screws */}
              {["left-3 top-3", "right-3 top-3", "left-3 bottom-3", "right-3 bottom-3"].map((pos) => (
                <span
                  key={pos}
                  aria-hidden="true"
                  className={`pointer-events-none absolute ${pos} h-2 w-2 rounded-full border border-white/15 bg-white/10`}
                />
              ))}

              {/* Top Status Bar: LED + Model Name + 8-bar VU Meter */}
              <div className="flex items-center justify-between gap-3 px-2 pt-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full transition-all ${
                      isPlaying
                        ? "bg-emerald-400 shadow-[0_0_10px_#34d399]"
                        : "bg-amber-400/75"
                    }`}
                  />
                  <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#FAF5F0]/75">
                    SF-DECK 2027 · HI-FI DICTATION
                  </span>
                </div>

                {/* 8-bar VU Meter */}
                <div className="flex h-4 items-end gap-1" aria-hidden="true">
                  {[45, 75, 55, 95, 70, 85, 50, 65].map((pct, i) => (
                    <span
                      key={i}
                      style={{ height: isPlaying ? `${pct}%` : "22%" }}
                      className={`w-1 rounded-full transition-all duration-150 ${
                        i >= 6 ? "bg-[#FB7185]" : "bg-[#FBBF24]"
                      } ${isPlaying ? "animate-pulse" : "opacity-45"}`}
                    />
                  ))}
                </div>
              </div>

              {/* Recessed Cassette Window */}
              <button
                type="button"
                onClick={() => {
                  if (soundEnabled) playDeckAudio("click");
                  playAudio(currentItem.word, speechSpeed);
                }}
                aria-label={t("Phát lại băng cassette")}
                className="group my-4 cursor-pointer rounded-2xl border border-white/10 bg-[#140D0F] p-3 text-left shadow-[inset_0_4px_12px_rgba(0,0,0,0.75)] transition-transform active:scale-[0.99]"
              >
                {/* Classic Cream Cassette Shell */}
                <div
                  className="overflow-hidden rounded-xl border border-[#C9B398]"
                  style={{ background: "linear-gradient(180deg, #F9F2E7 0%, #E0D0BA 100%)" }}
                >
                  {/* Burgundy Label Stripe */}
                  <div className="flex items-center justify-between bg-[#9F1239] px-3 py-1.5 text-[10px] font-extrabold tracking-wider text-[#FFF7ED]">
                    <span>SIDE A · VOCAB</span>
                    <span className="font-mono tabular-nums">
                      TRACK {String(index + 1).padStart(2, "0")} / {String(queue.length).padStart(2, "0")}
                    </span>
                  </div>

                  {/* Dark Reel Window */}
                  <div className="mx-3 my-2.5 rounded-lg bg-[#1A1214] px-4 py-3 shadow-inner">
                    <div className="flex items-center justify-between gap-4">
                      {/* Left Reel */}
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-full border-4 border-[#E8DDD1] bg-[#2D1F22] ${
                          isPlaying ? "animate-spin" : ""
                        }`}
                        style={{ animationDuration: speechSpeed === 0.8 ? "2.4s" : "1.7s" }}
                      >
                        <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                      </div>

                      {/* Tape Center Status */}
                      <div className="flex flex-1 flex-col items-center gap-1">
                        <span className="font-mono text-[10px] font-bold tracking-widest text-[#FDE68A]">
                          {isPlaying ? "PLAYING" : "READY"}
                        </span>
                        <div className="h-1.5 w-full rounded-full bg-[#090607]" />
                        <span className="font-mono text-[9px] font-semibold text-[#FAF5F0]/55">
                          SPEED {speechSpeed.toFixed(1)}×
                        </span>
                      </div>

                      {/* Right Reel */}
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-full border-4 border-[#E8DDD1] bg-[#2D1F22] ${
                          isPlaying ? "animate-spin" : ""
                        }`}
                        style={{ animationDuration: speechSpeed === 0.8 ? "2.4s" : "1.7s" }}
                      >
                        <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                      </div>
                    </div>
                  </div>
                </div>
              </button>

              {/* Physical Bottom Controls */}
              <div className="flex items-center justify-between gap-2.5 px-1 pb-1">
                {/* Speed Switch Groove */}
                <div className="inline-flex rounded-xl bg-[#140D0F] p-1 shadow-inner">
                  {([0.8, 1.0] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => {
                        if (soundEnabled) playDeckAudio("click");
                        setSpeechSpeed(sp);
                      }}
                      className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-mono text-xs font-extrabold transition-all ${
                        speechSpeed === sp
                          ? "bg-gradient-to-b from-[#F3E6D6] to-[#DFD0BD] text-[#2A1D20] shadow-xs"
                          : "text-[#FAF5F0]/60 hover:text-white"
                      }`}
                    >
                      {sp.toFixed(1)}×
                    </button>
                  ))}
                </div>

                {/* Big 3D Burgundy Replay Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (soundEnabled) playDeckAudio("click");
                    playAudio(currentItem.word, speechSpeed);
                  }}
                  style={{
                    background: "linear-gradient(180deg, #BE123C 0%, #9F1239 60%, #7F1130 100%)",
                    boxShadow: isPlaying ? "0 1px 0 #4F091C" : "0 5px 0 #4F091C",
                    transform: isPlaying ? "translateY(4px)" : "translateY(0)",
                  }}
                  className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold text-white transition-all active:translate-y-1"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>{t("Phát lại")}</span>
                  <kbd className="hidden rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                    Ctrl
                  </kbd>
                </button>

                {/* Minimal Reveal Button */}
                <button
                  type="button"
                  onClick={handleReveal}
                  disabled={status === "right" || status === "revealed"}
                  title={t("Xem đáp án")}
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/25 px-3 text-xs font-bold text-[#FAF5F0]/80 hover:bg-black/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Eye className="h-4 w-4" />
                  <span className="hidden lg:inline">{t("Xem đáp án")}</span>
                </button>
              </div>
            </section>

            {/* 3. RIGHT COLUMN — RULED CREAM PAPER SHEET */}
            <section
              aria-label={t("Phiếu gõ đáp án")}
              className={`relative flex h-full flex-col justify-between rounded-[24px] border border-[#D7C5B2] p-5 sm:p-6 ${
                shaking ? "-translate-x-1" : ""
              } transition-transform duration-75`}
              style={{
                background:
                  "repeating-linear-gradient(transparent, transparent 31px, rgba(159, 18, 57, 0.05) 32px), linear-gradient(180deg, #FFFDF9 0%, #F8F0E6 100%)",
                boxShadow: "0 3px 0 #CBB59F, 0 18px 36px rgba(38, 27, 29, 0.12)",
              }}
            >
              {/* Correct Stamp inside card */}
              {status === "right" && (
                <div className="pointer-events-none absolute right-6 top-5 rotate-6 rounded-xl border-2 border-emerald-600 bg-emerald-50/95 px-3 py-1 text-xs font-black tracking-wider text-emerald-700 shadow-xs">
                  {t("CHÍNH XÁC")} ✓
                </div>
              )}

              {/* Top Meaning + Letter Hint */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[#9F1239]/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                    {t("NGHĨA TIẾNG VIỆT")}
                  </span>
                  {posShown && (
                    <span className="text-xs italic text-[#6E5D57]">{posShown}</span>
                  )}
                </div>

                <p className="pr-20 text-2xl font-extrabold leading-snug text-[#261B1D] sm:text-3xl">
                  {currentItem.meaning}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={openLetterHint}
                    disabled={status === "right" || revealedLetters >= targetWord.length}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5D5C5] bg-white px-3 py-1 text-xs font-bold text-[#7A1B2E] transition-colors hover:border-[#D97706] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-[#D97706]" />
                    {t("Gợi ý chữ cái")}
                  </button>

                  {revealedLetters > 0 && (
                    <span className="rounded-full bg-[#F3EAE3] px-3 py-1 font-mono text-xs font-extrabold tracking-widest text-[#8C2332]">
                      {targetWord
                        .split("")
                        .map((c, i) => (i < revealedLetters || c === " " ? c : "_"))
                        .join(" ")}
                    </span>
                  )}
                </div>
              </div>

              {/* Bottom Form */}
              <form onSubmit={handleCheck} className="mt-5 space-y-3">
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    ref={inputRef}
                    type="text"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    readOnly={status === "right" || status === "revealed"}
                    placeholder={t("Nghe và gõ lại từ tiếng Anh...")}
                    className="h-12 flex-1 rounded-xl border border-[#D9C7B5] bg-white px-4 font-mono text-base font-bold text-[#261B1D] outline-none transition-colors focus:border-[#9F1239] focus:ring-2 focus:ring-[#9F1239]/15"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9F1239] px-5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#7A1B2E]"
                  >
                    <span>
                      {status === "right" || status === "revealed"
                        ? t("Từ kế tiếp")
                        : t("Kiểm tra")}
                    </span>
                    <kbd className="hidden rounded bg-black/20 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                      Enter
                    </kbd>
                  </button>
                </div>

                {/* Inline Feedback */}
                {status === "wrong" && (
                  <p className="text-xs font-semibold text-[#9F1239]">
                    {t("Chưa khớp — bấm Ctrl để nghe lại hoặc mở gợi ý chữ cái.")}
                  </p>
                )}

                {(status === "right" || status === "revealed") && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5D5C5] bg-white/85 px-3.5 py-2 text-xs">
                    <span className="font-mono text-sm font-extrabold text-[#1F1215]">
                      {targetWord}
                      {ipaShown && (
                        <span className="ml-2 font-normal text-[#6E5D57]">{ipaShown}</span>
                      )}
                    </span>
                  </div>
                )}

                {status !== "right" && status !== "revealed" && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleReveal}
                      className="cursor-pointer text-xs font-semibold text-[#6E5D57] underline-offset-2 hover:text-[#9F1239] hover:underline"
                    >
                      {t("Bỏ qua, xem đáp án")}
                    </button>
                  </div>
                )}
              </form>
            </section>
          </div>
        </main>
      )}

      {/* Completion Modal */}
      {finished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#D7C5B2] bg-[#FAF5F0] shadow-2xl">
            <div className="border-b border-[#E6D6C8] bg-gradient-to-br from-[#F3EAE3] via-[#FAF5F0] to-amber-50/70 px-6 py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-white shadow-md">
                <Trophy className="h-7 w-7 text-[#FDE68A]" />
              </div>
              <h2 className="mt-3 text-2xl font-extrabold text-[#261B1D]">
                {rightTotal === queue.length ? t("Trọn vẹn!") : t("Làm tốt lắm!")}
              </h2>
              <p className="mt-1 text-sm text-[#6E5D57]">
                {t("Hoàn thành vòng nghe & gõ chính tả")}
              </p>
            </div>

            <div className="space-y-4 p-6">
              <dl className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3.5">
                  <dt className="text-[11px] font-bold uppercase text-[#6E5D57]">{t("Gõ đúng")}</dt>
                  <dd className="mt-0.5 text-2xl font-black tabular-nums text-emerald-700">
                    {rightTotal}/{queue.length}
                  </dd>
                </div>
                <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3.5">
                  <dt className="text-[11px] font-bold uppercase text-[#6E5D57]">{t("Chính xác")}</dt>
                  <dd className="mt-0.5 text-2xl font-black tabular-nums text-[#8C2332]">{accuracy}%</dd>
                </div>
              </dl>

              {rightTotal === queue.length && (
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
                    className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border border-[#D7C5B2] bg-white px-4 text-sm font-bold text-[#261B1D] hover:bg-[#F3EAE3]"
                  >
                    {t("Chọn trò khác")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={startNewRound}
                  className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9F1239] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#7A1B2E]"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t("Nghe lại vòng mới")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
