"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Heart,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { useT } from "@/lib/i18n/useT";
import { shuffle } from "@/lib/shuffle";
import { wordAndSynonyms } from "@/lib/vocabulary/games";

type Wedge =
  | { label: string; kind: "points"; value: number; c1: string; c2: string; text: string }
  | { label: string; kind: "double"; c1: string; c2: string; text: string }
  | { label: string; kind: "extra_life"; c1: string; c2: string; text: string }
  | { label: string; kind: "lose_turn"; c1: string; c2: string; text: string }
  | { label: string; kind: "halve"; c1: string; c2: string; text: string }
  | { label: string; kind: "mystery"; value: number; c1: string; c2: string; text: string };

const WEDGES: Wedge[] = [
  { label: "+500", kind: "points", value: 500, c1: "#B45309", c2: "#D97706", text: "#FFFBEB" },
  { label: "Mất lượt", kind: "lose_turn", c1: "#27272A", c2: "#18181B", text: "#FCA5A5" },
  { label: "+300", kind: "points", value: 300, c1: "#047857", c2: "#059669", text: "#ECFDF5" },
  { label: "×2", kind: "double", c1: "#9F1239", c2: "#BE123C", text: "#FDE68A" },
  { label: "+100", kind: "points", value: 100, c1: "#1D4ED8", c2: "#2563EB", text: "#EFF6FF" },
  { label: "+800", kind: "points", value: 800, c1: "#6D28D9", c2: "#7C3AED", text: "#F5F3FF" },
  { label: "Chia đôi", kind: "halve", c1: "#3F3F46", c2: "#27272A", text: "#FDE68A" },
  { label: "+400", kind: "points", value: 400, c1: "#BE185D", c2: "#DB2777", text: "#FDF2F8" },
  { label: "+1 ♥", kind: "extra_life", c1: "#0F766E", c2: "#0D9488", text: "#CCFBF1" },
  { label: "+1000", kind: "points", value: 1000, c1: "#881337", c2: "#9F1239", text: "#FEF3C7" },
  { label: "? +500", kind: "mystery", value: 500, c1: "#C2410C", c2: "#EA580C", text: "#FFF7ED" },
  { label: "+200", kind: "points", value: 200, c1: "#0369A1", c2: "#0284C7", text: "#F0F9FF" },
];

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

let sharedAudioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctor) sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

function playGalaSfx(type: "tick" | "win" | "bad", enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    if (type === "tick") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.032);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (type === "win") {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, now + i * 0.07);
        gain.gain.setValueAtTime(0.1, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.3);
      });
    } else {
      [210, 145].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f, now + i * 0.14);
        gain.gain.setValueAtTime(0.075, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.25);
      });
    }
  } catch {
    // Ignore audio context restrictions
  }
}

