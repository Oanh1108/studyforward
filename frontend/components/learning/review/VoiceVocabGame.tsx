"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Flame,
  Lock,
  LockOpen,
  Mic,
  RotateCcw,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { useT } from "@/lib/i18n/useT";
import { shuffle } from "@/lib/shuffle";
import { wordAndSynonyms } from "@/lib/vocabulary/games";

type SpeechRecognitionAlternativeLike = {
  transcript: string;
  confidence?: number;
};

type SpeechRecognitionResultLike = {
  0: SpeechRecognitionAlternativeLike;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
};

type SpeechRecognitionEventLike = {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
};

type SpeechRecognitionErrorEventLike = {
  error: string;
};

type SpeechRecognitionInstance = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

type DustParticle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
};

function playVaultSfx(type: "ping" | "unlock" | "wrong", enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === "ping") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === "unlock") {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + idx * 0.075);
        gain.gain.setValueAtTime(0.001, now + idx * 0.075);
        gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.075 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.075);
        osc.stop(now + idx * 0.075 + 0.36);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

function normalizeSpoken(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesVaultWord(transcripts: string[], item: SpacedWordItem): boolean {
  const { head, synonyms } = wordAndSynonyms(item);
  const targets = [head, ...synonyms].map(normalizeSpoken).filter(Boolean);
  return transcripts.some((raw) => {
    const clean = normalizeSpoken(raw);
    if (!clean) return false;
    return targets.some(
      (target) => clean === target || clean.includes(target) || (clean.length >= 3 && target.includes(clean)),
    );
  });
}

export function VoiceVocabGame({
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
  const [deck, setDeck] = useState<SpacedWordItem[]>([]);
  const [index, setIndex] = useState(0);
  const [openedFlags, setOpenedFlags] = useState<boolean[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isDoorOpen, setIsDoorOpen] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [statusKind, setStatusKind] = useState<"idle" | "listening" | "unlocked" | "wrong" | "error">("idle");
  const [transcriptText, setTranscriptText] = useState("");
  const [errorText, setErrorText] = useState("");
  const [finished, setFinished] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const isDoorOpenRef = useRef(false);

  useEffect(() => {
    isDoorOpenRef.current = isDoorOpen;
  }, [isDoorOpen]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const startRound = useCallback(
    (pool: SpacedWordItem[]) => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      stopListening();
      const shuffled = shuffle(pool);
      setDeck(shuffled);
      setOpenedFlags(shuffled.map(() => false));
      setIndex(0);
      setIsDoorOpen(false);
      setScore(0);
      setStreak(0);
      setMaxStreak(0);
      setStatusKind("idle");
      setTranscriptText("");
      setErrorText("");
      setFinished(false);
    },
    [stopListening],
  );

  useEffect(() => {
    startRound(wordPool);
    return () => {
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
      stopListening();
    };
  }, [wordPool, startRound, stopListening]);

  const currentItem = deck[index];
  const targetHead = useMemo(() => (currentItem ? wordAndSynonyms(currentItem).head : ""), [currentItem]);

  // Golden dust particles canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const particles: DustParticle[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    for (let i = 0; i < 48; i++) {
      particles.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 1.2 + Math.random() * 2.4,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -(0.22 + Math.random() * 0.45),
        alpha: 0.22 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const tick = (time: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      const speedMult = isDoorOpenRef.current ? 3.2 : 1;

      for (const p of particles) {
        p.x += p.vx + Math.sin(time * 0.001 + p.phase) * 0.18;
        p.y += p.vy * speedMult;
        if (p.y < -12) {
          p.y = h + 12;
          p.x = Math.random() * w;
        }
        if (p.x < -12) p.x = w + 12;
        if (p.x > w + 12) p.x = -12;

        const twinkle = 0.65 + 0.35 * Math.sin(time * 0.0025 + p.phase);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(253, 230, 138, ${(p.alpha * twinkle).toFixed(3)})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const advanceToNext = useCallback(
    (currentIdx: number) => {
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
      if (currentIdx + 1 >= deck.length) {
        setFinished(true);
        onGameComplete?.();
      } else {
        setIndex(currentIdx + 1);
        setIsDoorOpen(false);
        setStatusKind("idle");
        setTranscriptText("");
        setErrorText("");
      }
    },
    [deck.length, onGameComplete],
  );

  const handleUnlockSuccess = useCallback(
    (spokenLabel: string) => {
      if (!currentItem || isDoorOpen) return;
      stopListening();
      setIsDoorOpen(true);
      setStatusKind("unlocked");
      setTranscriptText(spokenLabel);
      setErrorText("");
      playVaultSfx("unlock", soundEnabled);

      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
      setScore((s) => s + 100 + nextStreak * 20);
      setOpenedFlags((prev) => {
        const next = [...prev];
        next[index] = true;
        return next;
      });
      onWordAnswered?.(currentItem, true);

      advanceTimerRef.current = window.setTimeout(() => {
        advanceToNext(index);
      }, 1550);
    },
    [advanceToNext, currentItem, index, isDoorOpen, onWordAnswered, soundEnabled, stopListening, streak],
  );

  const handleSpeakClick = useCallback(() => {
    if (!currentItem || isDoorOpen || finished) return;
    if (isListening) {
      stopListening();
      setStatusKind("idle");
      return;
    }

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: SpeechRecognitionCtor }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setStatusKind("error");
      setErrorText(t("Trình duyệt chưa hỗ trợ nhận diện giọng nói. Hãy dùng Chrome/Edge hoặc bấm \"Thử nói đúng\"."));
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = "en-US";
      rec.interimResults = false;
      rec.maxAlternatives = 3;
      rec.continuous = false;

      rec.onstart = () => {
        setIsListening(true);
        setStatusKind("listening");
        setTranscriptText("");
        setErrorText("");
        playVaultSfx("ping", soundEnabled);
      };

      rec.onresult = (event) => {
        const alts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          for (let j = 0; j < res.length; j++) {
            if (res[j]?.transcript) alts.push(res[j].transcript);
          }
        }
        const bestTranscript = alts[0]?.trim() || "";
        if (matchesVaultWord(alts, currentItem)) {
          handleUnlockSuccess(bestTranscript || targetHead);
        } else {
          setIsListening(false);
          setStatusKind("wrong");
          setTranscriptText(bestTranscript);
          setStreak(0);
          playVaultSfx("wrong", soundEnabled);
        }
      };

      rec.onerror = (event) => {
        setIsListening(false);
        setStatusKind("error");
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setErrorText(t("Chưa có quyền micro. Vui lòng cho phép truy cập micro trong trình duyệt."));
        } else if (event.error === "no-speech") {
          setErrorText(t("Chưa nghe rõ giọng nói. Hãy bấm micro và đọc to hơn nhé."));
        } else {
          setErrorText(t("Không thể thu âm lúc này. Thử lại hoặc dùng nút \"Thử nói đúng\"."));
        }
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
      setStatusKind("error");
      setErrorText(t("Không thể khởi động micro. Thử lại hoặc dùng nút \"Thử nói đúng\"."));
    }
  }, [currentItem, finished, handleUnlockSuccess, isDoorOpen, isListening, soundEnabled, stopListening, t, targetHead]);

  const handleSkip = useCallback(() => {
    if (!currentItem || isDoorOpen || finished) return;
    stopListening();
    setStreak(0);
    onWordAnswered?.(currentItem, false);
    advanceToNext(index);
  }, [advanceToNext, currentItem, finished, index, isDoorOpen, onWordAnswered, stopListening]);

  if (!currentItem && !finished) {
    return null;
  }

  const openedCount = openedFlags.filter(Boolean).length;

  return (
    <div className="relative h-dvh w-screen overflow-hidden select-none bg-[#1B070C]">
      <style>{`
        @keyframes vaultSpinSlow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes vaultPulseRing {
          0% { transform: scale(0.95); opacity: 0.75; }
          100% { transform: scale(1.65); opacity: 0; }
        }
        @keyframes vaultEqBar {
          0%, 100% { transform: scaleY(0.32); }
          50% { transform: scaleY(1); }
        }
      `}</style>

      {/* z-0: Radiant golden vault interior backdrop */}
      <div
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-700"
        style={{
          opacity: isDoorOpen ? 1 : 0,
          background:
            "radial-gradient(circle at center, #fff7d6 0%, #fde68a 24%, #d97706 58%, #3b1d0c 100%)",
        }}
      />

      {/* z-1: Symmetrical Split Double Doors */}
      <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
        <img
          src="/images/speak-unlock/vault-door.svg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{
            clipPath: "inset(0 50% 0 0)",
            transform: isDoorOpen ? "translateX(-22%) scale(1.03)" : "translateX(0) scale(1)",
            transition: "transform 0.95s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
        <img
          src="/images/speak-unlock/vault-door.svg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{
            clipPath: "inset(0 0 0 50%)",
            transform: isDoorOpen ? "translateX(22%) scale(1.03)" : "translateX(0) scale(1)",
            transition: "transform 0.95s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(16,4,8,0.45) 0%, rgba(16,4,8,0.08) 38%, rgba(16,4,8,0.52) 100%)",
          }}
        />
      </div>

      {/* z-1: Golden dust particles */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-[1] h-full w-full" />

      {/* z-20: Top Frosted HUD */}
      <header className="relative z-20 flex h-14 items-center justify-between border-b border-amber-300/20 bg-[#1B070C]/70 px-4 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3">
          {onBackToSetup && (
            <button
              type="button"
              onClick={() => {
                stopListening();
                onBackToSetup();
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200/25 bg-black/25 text-amber-100 transition-colors hover:bg-black/45"
              title={t("Quay lại")}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-[#9F1239] px-3 py-1 text-xs font-bold text-amber-50 shadow-sm">
            {isDoorOpen ? <LockOpen className="h-3.5 w-3.5 text-amber-300" /> : <Lock className="h-3.5 w-3.5 text-amber-200" />}
            <span className="tabular-nums">
              {t("Từ")} {Math.min(index + 1, deck.length)}/{deck.length}
            </span>
          </div>
          <div className="hidden items-center gap-1.5 sm:flex">
            {deck.map((w, i) => {
              const isOpened = openedFlags[i];
              const isCurrent = i === index && !finished;
              return (
                <span
                  key={`${w.id}-${i}`}
                  className={`h-2 w-2 rounded-full transition-all ${
                    isOpened
                      ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]"
                      : isCurrent
                        ? "scale-125 bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.9)]"
                        : "bg-white/25"
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/25 bg-black/30 px-3 py-1 text-xs font-bold text-amber-200">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <span className="tabular-nums">{streak}</span>
          </div>
          <div className="inline-flex items-center gap-1 rounded-full border border-amber-300/25 bg-black/30 px-3 py-1 text-xs font-bold text-amber-100 tabular-nums">
            <span>{score}</span>
            <span className="text-amber-300/90">{t("điểm")}</span>
          </div>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200/25 bg-black/25 text-amber-100 transition-colors hover:bg-black/45"
              title={soundEnabled ? t("Tắt âm thanh") : t("Bật âm thanh")}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-amber-200/60" />}
            </button>
          )}
        </div>
      </header>

      {/* z-10: Center Voice Lock over Bronze Medallion */}
      {!finished && (
        <div className="pointer-events-none absolute inset-x-0 top-[42%] z-10 flex -translate-y-1/2 flex-col items-center justify-center">
          <div className="relative flex items-center justify-center">
            {/* Rotating SVG Rune Ring */}
            <svg
              viewBox="0 0 220 220"
              className={`h-44 w-44 sm:h-52 sm:w-52 transition-all duration-500 ${
                isListening || isDoorOpen ? "drop-shadow-[0_0_18px_rgba(251,191,36,0.75)]" : "opacity-80"
              }`}
              style={{
                animation: `vaultSpinSlow ${isListening || isDoorOpen ? "4.5s" : "28s"} linear infinite`,
              }}
            >
              <circle
                cx="110"
                cy="110"
                r="100"
                fill="none"
                stroke={isDoorOpen ? "#6EE7B7" : "#FBBF24"}
                strokeWidth="1.8"
                strokeDasharray="8 6"
                opacity="0.75"
              />
              <circle
                cx="110"
                cy="110"
                r="84"
                fill="none"
                stroke={isDoorOpen ? "#A7F3D0" : "#FDE68A"}
                strokeWidth="1.2"
                strokeDasharray="3 9"
                opacity="0.6"
              />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <circle
                  key={deg}
                  cx={110 + 92 * Math.cos((deg * Math.PI) / 180)}
                  cy={110 + 92 * Math.sin((deg * Math.PI) / 180)}
                  r="3"
                  fill={isDoorOpen ? "#6EE7B7" : "#FCD34D"}
                />
              ))}
            </svg>

            {/* Pulse soundwaves while listening */}
            {isListening && (
              <>
                <span
                  className="absolute h-28 w-28 rounded-full border-2 border-amber-300/70"
                  style={{ animation: "vaultPulseRing 1.5s cubic-bezier(0.2, 0.8, 0.4, 1) infinite" }}
                />
                <span
                  className="absolute h-28 w-28 rounded-full border-2 border-amber-200/60"
                  style={{ animation: "vaultPulseRing 1.5s cubic-bezier(0.2, 0.8, 0.4, 1) 0.75s infinite" }}
                />
              </>
            )}

            {/* 3D Spherical Mic Button */}
            <button
              type="button"
              onClick={handleSpeakClick}
              disabled={isDoorOpen}
              className={`pointer-events-auto relative flex h-24 w-24 flex-col items-center justify-center rounded-full border-[3px] border-[#fbbf24] text-white transition-all duration-300 sm:h-28 sm:w-28 ${
                isDoorOpen
                  ? "scale-105 bg-gradient-to-b from-emerald-500 to-emerald-700 shadow-[0_0_32px_rgba(16,185,129,0.85),inset_0_2px_6px_rgba(255,255,255,0.4)]"
                  : isListening
                    ? "scale-105 bg-gradient-to-b from-amber-400 via-amber-500 to-amber-700 shadow-[0_0_32px_rgba(251,191,36,0.9),inset_0_2px_6px_rgba(255,255,255,0.45)]"
                    : "bg-gradient-to-b from-[#BE123C] via-[#9F1239] to-[#700B26] shadow-[0_10px_25px_rgba(0,0,0,0.55),inset_0_2px_6px_rgba(255,255,255,0.28)] hover:scale-105 active:scale-95"
              }`}
            >
              {isDoorOpen ? (
                <>
                  <LockOpen className="h-8 w-8 sm:h-9 sm:w-9" />
                  <span className="mt-1 text-xs font-extrabold tracking-wide">{t("Mở!")}</span>
                </>
              ) : isListening ? (
                <>
                  <Mic className="h-8 w-8 animate-pulse sm:h-9 sm:w-9" />
                  <span className="mt-1 text-xs font-extrabold tracking-wide">{t("Nghe…")}</span>
                </>
              ) : (
                <>
                  <Mic className="h-8 w-8 sm:h-9 sm:w-9" />
                  <span className="mt-1 text-xs font-extrabold tracking-wide">{t("Nói")}</span>
                </>
              )}
            </button>
          </div>

          {/* 7-bar Equalizer while listening */}
          {isListening && (
            <div className="mt-3 flex h-6 items-center gap-1.5">
              {[0, 0.14, 0.28, 0.08, 0.22, 0.36, 0.12].map((delay, i) => (
                <span
                  key={i}
                  className="h-5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.8)]"
                  style={{
                    animation: `vaultEqBar 0.7s ease-in-out ${delay}s infinite`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Unlock Banner */}
          {isDoorOpen && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/60 bg-emerald-950/85 px-4 py-1.5 text-sm font-bold text-emerald-100 shadow-lg backdrop-blur-md">
              <span>🔓</span>
              <span>
                {t("Đã mở khóa")}: &ldquo;{targetHead}&rdquo;!
              </span>
            </div>
          )}
        </div>
      )}

      {/* z-20: Bottom Cream Paper Word Card with 4 Brass Corner Rivets */}
      {!finished && currentItem && (
        <div className="absolute inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-6">
          <div className="relative w-full max-w-[660px] rounded-2xl border-2 border-[#c9a675] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] px-5 py-4 shadow-[0_20px_50px_rgba(12,3,6,0.65)] sm:px-7 sm:py-5">
            {/* 4 Brass Corner Rivets */}
            <span className="absolute left-2.5 top-2.5 h-2.5 w-2.5 rounded-full border border-[#78350F]/40 bg-gradient-to-br from-[#FEF3C7] to-[#B45309] shadow-sm" />
            <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full border border-[#78350F]/40 bg-gradient-to-br from-[#FEF3C7] to-[#B45309] shadow-sm" />
            <span className="absolute bottom-2.5 left-2.5 h-2.5 w-2.5 rounded-full border border-[#78350F]/40 bg-gradient-to-br from-[#FEF3C7] to-[#B45309] shadow-sm" />
            <span className="absolute bottom-2.5 right-2.5 h-2.5 w-2.5 rounded-full border border-[#78350F]/40 bg-gradient-to-br from-[#FEF3C7] to-[#B45309] shadow-sm" />

            <div className="flex flex-col items-center text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9F1239]/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                <Sparkles className="h-3 w-3" />
                {t("ĐỌC TO TỪ TIẾNG ANH TƯƠNG ỨNG")}
              </span>

              <h2 className="mt-2.5 text-2xl font-extrabold text-[#2A1519] sm:text-3xl">{currentItem.meaning}</h2>
              {currentItem.phonetic && (
                <p className="mt-1 font-mono text-sm font-medium text-[#7A5C58]">{currentItem.phonetic}</p>
              )}

              {/* Status / Transcript Pill */}
              <div className="mt-3 min-h-[30px]">
                {statusKind === "idle" && (
                  <span className="inline-flex items-center rounded-full border border-stone-200 bg-white/80 px-3.5 py-1 text-xs font-medium text-stone-600">
                    {t("Bấm nút Micro trên cửa để đọc từ tiếng Anh")}
                  </span>
                )}
                {statusKind === "listening" && (
                  <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1 text-xs font-semibold text-amber-800">
                    {t("Đang lắng nghe giọng nói của bạn...")}
                  </span>
                )}
                {statusKind === "unlocked" && (
                  <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700">
                    {t("Chính xác")}: &ldquo;{transcriptText}&rdquo;
                  </span>
                )}
                {statusKind === "wrong" && (
                  <span className="inline-flex items-center rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1 text-xs font-semibold text-[#9F1239]">
                    {t("Nghe được")}: &ldquo;{transcriptText || "..."}&rdquo; · {t("Thử đọc lại nhé!")}
                  </span>
                )}
                {statusKind === "error" && (
                  <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1 text-xs font-medium text-[#9F1239]">
                    {errorText}
                  </span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onSpeech(targetHead)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C2A8] bg-white px-3.5 py-2 text-xs font-bold text-[#580C20] shadow-sm transition-colors hover:bg-amber-50"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#9F1239]" />
                  {t("Nghe phát âm mẫu")}
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  disabled={isDoorOpen}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-100/80 px-3.5 py-2 text-xs font-semibold text-stone-600 transition-colors hover:bg-stone-200/80 disabled:opacity-50"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  {t("Bỏ qua")}
                </button>
                <button
                  type="button"
                  onClick={() => handleUnlockSuccess(targetHead)}
                  disabled={isDoorOpen}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-50"
                >
                  {t("Thử nói đúng")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Completion Modal */}
      {finished && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border-2 border-[#c9a675] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-amber-200 shadow-lg">
              <LockOpen className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-2xl font-extrabold text-[#2A1519]">{t("Kho báu đã mở hoàn toàn!")}</h3>
            <p className="mt-1 text-sm text-stone-600">
              {t("Bạn đã mở khóa")} {openedCount}/{deck.length} {t("từ vựng trong lượt này.")}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-stone-200 bg-white p-3">
                <p className="text-[11px] font-semibold uppercase text-stone-500">{t("Đã mở")}</p>
                <p className="mt-1 text-lg font-extrabold text-emerald-600 tabular-nums">
                  {openedCount}/{deck.length}
                </p>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-3">
                <p className="text-[11px] font-semibold uppercase text-stone-500">{t("Điểm")}</p>
                <p className="mt-1 text-lg font-extrabold text-[#9F1239] tabular-nums">{score}</p>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-3">
                <p className="text-[11px] font-semibold uppercase text-stone-500">{t("Chuỗi tối đa")}</p>
                <p className="mt-1 text-lg font-extrabold text-amber-600 tabular-nums">{maxStreak}x</p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              {onBackToSetup && (
                <button
                  type="button"
                  onClick={onBackToSetup}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-bold text-stone-700 transition-colors hover:bg-stone-100"
                >
                  {t("Chọn trò khác")}
                </button>
              )}
              <button
                type="button"
                onClick={() => startRound(wordPool)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#9F1239] px-5 py-2.5 text-sm font-bold text-white shadow-md transition-colors hover:bg-[#881337]"
              >
                <RotateCcw className="h-4 w-4" />
                {t("Chơi lại")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
