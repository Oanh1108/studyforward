"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  Check,
  Crown,
  Phone,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  ShieldCheck,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { useT } from "@/lib/i18n/useT";
import { shuffle } from "@/lib/shuffle";
import { wordAndSynonyms } from "@/lib/vocabulary/games";

const TIERS = [
  { level: 1, xp: 100, label: "100 XP", safe: false },
  { level: 2, xp: 200, label: "200 XP", safe: false },
  { level: 3, xp: 300, label: "300 XP", safe: true },
  { level: 4, xp: 500, label: "500 XP", safe: false },
  { level: 5, xp: 800, label: "800 XP", safe: false },
  { level: 6, xp: 1200, label: "1.200 XP", safe: true },
  { level: 7, xp: 1800, label: "1.800 XP", safe: false },
  { level: 8, xp: 2500, label: "2.500 XP", safe: true },
];

type CallerPersona = {
  id: string;
  name: string;
  role: string;
  initials: string;
  pitch: number;
  rate: number;
  accentBg: string;
};

const CALLERS: CallerPersona[] = [
  {
    id: "lan",
    name: "Cô Lan",
    role: "Giáo viên TOEIC · 990",
    initials: "CL",
    pitch: 1.15,
    rate: 0.96,
    accentBg: "from-rose-500 to-amber-500",
  },
  {
    id: "quan",
    name: "Minh Quân",
    role: "Bạn thân cùng lớp",
    initials: "MQ",
    pitch: 0.95,
    rate: 1.04,
    accentBg: "from-amber-500 to-orange-600",
  },
  {
    id: "tu",
    name: "Bác Tư",
    role: "Chuyên gia dịch thuật",
    initials: "BT",
    pitch: 0.84,
    rate: 0.92,
    accentBg: "from-emerald-600 to-teal-700",
  },
];

type Question = {
  item: SpacedWordItem;
  options: string[];
  correctIdx: number;
};

function playMillionaireSfx(
  type: "lock" | "win" | "lose" | "ping" | "ringTone",
  enabled: boolean,
) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === "lock") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(196, now);
      osc.frequency.exponentialRampToValueAtTime(246.94, now + 0.35);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    } else if (type === "ping") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(784, now);
      osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (type === "ringTone") {
      [0, 0.55].forEach((offset) => {
        [440, 480].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + offset);
          gain.gain.setValueAtTime(0.045, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.36);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.38);
        });
      });
    } else if (type === "win") {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        gain.gain.setValueAtTime(0.1, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.35);
      });
    } else {
      [220, 155].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, now + i * 0.16);
        gain.gain.setValueAtTime(0.08, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.34);
      });
    }
  } catch {
    // Ignore audio context restrictions
  }
}

function buildQuestions(pool: SpacedWordItem[]): Question[] {
  const uniqueByMeaning = new Map<string, SpacedWordItem>();
  for (const w of shuffle(pool)) {
    const key = w.meaning.trim().toLowerCase();
    if (key && !uniqueByMeaning.has(key)) uniqueByMeaning.set(key, w);
  }
  const allMeanings = [...new Set(pool.map((w) => w.meaning.trim()).filter(Boolean))];
  const selected = [...uniqueByMeaning.values()].slice(0, TIERS.length);

  return selected.map((item) => {
    const distractors = shuffle(
      allMeanings.filter((m) => m.toLowerCase() !== item.meaning.trim().toLowerCase()),
    ).slice(0, 3);
    const options = shuffle([item.meaning.trim(), ...distractors]);
    return {
      item,
      options,
      correctIdx: options.indexOf(item.meaning.trim()),
    };
  });
}