export function MagicWheelVocabGame({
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
  const [guessed, setGuessed] = useState<string[]>([]);
  const [hearts, setHearts] = useState(4);
  const [score, setScore] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [activeWedge, setActiveWedge] = useState<Wedge | null>(null);
  const [canGuessLetter, setCanGuessLetter] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [solveOpen, setSolveOpen] = useState(false);
  const [solveInput, setSolveInput] = useState("");
  const [solvedCount, setSolvedCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef(0);
  const velRef = useRef(0);
  const clapperRef = useRef(0);
  const spinningRef = useRef(false);
  const lastSectorRef = useRef(0);
  const soundRef = useRef(soundEnabled);
  const nextTimerRef = useRef<number | null>(null);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const startRound = useCallback((pool: SpacedWordItem[]) => {
    if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    const eligibleWords = shuffle(
      pool.filter((w) => /^[a-z]{3,15}$/.test(wordAndSynonyms(w).head)),
    ).slice(0, 8);
    setDeck(eligibleWords);
    setIndex(0);
    setGuessed([]);
    setHearts(4);
    setScore(0);
    setSpinning(false);
    spinningRef.current = false;
    velRef.current = 0;
    setActiveWedge(null);
    setCanGuessLetter(false);
    setStatusMsg("");
    setSolveOpen(false);
    setSolveInput("");
    setSolvedCount(0);
    setFinished(false);
  }, []);

  useEffect(() => {
    startRound(wordPool);
    return () => {
      if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    };
  }, [wordPool, startRound]);

  const currentItem = deck[index];
  const targetWord = useMemo(
    () => (currentItem ? wordAndSynonyms(currentItem).head.toUpperCase() : ""),
    [currentItem],
  );
  const isWordRevealed = useMemo(
    () => targetWord.length > 0 && targetWord.split("").every((c) => guessed.includes(c)),
    [guessed, targetWord],
  );

  const advanceWord = useCallback(
    (wasCorrect: boolean) => {
      if (!currentItem) return;
      onWordAnswered?.(currentItem, wasCorrect);
      nextTimerRef.current = window.setTimeout(() => {
        if (index + 1 >= deck.length) {
          playGalaSfx("win", soundRef.current);
          setFinished(true);
          onGameComplete?.();
        } else {
          setIndex((i) => i + 1);
          setGuessed([]);
          setHearts(4);
          setActiveWedge(null);
          setCanGuessLetter(false);
          setStatusMsg("");
          setSolveOpen(false);
          setSolveInput("");
        }
      }, 1100);
    },
    [currentItem, deck.length, index, onGameComplete, onWordAnswered],
  );

  const handleLandedWedge = useCallback(
    (wedge: Wedge) => {
      setActiveWedge(wedge);
      if (wedge.kind === "lose_turn") {
        playGalaSfx("bad", soundRef.current);
        setHearts((h) => {
          const next = h - 1;
          if (next <= 0) {
            setGuessed(targetWord.split(""));
            setStatusMsg(t("Mất lượt! Hết tim ở từ này."));
            advanceWord(false);
          } else {
            setStatusMsg(t("Mất lượt! Quay tiếp nhé."));
          }
          return next;
        });
      } else if (wedge.kind === "halve") {
        playGalaSfx("bad", soundRef.current);
        setScore((s) => Math.floor(s / 2));
        setStatusMsg(t("Chia đôi điểm! Hãy quay tiếp nào."));
      } else if (wedge.kind === "extra_life") {
        playGalaSfx("win", soundRef.current);
        setHearts((h) => Math.min(5, h + 1));
        setStatusMsg(t("Thêm 1 tim ♥! Quay tiếp để nhận điểm."));
      } else if (wedge.kind === "double") {
        playGalaSfx("win", soundRef.current);
        setCanGuessLetter(true);
        setStatusMsg(t("Ô ×2! Chọn 1 chữ cái đúng để nhân đôi điểm."));
      } else {
        playGalaSfx("win", soundRef.current);
        setCanGuessLetter(true);
        setStatusMsg(`${t("Ô")} ${wedge.label}! ${t("Chọn 1 chữ cái bên phải.")}`);
      }
    },
    [advanceWord, t, targetWord],
  );

  const handleLandedRef = useRef(handleLandedWedge);
  useEffect(() => {
    handleLandedRef.current = handleLandedWedge;
  }, [handleLandedWedge]);

  // 440x440 Canvas Wheel + 24 Marquee Bulbs + Spring Clapper
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 440;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const outerR = 206;
    const wheelR = 180;
    const slice = (Math.PI * 2) / WEDGES.length;
    let rafId = 0;

    const draw = (time: number) => {
      if (spinningRef.current) {
        angleRef.current += velRef.current;
        velRef.current *= 0.9855;

        const norm = (((-Math.PI / 2 - angleRef.current) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const sector = Math.floor(norm / slice);
        if (sector !== lastSectorRef.current) {
          lastSectorRef.current = sector;
          clapperRef.current = -0.38;
          playGalaSfx("tick", soundRef.current);
        }

        if (velRef.current < 0.0022) {
          velRef.current = 0;
          spinningRef.current = false;
          setSpinning(false);
          const finalNorm =
            (((-Math.PI / 2 - angleRef.current) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const idx = Math.floor(finalNorm / slice) % WEDGES.length;
          handleLandedRef.current(WEDGES[idx]);
        }
      }

      clapperRef.current *= 0.78;
      ctx.clearRect(0, 0, size, size);

      // Outer brushed brass bezel
      const bezelGrad = ctx.createRadialGradient(cx, cy, wheelR, cx, cy, outerR);
      bezelGrad.addColorStop(0, "#78350F");
      bezelGrad.addColorStop(0.55, "#D97706");
      bezelGrad.addColorStop(0.85, "#FDE68A");
      bezelGrad.addColorStop(1, "#451A03");
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fillStyle = bezelGrad;
      ctx.fill();

      // 24 Alternating Marquee Bulbs
      const blinkRate = spinningRef.current ? 110 : 420;
      const phase = Math.floor(time / blinkRate) % 2;
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI * 2) / 24;
        const bx = cx + Math.cos(a) * (outerR - 13);
        const by = cy + Math.sin(a) * (outerR - 13);
        const lit = i % 2 === phase;
        ctx.beginPath();
        ctx.arc(bx, by, lit ? 5.2 : 4, 0, Math.PI * 2);
        ctx.fillStyle = lit ? "#FEF08A" : "#78350F";
        if (lit) {
          ctx.shadowColor = "#FACC15";
          ctx.shadowBlur = 10;
        }
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // 12 Glossy Enameled Wedges
      for (let i = 0; i < WEDGES.length; i++) {
        const w = WEDGES[i];
        const a0 = angleRef.current + i * slice;
        const a1 = a0 + slice;

        const wGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, wheelR);
        wGrad.addColorStop(0, w.c2);
        wGrad.addColorStop(1, w.c1);

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, wheelR, a0, a1);
        ctx.closePath();
        ctx.fillStyle = wGrad;
        ctx.fill();
        ctx.strokeStyle = "#FDE68A";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Label
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a0 + slice / 2);
        ctx.fillStyle = w.text;
        ctx.font = "800 13px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(w.label, wheelR - 16, 0);
        ctx.restore();
      }

      // 12 Brass Divider Pegs
      for (let i = 0; i < WEDGES.length; i++) {
        const a = angleRef.current + i * slice;
        const px = cx + Math.cos(a) * (wheelR - 5);
        const py = cy + Math.sin(a) * (wheelR - 5);
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = "#FEF3C7";
        ctx.strokeStyle = "#78350F";
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();
      }

      // Spring-loaded Clapper at 12 o'clock
      ctx.save();
      ctx.translate(cx, cy - outerR + 6);
      ctx.rotate(clapperRef.current);
      ctx.beginPath();
      ctx.moveTo(-10, -6);
      ctx.lineTo(10, -6);
      ctx.lineTo(0, 26);
      ctx.closePath();
      ctx.fillStyle = "#FBBF24";
      ctx.strokeStyle = "#78350F";
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [deck.length]);

  const handleSpin = useCallback(() => {
    if (spinningRef.current || canGuessLetter || isWordRevealed || finished || !currentItem) return;
    setActiveWedge(null);
    setStatusMsg(t("Đang quay chiếc nón kì diệu..."));
    velRef.current = 0.28 + Math.random() * 0.14;
    spinningRef.current = true;
    setSpinning(true);
  }, [canGuessLetter, currentItem, finished, isWordRevealed, t]);

  const handleGuessLetter = useCallback(
    (letter: string) => {
      if (!canGuessLetter || guessed.includes(letter) || !currentItem || finished) return;
      const nextGuessed = [...guessed, letter];
      setGuessed(nextGuessed);
      setCanGuessLetter(false);

      const count = targetWord.split("").filter((c) => c === letter).length;
      if (count > 0) {
        playGalaSfx("win", soundRef.current);
        if (activeWedge?.kind === "double") {
          setScore((s) => (s > 0 ? s * 2 : 300 * count));
        } else if (activeWedge?.kind === "points" || activeWedge?.kind === "mystery") {
          setScore((s) => s + activeWedge.value * count);
        } else {
          setScore((s) => s + 200 * count);
        }

        const done = targetWord.split("").every((c) => nextGuessed.includes(c));
        if (done) {
          setSolvedCount((c) => c + 1);
          setStatusMsg(`${t("Chính xác!")} ${targetWord}`);
          advanceWord(true);
        } else {
          setStatusMsg(`${t("Có")} ${count} ${t("chữ")} ${letter}! ${t("Quay tiếp nào.")}`);
        }
      } else {
        playGalaSfx("bad", soundRef.current);
        const nextH = hearts - 1;
        setHearts(nextH);
        if (nextH <= 0) {
          setGuessed(targetWord.split(""));
          setStatusMsg(`${t("Hết lượt!")} ${targetWord}`);
          advanceWord(false);
        } else {
          setStatusMsg(`${t("Không có chữ")} ${letter}. ${t("Quay lại nhé!")}`);
        }
      }
    },
    [activeWedge, advanceWord, canGuessLetter, currentItem, finished, guessed, hearts, t, targetWord],
  );

  // Space to spin, A-Z physical keyboard to guess
  useEffect(() => {
    if (solveOpen || finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "Space" && !canGuessLetter && !spinningRef.current) {
        e.preventDefault();
        handleSpin();
        return;
      }
      if (canGuessLetter && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleGuessLetter(e.key.toUpperCase());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canGuessLetter, finished, handleGuessLetter, handleSpin, solveOpen]);

  const handleSolveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentItem || isWordRevealed) return;
    const guess = solveInput.trim().toUpperCase();
    if (!guess) return;
    if (guess === targetWord) {
      playGalaSfx("win", soundRef.current);
      setGuessed(targetWord.split(""));
      setScore((s) => s + 500);
      setSolvedCount((c) => c + 1);
      setSolveOpen(false);
      setCanGuessLetter(false);
      setStatusMsg(`${t("Đoán đúng cả từ!")} +500`);
      advanceWord(true);
    } else {
      playGalaSfx("bad", soundRef.current);
      const nextH = hearts - 1;
      setHearts(nextH);
      setSolveInput("");
      if (nextH <= 0) {
        setSolveOpen(false);
        setGuessed(targetWord.split(""));
        setStatusMsg(`${t("Hết lượt!")} ${targetWord}`);
        advanceWord(false);
      } else {
        setStatusMsg(t("Từ đoán chưa chính xác!"));
      }
    }
  };

  if (!currentItem && !finished) return null;

  return (
    <div className="relative flex h-dvh w-screen flex-col overflow-hidden select-none bg-[#17060D] text-[#FFFDF9]">
      {/* Gala Stage Background */}
      <img
        src="/images/game-covers/magicwheel.jpg"
        alt=""
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-[#17060d]/65 via-[#17060d]/32 to-[#12040a]/88" />

      {/* Broadcast Frosted Header */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b border-amber-300/20 bg-[#1B070F]/70 px-4 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200/25 bg-black/25 text-amber-100 hover:bg-black/45"
              title={t("Quay lại")}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/35 bg-[#9F1239] px-3 py-1 text-xs font-extrabold text-amber-50">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>{t("Chiếc nón kì diệu")}</span>
          </div>
          <span className="rounded-full border border-amber-300/25 bg-black/35 px-3 py-1 text-xs font-bold text-amber-200 tabular-nums">
            {t("Từ")} {Math.min(index + 1, deck.length)}/{deck.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-full border border-rose-300/25 bg-black/35 px-2.5 py-1">
            {Array.from({ length: Math.max(0, hearts) }).map((_, i) => (
              <Heart key={i} className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
            ))}
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-black/40 px-3 py-1 text-xs font-bold text-amber-300 tabular-nums">
            <Trophy className="h-3.5 w-3.5" />
            <span>{score.toLocaleString("vi-VN")}</span>
          </div>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200/25 bg-black/25 text-amber-100 hover:bg-black/45"
              title={soundEnabled ? t("Tắt âm thanh") : t("Bật âm thanh")}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-amber-200/50" />}
            </button>
          )}
        </div>
      </header>

      {/* Main 2-Column Gala Layout */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-4 overflow-hidden px-4 py-3 sm:gap-7 sm:px-6 lg:grid-cols-[400px_1fr]">
        {/* Left: 440x440 Canvas Wheel */}
        <section className="flex flex-col items-center justify-center">
          <div className="relative flex h-[290px] w-[290px] items-center justify-center sm:h-[380px] sm:w-[380px]">
            <canvas ref={canvasRef} className="h-full w-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.65)]" />
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning || canGuessLetter || isWordRevealed}
              style={{ boxShadow: "0 5px 0 #78350F" }}
              className={`absolute flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#FEF3C7] text-xs font-black tracking-wide transition-transform sm:h-20 sm:w-20 sm:text-sm ${
                spinning || canGuessLetter || isWordRevealed
                  ? "cursor-not-allowed bg-stone-700 text-stone-300"
                  : "bg-gradient-to-b from-[#FDE68A] to-[#D97706] text-[#2A0C1B] hover:scale-105 active:translate-y-0.5"
              }`}
            >
              {spinning ? "..." : t("QUAY")}
            </button>
          </div>
          <div className="mt-2.5 rounded-full border border-amber-300/25 bg-black/45 px-4 py-1.5 text-center text-xs font-bold text-amber-200 backdrop-blur-md">
            {statusMsg || t("Bấm QUAY để nhận ô điểm thưởng!")}
          </div>
        </section>

        {/* Right: Cream Clue + Glowing Flip Board + Metal Keyboard */}
        {currentItem && (
          <section className="flex flex-col justify-center gap-3">
            {/* .cream-clue */}
            <div className="cream-clue rounded-2xl border-2 border-[#d4b07f] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] px-5 py-3.5 text-center text-[#2A1519] shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#9F1239] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-50">
                  {targetWord.length} {t("CHỮ CÁI")}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSpeech(targetWord.toLowerCase())}
                    className="inline-flex items-center gap-1 rounded-full border border-[#d4b07f] bg-white px-3 py-1 text-[11px] font-bold text-[#580C20] hover:bg-amber-50"
                  >
                    <Volume2 className="h-3 w-3 text-[#9F1239]" />
                    {t("Nghe gợi ý")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSolveOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#9F1239] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#881337]"
                  >
                    <Check className="h-3 w-3" />
                    {t("Đoán cả từ")}
                  </button>
                </div>
              </div>
              <h2 className="mt-2 font-serif text-xl font-extrabold sm:text-2xl">{currentItem.meaning}</h2>
              {currentItem.phonetic && (
                <p className="mt-0.5 font-mono text-xs text-[#7A5C58]">{currentItem.phonetic}</p>
              )}
            </div>

            {/* .flip-board */}
            <div className="flip-board flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 border-[#D97706]/65 bg-[#3A0F1E]/90 p-3.5 shadow-xl backdrop-blur-md sm:gap-2">
              {targetWord.split("").map((ch, i) => {
                const open = guessed.includes(ch);
                return (
                  <div
                    key={i}
                    style={open ? { boxShadow: "0 0 18px rgba(251, 191, 36, 0.55)" } : undefined}
                    className={`flex h-11 w-9 items-center justify-center rounded-xl border-2 text-lg font-black transition-all duration-300 sm:h-12 sm:w-11 sm:text-xl ${
                      open
                        ? "scale-[1.04] border-amber-300 bg-[#FFFDF9] text-[#9F1239]"
                        : "border-dashed border-amber-300/35 bg-black/25 text-transparent"
                    }`}
                  >
                    {open ? ch : ""}
                  </div>
                );
              })}
            </div>

            {/* Metal A-Z Keyboard */}
            <div className="grid grid-cols-9 gap-1.5">
              {ALPHABET.map((letter) => {
                const used = guessed.includes(letter);
                const hit = used && targetWord.includes(letter);
                return (
                  <button
                    key={letter}
                    type="button"
                    disabled={!canGuessLetter || used}
                    onClick={() => handleGuessLetter(letter)}
                    className={`h-9 rounded-lg border text-xs font-extrabold transition-all sm:h-10 sm:text-sm ${
                      hit
                        ? "border-emerald-300 bg-[#10b981] text-white"
                        : used
                          ? "border-white/10 bg-black/30 text-white/25"
                          : canGuessLetter
                            ? "border-amber-200/45 bg-gradient-to-b from-stone-200/20 to-stone-900/50 text-amber-50 hover:border-amber-300 hover:bg-amber-400 hover:text-[#2A0C1B]"
                            : "cursor-not-allowed border-white/10 bg-white/5 text-white/30"
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Solve Whole Word Modal */}
      {solveOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSolveSubmit}
            className="w-full max-w-sm rounded-3xl border border-[#D97706]/60 bg-[#240914] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-amber-200">{t("Đoán cả từ (+500 điểm)")}</h3>
              <button
                type="button"
                onClick={() => setSolveOpen(false)}
                className="rounded-full p-1 text-amber-200/70 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={solveInput}
              onChange={(e) => setSolveInput(e.target.value)}
              placeholder={t("Nhập toàn bộ từ tiếng Anh...")}
              className="mt-4 w-full rounded-xl border border-amber-300/40 bg-black/40 px-3.5 py-2.5 text-sm font-bold text-white placeholder:text-white/40 focus:border-amber-300 focus:outline-none"
            />
            <button
              type="submit"
              className="mt-4 w-full rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 py-2.5 text-sm font-extrabold text-[#2A0C1B]"
            >
              {t("Xác nhận")}
            </button>
          </form>
        </div>
      )}

      {/* Completion Modal */}
      {finished && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border-2 border-[#D97706]/60 bg-gradient-to-b from-[#2C0E1A] to-[#14050B] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-[#2A0C1B] shadow-lg">
              <Trophy className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-2xl font-extrabold">{t("Hoàn thành Chiếc nón kì diệu!")}</h3>
            <p className="mt-1 text-sm text-amber-200/80">
              {t("Bạn đã giải được")} {solvedCount}/{deck.length} {t("từ vựng.")}
            </p>
            <div className="mt-4 rounded-2xl border border-amber-300/30 bg-black/35 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-200/80">{t("Tổng điểm")}</p>
              <p className="mt-1 text-3xl font-extrabold text-amber-300 tabular-nums">
                {score.toLocaleString("vi-VN")}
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
                {t("Chơi lại")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