export function MillionaireVocabGame({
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
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [phase, setPhase] = useState<"idle" | "locked" | "revealed">("idle");
  const [eliminated, setEliminated] = useState<number[]>([]);
  const [used5050, setUsed5050] = useState(false);
  const [usedAudience, setUsedAudience] = useState(false);
  const [usedFriend, setUsedFriend] = useState(false);

  const [audienceVotes, setAudienceVotes] = useState<number[] | null>(null);
  const [audienceOpen, setAudienceOpen] = useState(false);

  const [phoneStep, setPhoneStep] = useState<"closed" | "pick" | "ringing" | "connected">("closed");
  const [activeCaller, setActiveCaller] = useState<CallerPersona | null>(null);
  const [callSeconds, setCallSeconds] = useState(30);
  const [callerSpeaking, setCallerSpeaking] = useState(false);
  const [fallbackCaption, setFallbackCaption] = useState<string | null>(null);

  const [earnedXp, setEarnedXp] = useState(0);
  const [endState, setEndState] = useState<"won" | "wrong" | null>(null);

  const lockTimerRef = useRef<number | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const ringTimerRef = useRef<number | null>(null);

  const stopVoiceCall = useCallback(() => {
    if (ringTimerRef.current) {
      window.clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setCallerSpeaking(false);
    setPhoneStep("closed");
  }, []);

  const startRound = useCallback(
    (pool: SpacedWordItem[]) => {
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
      if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
      stopVoiceCall();
      setQuestions(buildQuestions(pool));
      setIndex(0);
      setSelectedIdx(null);
      setPhase("idle");
      setEliminated([]);
      setUsed5050(false);
      setUsedAudience(false);
      setUsedFriend(false);
      setAudienceVotes(null);
      setAudienceOpen(false);
      setActiveCaller(null);
      setFallbackCaption(null);
      setEarnedXp(0);
      setEndState(null);
    },
    [stopVoiceCall],
  );

  useEffect(() => {
    startRound(wordPool);
    return () => {
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
      if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
      stopVoiceCall();
    };
  }, [wordPool, startRound, stopVoiceCall]);

  // 30s call countdown
  useEffect(() => {
    if (phoneStep !== "connected") return;
    const id = window.setInterval(() => {
      setCallSeconds((s) => {
        if (s <= 1) {
          window.clearInterval(id);
          stopVoiceCall();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phoneStep, stopVoiceCall]);

  const tiers = useMemo(() => TIERS.slice(0, questions.length), [questions.length]);
  const currentQ = questions[index];
  const currentTier = tiers[index] ?? TIERS[0];
  const currentHead = useMemo(
    () => (currentQ ? wordAndSynonyms(currentQ.item).head : ""),
    [currentQ],
  );

  const safeXp = useMemo(() => {
    let best = 0;
    for (let i = 0; i < index; i++) {
      if (tiers[i]?.safe) best = tiers[i].xp;
    }
    return best;
  }, [index, tiers]);

  const optionLabels = ["A", "B", "C", "D"];

  const handleSelectOption = useCallback(
    (optIdx: number) => {
      if (!currentQ || phase !== "idle" || endState !== null || eliminated.includes(optIdx)) return;
      setSelectedIdx(optIdx);
      setPhase("locked");
      playMillionaireSfx("lock", soundEnabled);

      lockTimerRef.current = window.setTimeout(() => {
        setPhase("revealed");
        const isCorrect = optIdx === currentQ.correctIdx;
        onWordAnswered?.(currentQ.item, isCorrect);

        if (isCorrect) {
          const prize = currentTier.xp;
          setEarnedXp(prize);
          playMillionaireSfx("win", soundEnabled);
          nextTimerRef.current = window.setTimeout(() => {
            if (index + 1 >= questions.length) {
              setEndState("won");
              onGameComplete?.();
            } else {
              setIndex((i) => i + 1);
              setSelectedIdx(null);
              setPhase("idle");
              setEliminated([]);
              setAudienceVotes(null);
            }
          }, 900);
        } else {
          playMillionaireSfx("lose", soundEnabled);
          setEarnedXp(safeXp);
          nextTimerRef.current = window.setTimeout(() => {
            setEndState("wrong");
            onGameComplete?.();
          }, 1200);
        }
      }, 680);
    },
    [
      currentQ,
      currentTier.xp,
      eliminated,
      endState,
      index,
      onGameComplete,
      onWordAnswered,
      phase,
      questions.length,
      safeXp,
      soundEnabled,
    ],
  );

  useEffect(() => {
    if (phase !== "idle" || endState !== null || phoneStep !== "closed" || audienceOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const map: Record<string, number> = { "1": 0, "2": 1, "3": 2, "4": 3, a: 0, b: 1, c: 2, d: 3 };
      if (k in map) {
        e.preventDefault();
        handleSelectOption(map[k]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [audienceOpen, endState, handleSelectOption, phase, phoneStep]);

  const handle5050 = () => {
    if (!currentQ || used5050 || phase !== "idle") return;
    setUsed5050(true);
    playMillionaireSfx("ping", soundEnabled);
    const wrong = currentQ.options.map((_, i) => i).filter((i) => i !== currentQ.correctIdx);
    setEliminated(shuffle(wrong).slice(0, 2));
  };

  const handleAudience = () => {
    if (!currentQ || usedAudience || phase !== "idle") return;
    setUsedAudience(true);
    playMillionaireSfx("ping", soundEnabled);
    const active = currentQ.options.map((_, i) => i).filter((i) => !eliminated.includes(i));
    const votes = [0, 0, 0, 0];
    let rem = 100;
    const top = 56 + Math.floor(Math.random() * 20);
    votes[currentQ.correctIdx] = top;
    rem -= top;
    const others = active.filter((i) => i !== currentQ.correctIdx);
    others.forEach((idx, pos) => {
      if (pos === others.length - 1) {
        votes[idx] = rem;
      } else {
        const share = Math.floor(Math.random() * (rem + 1));
        votes[idx] = share;
        rem -= share;
      }
    });
    setAudienceVotes(votes);
    setAudienceOpen(true);
  };

  const speakCallerHint = useCallback(
    (caller: CallerPersona) => {
      if (!currentQ) return;
      const letter = optionLabels[currentQ.correctIdx];
      const meaning = currentQ.options[currentQ.correctIdx];
      const line = `Chào bạn, theo ${caller.name} thì đáp án đúng chắc chắn là phương án ${letter}, nghĩa là ${meaning}.`;

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const synth = window.speechSynthesis;
        synth.cancel();
        const voices = synth.getVoices();
        const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith("vi"));
        const utter = new SpeechSynthesisUtterance(line);
        utter.lang = "vi-VN";
        if (viVoice) utter.voice = viVoice;
        utter.pitch = caller.pitch;
        utter.rate = caller.rate;
        utter.onstart = () => setCallerSpeaking(true);
        utter.onend = () => setCallerSpeaking(false);
        utter.onerror = () => setCallerSpeaking(false);
        setCallerSpeaking(true);
        synth.speak(utter);

        if (!viVoice) {
          setFallbackCaption(`${letter}: ${meaning}`);
        } else {
          setFallbackCaption(null);
        }
      } else {
        setFallbackCaption(`${letter}: ${meaning}`);
      }
    },
    [currentQ],
  );

  const handleCallPersona = (caller: CallerPersona) => {
    if (!currentQ) return;
    // Unlock speechSynthesis immediately on user click
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const warmup = new SpeechSynthesisUtterance(" ");
      warmup.volume = 0;
      window.speechSynthesis.speak(warmup);
    }

    setUsedFriend(true);
    setActiveCaller(caller);
    setPhoneStep("ringing");
    setCallSeconds(30);
    setFallbackCaption(null);
    playMillionaireSfx("ringTone", soundEnabled);

    ringTimerRef.current = window.setTimeout(() => {
      setPhoneStep("connected");
      speakCallerHint(caller);
    }, 1350);
  };

  if (!currentQ && endState === null) return null;

  return (
    <div className="relative flex h-dvh w-screen flex-col overflow-hidden select-none bg-[#14050B] text-[#FFFDF9]">
      <style>{`
        .hex-answer {
          clip-path: polygon(16px 0%, calc(100% - 16px) 0%, 100% 50%, calc(100% - 16px) 100%, 16px 100%, 0% 50%);
        }
        @keyframes ringPulse {
          0% { transform: scale(0.95); opacity: 0.75; }
          100% { transform: scale(1.65); opacity: 0; }
        }
        @keyframes callEq {
          0%, 100% { transform: scaleY(0.3); }
          50% { transform: scaleY(1); }
        }
      `}</style>

      {/* Studio Background Layer */}
      <img
        src="/images/millionaire/studio-bg.svg"
        alt=""
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover object-[center_42%]"
      />
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 45%, transparent 25%, rgba(16,4,9,0.68) 100%), linear-gradient(180deg, rgba(16,4,9,0.62) 0%, transparent 28%, transparent 62%, rgba(16,4,9,0.84) 100%)",
        }}
      />

      {/* Broadcast Frosted Header */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b border-amber-300/20 bg-[#1B070F]/70 px-4 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3">
          {onBackToSetup && (
            <button
              type="button"
              onClick={() => {
                stopVoiceCall();
                onBackToSetup();
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200/25 bg-black/25 text-amber-100 transition-colors hover:bg-black/45"
              title={t("Quay lại")}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/35 bg-[#9F1239] px-3 py-1 text-xs font-extrabold text-amber-50 shadow-sm">
            <Crown className="h-3.5 w-3.5 text-amber-300" />
            <span>{t("Ai là triệu phú")}</span>
          </div>
          <span className="rounded-full border border-amber-300/25 bg-black/35 px-3 py-1 text-xs font-bold text-amber-200 tabular-nums">
            {t("Câu")} {Math.min(index + 1, questions.length)}/{questions.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-black/40 px-3 py-1 text-xs font-bold text-amber-300 tabular-nums">
            <Trophy className="h-3.5 w-3.5" />
            <span>{earnedXp.toLocaleString("vi-VN")} XP</span>
          </div>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200/25 bg-black/25 text-amber-100 transition-colors hover:bg-black/45"
              title={soundEnabled ? t("Tắt âm thanh") : t("Bật âm thanh")}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-amber-200/50" />}
            </button>
          )}
        </div>
      </header>

      {/* Main 2-Column Broadcast Layout */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-4 overflow-hidden px-4 py-3 sm:px-6 lg:grid-cols-[1fr_256px] lg:gap-6 lg:py-4">
        {/* Left Column */}
        <section className="flex flex-col justify-between gap-3 overflow-hidden">
          {/* 3 Lifelines */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <button
              type="button"
              onClick={handle5050}
              disabled={used5050 || phase !== "idle"}
              className={`rounded-full border px-4 py-1.5 text-xs font-extrabold transition-all ${
                used5050
                  ? "cursor-not-allowed border-white/15 bg-black/30 text-white/30 line-through"
                  : "border-[#D97706] bg-[#2C0E1A]/85 text-amber-200 hover:bg-[#9F1239]"
              }`}
            >
              50:50
            </button>
            <button
              type="button"
              onClick={handleAudience}
              disabled={usedAudience || phase !== "idle"}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-extrabold transition-all ${
                usedAudience
                  ? "cursor-not-allowed border-white/15 bg-black/30 text-white/30 line-through"
                  : "border-[#D97706] bg-[#2C0E1A]/85 text-amber-200 hover:bg-[#9F1239]"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              {t("Hỏi khán giả")}
            </button>
            <button
              type="button"
              onClick={() => phase === "idle" && !usedFriend && setPhoneStep("pick")}
              disabled={usedFriend || phase !== "idle"}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-extrabold transition-all ${
                usedFriend
                  ? "cursor-not-allowed border-white/15 bg-black/30 text-white/30 line-through"
                  : "border-[#D97706] bg-[#2C0E1A]/85 text-amber-200 hover:bg-[#9F1239]"
              }`}
            >
              <PhoneCall className="h-3.5 w-3.5" />
              {t("Gọi người thân")}
            </button>
          </div>

          {/* Open spacer to reveal hot-seat stage */}
          <div className="hidden flex-1 sm:block" />

          {/* Question & Hexagonal Answers */}
          {currentQ && (
            <div className="space-y-3">
              <div className="rounded-3xl border border-[#D97706]/60 bg-[#2C0E1A]/85 px-6 py-4 text-center shadow-2xl backdrop-blur-md">
                <span className="inline-block rounded-full border border-amber-300/35 bg-[#9F1239]/80 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                  {t("MỐC THƯỞNG")}: {currentTier.label}
                </span>
                <h2 className="mt-2 font-serif text-3xl font-extrabold tracking-tight text-[#FFFDF9] sm:text-4xl">
                  {currentQ.item.word}
                </h2>
                {currentQ.item.phonetic && (
                  <p className="mt-1 font-mono text-sm text-amber-200/85">{currentQ.item.phonetic}</p>
                )}
                <div className="mt-2.5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onSpeech(currentHead)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-white/10 px-3.5 py-1 text-xs font-bold text-amber-100 hover:bg-white/20"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-amber-300" />
                    {t("Nghe phát âm")}
                  </button>
                  {phase === "locked" && selectedIdx !== null && (
                    <span className="text-xs font-bold text-amber-300 animate-pulse">
                      {t("Đang chốt phương án")} {optionLabels[selectedIdx]}…
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {currentQ.options.map((opt, i) => {
                  const isEliminated = eliminated.includes(i);
                  const isSelected = selectedIdx === i;
                  const isCorrect = i === currentQ.correctIdx;

                  let bgClass = "bg-[#2C0E1A]/95 border-[#D97706]/70 hover:bg-[#4A1228]";
                  if (isEliminated) {
                    bgClass = "opacity-[0.22] pointer-events-none bg-[#1B070F]/80 border-white/15";
                  } else if (phase === "locked" && isSelected) {
                    bgClass = "is-locked bg-amber-500 border-amber-200 text-[#2A0C1B] animate-pulse";
                  } else if (phase === "revealed") {
                    if (isCorrect) bgClass = "bg-[#10b981] border-emerald-200 text-white";
                    else if (isSelected) bgClass = "bg-[#be123c] border-rose-200 text-white";
                    else bgClass = "bg-[#1B070F]/80 border-white/15 opacity-55";
                  }

                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={isEliminated || phase !== "idle"}
                      onClick={() => handleSelectOption(i)}
                      className={`hex-answer flex min-h-[52px] items-center gap-3 border-2 px-6 py-2.5 text-left transition-all ${bgClass}`}
                    >
                      <span className="text-xs font-extrabold text-amber-300">{optionLabels[i]}:</span>
                      <span className="text-sm font-bold leading-snug">{isEliminated ? "—" : opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Prize Ladder */}
        <aside className="hidden flex-col justify-center rounded-3xl border border-[#D97706]/40 bg-[#1B070F]/85 p-4 backdrop-blur-md lg:flex">
          <p className="mb-3 text-center text-xs font-extrabold uppercase tracking-widest text-amber-300">
            {t("THANG TIỀN THƯỞNG")}
          </p>
          <div className="flex flex-col-reverse gap-1.5">
            {tiers.map((tier, i) => {
              const isCurrent = i === index && endState === null;
              const isPassed = i < index || endState === "won";
              return (
                <div
                  key={tier.level}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-extrabold transition-all ${
                    isCurrent
                      ? "bg-gradient-to-r from-amber-400 to-amber-500 text-[#2A0C1B] shadow-[0_0_16px_rgba(251,191,36,0.55)]"
                      : isPassed
                        ? "bg-emerald-500/15 text-emerald-300"
                        : tier.safe
                          ? "bg-amber-400/10 text-amber-300"
                          : "text-amber-100/65"
                  }`}
                >
                  <span className="flex items-center gap-1.5 tabular-nums">
                    <span className="w-4">{tier.level}:</span>
                    {tier.safe && <ShieldCheck className="h-3.5 w-3.5 shrink-0" />}
                  </span>
                  <span className="flex items-center gap-1.5 tabular-nums">
                    {tier.label}
                    {isPassed && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                  </span>
                </div>
              );
            })}
          </div>
        </aside>
      </main>

      {/* Ask the Audience Modal */}
      {audienceOpen && audienceVotes && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-[#D97706]/60 bg-[#240914] p-5 text-center shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-amber-200">{t("Ý kiến khán giả trường quay")}</h3>
              <button
                type="button"
                onClick={() => setAudienceOpen(false)}
                className="rounded-full p-1 text-amber-200/70 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 flex items-end justify-around gap-3">
              {audienceVotes.map((pct, i) => (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <span className="text-xs font-bold text-amber-200 tabular-nums">{pct}%</span>
                  <div className="flex h-32 w-10 items-end rounded-t-lg bg-white/10 p-1">
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-[#9F1239] to-[#FBBF24] transition-all duration-500"
                      style={{ height: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                  <span className="text-xs font-extrabold text-amber-100">{optionLabels[i]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Phone a Friend Modal (Pure Voice Call UI, NO chat bubbles) */}
      {phoneStep !== "closed" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          {phoneStep === "pick" ? (
            <div className="w-full max-w-md rounded-3xl border border-[#D97706]/60 bg-[#240914] p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-amber-200">{t("Chọn người thân để gọi")}</h3>
                <button
                  type="button"
                  onClick={() => setPhoneStep("closed")}
                  className="rounded-full p-1 text-amber-200/70 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 space-y-2.5">
                {CALLERS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleCallPersona(c)}
                    className="flex w-full items-center justify-between rounded-2xl border border-amber-300/25 bg-black/30 p-3 text-left transition-colors hover:border-amber-300 hover:bg-[#3A1021]"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br ${c.accentBg} text-sm font-extrabold text-white`}
                      >
                        {c.initials}
                      </span>
                      <div>
                        <p className="text-sm font-extrabold text-amber-50">{c.name}</p>
                        <p className="text-xs text-amber-200/70">{t(c.role)}</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">
                      <Phone className="h-3.5 w-3.5" />
                      {t("Gọi")}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            activeCaller && (
              <div className="flex w-full max-w-xs flex-col items-center rounded-3xl border border-[#D97706]/60 bg-[#18070E] px-6 py-6 text-center shadow-2xl">
                <div className="relative flex items-center justify-center">
                  {phoneStep === "ringing" && (
                    <>
                      <span
                        className="absolute h-24 w-24 rounded-full border-2 border-amber-300/70"
                        style={{ animation: "ringPulse 1.4s ease-out infinite" }}
                      />
                      <span
                        className="absolute h-24 w-24 rounded-full border-2 border-amber-200/50"
                        style={{ animation: "ringPulse 1.4s ease-out 0.7s infinite" }}
                      />
                    </>
                  )}
                  <div
                    className={`relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-300 bg-gradient-to-br ${activeCaller.accentBg} text-xl font-extrabold text-white shadow-lg`}
                  >
                    {activeCaller.initials}
                  </div>
                </div>

                <h3 className="mt-4 text-lg font-extrabold text-amber-50">{activeCaller.name}</h3>
                <p className="text-xs text-amber-200/70">{t(activeCaller.role)}</p>

                {phoneStep === "ringing" ? (
                  <p className="mt-3 text-xs font-bold text-amber-300 animate-pulse">{t("Đang đổ chuông…")}</p>
                ) : (
                  <>
                    <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>{callerSpeaking ? t("Đang nói…") : t("Đang kết nối")}</span>
                      <span className="font-mono tabular-nums">
                        00:{String(callSeconds).padStart(2, "0")}
                      </span>
                    </div>

                    {/* 7-bar Equalizer */}
                    <div className="mt-4 flex h-6 items-center gap-1.5">
                      {[0, 0.12, 0.24, 0.08, 0.2, 0.32, 0.14].map((d, idx) => (
                        <span
                          key={idx}
                          className="h-5 w-1.5 rounded-full bg-amber-300"
                          style={{
                            animation: callerSpeaking ? `callEq 0.65s ease-in-out ${d}s infinite` : "none",
                            opacity: callerSpeaking ? 1 : 0.35,
                          }}
                        />
                      ))}
                    </div>

                    {fallbackCaption && (
                      <p className="mt-3 text-xs font-semibold text-amber-200/85">{fallbackCaption}</p>
                    )}

                    <div className="mt-5 flex items-center gap-5">
                      <button
                        type="button"
                        onClick={() => speakCallerHint(activeCaller)}
                        title={t("Nghe lại")}
                        className="flex h-12 w-12 items-center justify-center rounded-full border border-amber-300/40 bg-white/10 text-amber-100 hover:bg-white/20"
                      >
                        <Volume2 className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={stopVoiceCall}
                        title={t("Cúp máy")}
                        className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg hover:bg-rose-700"
                      >
                        <PhoneOff className="h-5 w-5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )
          )}
        </div>
      )}

      {/* Completion Modal */}
      {endState !== null && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border-2 border-[#D97706]/60 bg-gradient-to-b from-[#2C0E1A] to-[#14050B] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-[#2A0C1B] shadow-lg">
              <Crown className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-2xl font-extrabold text-[#FFFDF9]">
              {endState === "won" ? t("Chúc mừng Triệu Phú Từ Vựng!") : t("Rất tiếc, chưa chính xác!")}
            </h3>
            <div className="mt-4 rounded-2xl border border-amber-300/30 bg-black/35 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-200/80">{t("Phần thưởng đạt được")}</p>
              <p className="mt-1 text-3xl font-extrabold text-amber-300 tabular-nums">
                {earnedXp.toLocaleString("vi-VN")} XP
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
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-5 py-2.5 text-sm font-extrabold text-[#2A0C1B] shadow-md"
              >
                <RotateCcw className="h-4 w-4" />
                {t("Chơi lượt mới")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
