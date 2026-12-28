"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Gauge,
  Hand,
  Keyboard,
  RotateCcw,
  Target,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { shuffle } from "@/lib/shuffle";
import { useT } from "@/lib/i18n/useT";

type FingerId =
  | "l-pinky"
  | "l-ring"
  | "l-middle"
  | "l-index"
  | "r-index"
  | "r-middle"
  | "r-ring"
  | "r-pinky"
  | "thumb";

interface KeyDef {
  id: string;
  label: string;
  match?: string; // lowercase char if typeable
  flex?: number; // relative width (1 = 1u)
  kind?: "alpha" | "mod" | "accent" | "space";
  finger?: FingerId;
}

const FINGER_META: Record<FingerId, { label: string; color: string }> = {
  "l-pinky": { label: "Ngón út trái", color: "#FB7185" },
  "l-ring": { label: "Ngón áp út trái", color: "#F59E0B" },
  "l-middle": { label: "Ngón giữa trái", color: "#10B981" },
  "l-index": { label: "Ngón trỏ trái", color: "#0EA5E9" },
  "r-index": { label: "Ngón trỏ phải", color: "#6366F1" },
  "r-middle": { label: "Ngón giữa phải", color: "#10B981" },
  "r-ring": { label: "Ngón áp út phải", color: "#F59E0B" },
  "r-pinky": { label: "Ngón út phải", color: "#FB7185" },
  thumb: { label: "Ngón cái", color: "#D97706" },
};

const KEYBOARD_65_ROWS: KeyDef[][] = [
  [
    { id: "esc", label: "ESC", kind: "accent", flex: 1 },
    { id: "1", label: "1", match: "1", kind: "alpha", flex: 1, finger: "l-pinky" },
    { id: "2", label: "2", match: "2", kind: "alpha", flex: 1, finger: "l-ring" },
    { id: "3", label: "3", match: "3", kind: "alpha", flex: 1, finger: "l-middle" },
    { id: "4", label: "4", match: "4", kind: "alpha", flex: 1, finger: "l-index" },
    { id: "5", label: "5", match: "5", kind: "alpha", flex: 1, finger: "l-index" },
    { id: "6", label: "6", match: "6", kind: "alpha", flex: 1, finger: "r-index" },
    { id: "7", label: "7", match: "7", kind: "alpha", flex: 1, finger: "r-index" },
    { id: "8", label: "8", match: "8", kind: "alpha", flex: 1, finger: "r-middle" },
    { id: "9", label: "9", match: "9", kind: "alpha", flex: 1, finger: "r-ring" },
    { id: "0", label: "0", match: "0", kind: "alpha", flex: 1, finger: "r-pinky" },
    { id: "-", label: "-", match: "-", kind: "alpha", flex: 1, finger: "r-pinky" },
    { id: "=", label: "=", match: "=", kind: "alpha", flex: 1, finger: "r-pinky" },
    { id: "bksp", label: "BKSP", kind: "mod", flex: 1.9 },
  ],
  [
    { id: "tab", label: "TAB", kind: "mod", flex: 1.4 },
    { id: "q", label: "Q", match: "q", kind: "alpha", flex: 1, finger: "l-pinky" },
    { id: "w", label: "W", match: "w", kind: "alpha", flex: 1, finger: "l-ring" },
    { id: "e", label: "E", match: "e", kind: "alpha", flex: 1, finger: "l-middle" },
    { id: "r", label: "R", match: "r", kind: "alpha", flex: 1, finger: "l-index" },
    { id: "t", label: "T", match: "t", kind: "alpha", flex: 1, finger: "l-index" },
    { id: "y", label: "Y", match: "y", kind: "alpha", flex: 1, finger: "r-index" },
    { id: "u", label: "U", match: "u", kind: "alpha", flex: 1, finger: "r-index" },
    { id: "i", label: "I", match: "i", kind: "alpha", flex: 1, finger: "r-middle" },
    { id: "o", label: "O", match: "o", kind: "alpha", flex: 1, finger: "r-ring" },
    { id: "p", label: "P", match: "p", kind: "alpha", flex: 1, finger: "r-pinky" },
    { id: "[", label: "[", match: "[", kind: "alpha", flex: 1, finger: "r-pinky" },
    { id: "]", label: "]", match: "]", kind: "alpha", flex: 1, finger: "r-pinky" },
    { id: "\\", label: "\\", match: "\\", kind: "mod", flex: 1.5 },
  ],
  [
    { id: "caps", label: "CAPS", kind: "mod", flex: 1.7 },
    { id: "a", label: "A", match: "a", kind: "alpha", flex: 1, finger: "l-pinky" },
    { id: "s", label: "S", match: "s", kind: "alpha", flex: 1, finger: "l-ring" },
    { id: "d", label: "D", match: "d", kind: "alpha", flex: 1, finger: "l-middle" },
    { id: "f", label: "F", match: "f", kind: "alpha", flex: 1, finger: "l-index" },
    { id: "g", label: "G", match: "g", kind: "alpha", flex: 1, finger: "l-index" },
    { id: "h", label: "H", match: "h", kind: "alpha", flex: 1, finger: "r-index" },
    { id: "j", label: "J", match: "j", kind: "alpha", flex: 1, finger: "r-index" },
    { id: "k", label: "K", match: "k", kind: "alpha", flex: 1, finger: "r-middle" },
    { id: "l", label: "L", match: "l", kind: "alpha", flex: 1, finger: "r-ring" },
    { id: ";", label: ";", match: ";", kind: "alpha", flex: 1, finger: "r-pinky" },
    { id: "'", label: "'", match: "'", kind: "alpha", flex: 1, finger: "r-pinky" },
    { id: "enter", label: "ENTER", kind: "accent", flex: 2.2 },
  ],
  [
    { id: "lshift", label: "SHIFT", kind: "mod", flex: 2.2 },
    { id: "z", label: "Z", match: "z", kind: "alpha", flex: 1, finger: "l-pinky" },
    { id: "x", label: "X", match: "x", kind: "alpha", flex: 1, finger: "l-ring" },
    { id: "c", label: "C", match: "c", kind: "alpha", flex: 1, finger: "l-middle" },
    { id: "v", label: "V", match: "v", kind: "alpha", flex: 1, finger: "l-index" },
    { id: "b", label: "B", match: "b", kind: "alpha", flex: 1, finger: "l-index" },
    { id: "n", label: "N", match: "n", kind: "alpha", flex: 1, finger: "r-index" },
    { id: "m", label: "M", match: "m", kind: "alpha", flex: 1, finger: "r-index" },
    { id: ",", label: ",", match: ",", kind: "alpha", flex: 1, finger: "r-middle" },
    { id: ".", label: ".", match: ".", kind: "alpha", flex: 1, finger: "r-ring" },
    { id: "/", label: "/", match: "/", kind: "alpha", flex: 1, finger: "r-pinky" },
    { id: "rshift", label: "SHIFT", kind: "mod", flex: 2.7 },
  ],
  [
    { id: "lctrl", label: "CTRL", kind: "mod", flex: 1.3 },
    { id: "win", label: "WIN", kind: "mod", flex: 1.2 },
    { id: "lalt", label: "ALT", kind: "mod", flex: 1.3 },
    { id: "space", label: "SPACE", match: " ", kind: "space", flex: 6.2, finger: "thumb" },
    { id: "ralt", label: "ALT", kind: "mod", flex: 1.2 },
    { id: "fn", label: "FN", kind: "mod", flex: 1.2 },
    { id: "rctrl", label: "CTRL", kind: "mod", flex: 1.5 },
  ],
];

const CHAR_TO_FINGER: Record<string, FingerId> = Object.fromEntries(
  KEYBOARD_65_ROWS.flat()
    .filter((k) => k.match && k.finger)
    .map((k) => [k.match!, k.finger!]),
);

const cleanHead = (word: string) =>
  word.split("=>")[0].split("=")[0].replace(/\([^)]*\)/g, "").trim();

// Synthesize warm mechanical "thock" sound with Web Audio API
function playMechanicalThock(kind: "key" | "space" | "error" | "complete") {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === "complete") {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.045);
        g.gain.setValueAtTime(0.08, now + i * 0.045);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.16);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + i * 0.045);
        osc.stop(now + i * 0.045 + 0.17);
      });
    } else if (kind === "error") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.linearRampToValueAtTime(95, now + 0.1);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } else {
      // Bottom-out thock oscillator
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      const baseFreq = kind === "space" ? 115 : 175 + Math.random() * 25;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.045);
      g.gain.setValueAtTime(kind === "space" ? 0.16 : 0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);

      // Short switch click transient (bandpass noise)
      const bufSize = Math.floor(ctx.sampleRate * 0.015);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = kind === "space" ? 1400 : 2200;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.08, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
      src.connect(filter).connect(ng).connect(ctx.destination);
      src.start(now);
    }
    window.setTimeout(() => ctx.close().catch(() => {}), 350);
  } catch {
    /* ignore audio errors */
  }
}

function HandGuideSvg({
  side,
  activeFinger,
  visible,
}: {
  side: "left" | "right";
  activeFinger: FingerId | null;
  visible: boolean;
}) {
  // Coordinates for left hand; mirrored for right hand
  const fingers: { id: FingerId; x: number; y: number; h: number }[] =
    side === "left"
      ? [
          { id: "l-pinky", x: 18, y: 24, h: 30 },
          { id: "l-ring", x: 34, y: 12, h: 40 },
          { id: "l-middle", x: 52, y: 6, h: 46 },
          { id: "l-index", x: 70, y: 13, h: 39 },
          { id: "thumb", x: 92, y: 42, h: 24 },
        ]
      : [
          { id: "thumb", x: 18, y: 42, h: 24 },
          { id: "r-index", x: 40, y: 13, h: 39 },
          { id: "r-middle", x: 58, y: 6, h: 46 },
          { id: "r-ring", x: 76, y: 12, h: 40 },
          { id: "r-pinky", x: 92, y: 24, h: 30 },
        ];

  return (
    <svg
      viewBox="0 0 110 88"
      aria-hidden="true"
      className={`h-14 w-20 transition-opacity duration-200 sm:h-16 sm:w-24 ${
        visible ? "opacity-90" : "opacity-25"
      }`}
    >
      {/* Palm */}
      <rect
        x="22"
        y="46"
        width="66"
        height="34"
        rx="14"
        fill="rgba(250, 245, 240, 0.08)"
        stroke="rgba(250, 245, 240, 0.25)"
        strokeWidth="1.4"
      />
      {/* Fingers */}
      {fingers.map((f) => {
        const isActive = activeFinger === f.id;
        return (
          <g key={f.id}>
            {isActive && (
              <circle
                cx={f.x}
                cy={f.y + 5}
                r="10"
                fill="none"
                stroke="#FCD34D"
                strokeWidth="1.5"
                className="animate-ping"
              />
            )}
            <rect
              x={f.x - 6}
              y={f.y}
              width="12"
              height={f.h}
              rx="6"
              fill={isActive ? "#9F1239" : "rgba(250, 245, 240, 0.12)"}
              stroke={isActive ? "#FCD34D" : "rgba(250, 245, 240, 0.28)"}
              strokeWidth={isActive ? "1.8" : "1.2"}
            />
          </g>
        );
      })}
    </svg>
  );
}

export function TenFingerTypingGame({
  wordPool,
  soundEnabled,
  onToggleSound,
  onSpeech,
  onWordAnswered,
  onBackToSetup,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onToggleSound?: () => void;
  onSpeech: (word: string) => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onBackToSetup?: () => void;
}) {
  const t = useT();
  const [deck, setDeck] = useState<SpacedWordItem[]>(() => shuffle(wordPool));
  const [idx, setIdx] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [wrongKey, setWrongKey] = useState<string | null>(null);
  const [wordMistakes, setWordMistakes] = useState(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [rightCount, setRightCount] = useState(0);
  const [weak, setWeak] = useState<SpacedWordItem[]>([]);
  const [finished, setFinished] = useState(false);
  const [wpm, setWpm] = useState(0);
  const [showFingerGuide, setShowFingerGuide] = useState(true);

  const startedAtRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const currentItem = deck[idx] ?? null;
  const targetText = useMemo(() => (currentItem ? cleanHead(currentItem.word) : ""), [currentItem]);
  const expectedChar = targetText[cursor] ?? "";
  const expectedLower = expectedChar.toLowerCase();
  const activeFinger: FingerId | null = expectedLower ? CHAR_TO_FINGER[expectedLower] ?? null : null;

  const startRound = useCallback(
    (customDeck?: SpacedWordItem[]) => {
      const nextDeck = shuffle(customDeck && customDeck.length > 0 ? customDeck : wordPool);
      setDeck(nextDeck);
      setIdx(0);
      setCursor(0);
      setPressedKey(null);
      setWrongKey(null);
      setWordMistakes(0);
      setTotalKeystrokes(0);
      setCorrectKeystrokes(0);
      setStreak(0);
      setMaxStreak(0);
      setRightCount(0);
      setWeak([]);
      setFinished(false);
      setWpm(0);
      startedAtRef.current = null;
      window.setTimeout(() => inputRef.current?.focus(), 30);
    },
    [wordPool],
  );

  // Live WPM ticker
  useEffect(() => {
    if (finished || startedAtRef.current === null) return;
    const timer = window.setInterval(() => {
      if (!startedAtRef.current) return;
      const mins = Math.max(0.05, (Date.now() - startedAtRef.current) / 60000);
      setWpm(Math.round(correctKeystrokes / 5 / mins));
    }, 450);
    return () => window.clearInterval(timer);
  }, [finished, correctKeystrokes]);

  const handleChar = useCallback(
    (ch: string) => {
      if (finished || !currentItem || !targetText) return;
      if (startedAtRef.current === null) startedAtRef.current = Date.now();

      const lower = ch.toLowerCase();
      setPressedKey(lower);
      window.setTimeout(() => setPressedKey((p) => (p === lower ? null : p)), 120);

      setTotalKeystrokes((k) => k + 1);

      if (lower === expectedLower) {
        if (soundEnabled) {
          playMechanicalThock(lower === " " ? "space" : "key");
        }
        setCorrectKeystrokes((k) => k + 1);
        setWrongKey(null);
        const nextCursor = cursor + 1;

        if (nextCursor >= targetText.length) {
          const clean = wordMistakes <= 1;
          if (soundEnabled) playMechanicalThock("complete");
          onSpeech(targetText);
          onWordAnswered?.(currentItem, clean);

          if (clean) {
            setRightCount((c) => c + 1);
            setStreak((s) => {
              const ns = s + 1;
              setMaxStreak((m) => Math.max(m, ns));
              return ns;
            });
          } else {
            setStreak(0);
            setWeak((w) => (w.some((x) => x.id === currentItem.id) ? w : [...w, currentItem]));
          }

          if (idx + 1 >= deck.length) {
            const mins = Math.max(0.05, (Date.now() - (startedAtRef.current ?? Date.now())) / 60000);
            setWpm(Math.round((correctKeystrokes + 1) / 5 / mins));
            setFinished(true);
          } else {
            setIdx((i) => i + 1);
            setCursor(0);
            setWordMistakes(0);
          }
        } else {
          setCursor(nextCursor);
        }
      } else {
        if (soundEnabled) playMechanicalThock("error");
        setWordMistakes((m) => m + 1);
        setStreak(0);
        setWrongKey(lower);
        window.setTimeout(() => setWrongKey(null), 240);
      }
    },
    [finished, currentItem, targetText, expectedLower, soundEnabled, cursor, wordMistakes, onSpeech, onWordAnswered, idx, deck.length, correctKeystrokes],
  );

  // Desktop keyboard capture
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished) return;
      if (e.key === "Tab" && currentItem) {
        e.preventDefault();
        onSpeech(targetText);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.length === 1) {
        e.preventDefault();
        handleChar(e.key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finished, currentItem, targetText, onSpeech, handleChar]);

  const accuracy = totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 100;
  const progressPct = deck.length ? ((idx + cursor / Math.max(1, targetText.length)) / deck.length) * 100 : 0;
  const activeFingerInfo = activeFinger ? FINGER_META[activeFinger] : null;

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="relative flex h-dvh w-screen flex-col overflow-hidden"
      style={{
        background:
          "radial-gradient(50% 45% at 15% 10%, rgba(255, 248, 235, 0.55), transparent 65%), linear-gradient(155deg, #EFE7DD 0%, #E4D8CA 52%, #D8C8B6 100%)",
      }}
    >
      {/* Mobile virtual keyboard fallback */}
      <input
        ref={inputRef}
        type="text"
        value=""
        onChange={(e) => {
          const val = e.target.value;
          if (val) handleChar(val[val.length - 1]);
        }}
        aria-label={t("Gõ từ theo bàn phím")}
        className="sr-only"
      />

      {/* 1. Single Compact HUD */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label={t("Quay lại")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/70 text-[#2F2326] transition-colors hover:bg-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#9F1239] text-white shadow-xs">
            <Keyboard className="h-4 w-4" />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-sm font-extrabold leading-tight text-[#2F2326]">{t("Luyện gõ 10 ngón")}</h1>
            <p className="text-[11px] font-medium text-[#6E5D57]">{t("Đặt ngón trỏ lên phím F & J")}</p>
          </div>
        </div>

        {/* Center Metrics Pill */}
        <div className="flex items-center gap-3 rounded-full border border-[#D6C6B6] bg-white/80 px-4 py-1.5 text-xs font-extrabold shadow-xs backdrop-blur-sm sm:gap-5 sm:text-sm">
          <span className="inline-flex items-center gap-1.5 tabular-nums text-[#2F2326]">
            <Gauge className="h-3.5 w-3.5 text-[#9F1239]" /> {wpm} <span className="text-[11px] font-semibold text-[#6E5D57]">WPM</span>
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums text-emerald-700">
            <Target className="h-3.5 w-3.5" /> {accuracy}%
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums text-amber-700">
            <Flame className="h-3.5 w-3.5" /> {streak}
          </span>
          <span className="tabular-nums text-[#6E5D57]">
            {idx + 1}/{deck.length}
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFingerGuide((v) => !v)}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
              showFingerGuide
                ? "border-[#9F1239]/30 bg-[#9F1239]/10 text-[#9F1239]"
                : "border-[#D6C6B6] bg-white/80 text-[#6E5D57]"
            }`}
          >
            <Hand className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{t("Chỉ dẫn ngón")}</span>
          </button>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={t("Bật/tắt âm thanh")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#D6C6B6] bg-white/80 text-[#2F2326] hover:bg-white"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          )}
        </div>
      </header>

      {/* Main Desk Stack */}
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col justify-between gap-3 px-4 pb-3 pt-1 sm:px-6">
        {/* 2. Tactile Cream Paper Prompt Card */}
        {currentItem && (
          <div
            className="relative overflow-hidden rounded-2xl border border-[#D6C6B6] px-6 py-4 text-center shadow-[0_12px_32px_-12px_rgba(47,35,38,0.14)] sm:py-5"
            style={{ background: "linear-gradient(180deg, #FFFDF9 0%, #FAF4ED 100%)" }}
          >
            {/* 4px top progress bar */}
            <div className="absolute inset-x-0 top-0 h-1 bg-[#E8DDD1]">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, progressPct)}%`,
                  background: "linear-gradient(90deg, #9F1239, #D97706)",
                }}
              />
            </div>

            <div className="flex items-center justify-center gap-2.5">
              <span className="rounded-md bg-[#9F1239]/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                {t("GÕ TỪ TIẾNG ANH")}
              </span>
              {currentItem.phonetic && (
                <span className="font-mono text-xs font-semibold text-[#6E5D57]/80">
                  {currentItem.phonetic}
                </span>
              )}
            </div>

            {/* Large Word */}
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1 font-mono text-3xl font-extrabold tracking-wide sm:text-5xl">
              {targetText.split("").map((ch, i) => {
                const isDone = i < cursor;
                const isCurrent = i === cursor;
                return (
                  <span
                    key={`${i}-${ch}`}
                    className={`inline-flex min-w-[0.65em] justify-center rounded-lg px-0.5 transition-colors ${
                      isDone
                        ? "text-emerald-700"
                        : isCurrent
                          ? "bg-[#9F1239]/12 text-[#9F1239] underline decoration-2 underline-offset-8 animate-pulse"
                          : "text-[#C5B6A8]"
                    }`}
                  >
                    {ch === " " ? "␣" : ch}
                  </span>
                );
              })}
            </div>

            <p className="mt-2.5 text-base font-bold text-[#2F2326] sm:text-lg">
              {currentItem.meaning}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onSpeech(targetText)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5D5C5] bg-white px-3 py-1 text-xs font-bold text-[#9F1239] hover:border-[#9F1239]"
              >
                <Volume2 className="h-3.5 w-3.5" /> {t("Nghe")} (Tab)
              </button>
              {activeFingerInfo && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D5C5] bg-white px-3 py-1 text-xs font-bold text-[#2F2326]">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: activeFingerInfo.color }}
                    aria-hidden="true"
                  />
                  {t(activeFingerInfo.label)} · {t("Phím")} {expectedChar === " " ? "SPACE" : expectedChar.toUpperCase()}
                </span>
              )}
            </div>
          </div>
        )}

        {/* 3. Dark Fabric Desk Mat + 65% Custom Tết Mechanical Keyboard + Translucent Hands */}
        <div
          className="relative flex min-h-0 flex-1 flex-col items-center justify-between rounded-[26px] px-3 pb-2 pt-4 shadow-[0_22px_50px_-18px_rgba(39,28,31,0.55)] sm:px-6 sm:pt-5"
          style={{
            background:
              "repeating-linear-gradient(45deg, rgba(255,255,255,0.015) 0px, rgba(255,255,255,0.015) 2px, transparent 2px, transparent 6px), linear-gradient(180deg, #332629 0%, #271C1F 100%)",
          }}
        >
          {/* Brass Desk Mat Label */}
          <span className="pointer-events-none absolute right-5 top-2.5 text-[9px] font-extrabold tracking-[0.22em] text-[#D97706]/65">
            STUDYFORWARD · TẾT EDITION
          </span>

          {/* 65% CNC Walnut/Espresso Case */}
          <div
            className="w-full max-w-[820px] rounded-2xl p-2 sm:p-2.5"
            style={{
              background: "linear-gradient(180deg, #3A2B2E 0%, #1D1416 100%)",
              boxShadow: "0 10px 0 #160F11, 0 18px 30px rgba(0,0,0,0.45)",
            }}
          >
            {/* Switch Plate */}
            <div className="flex flex-col gap-1.5 rounded-xl border border-[#D97706]/25 bg-[#1B1214] p-2 sm:gap-2 sm:p-2.5">
              {KEYBOARD_65_ROWS.map((row, rIdx) => (
                <div key={rIdx} className="flex w-full gap-1 sm:gap-1.5">
                  {row.map((k) => {
                    const isTarget = k.match !== undefined && expectedLower === k.match;
                    const isPressed = k.match !== undefined && pressedKey === k.match;
                    const isWrong = k.match !== undefined && wrongKey === k.match;
                    const isHoming = k.id === "f" || k.id === "j";
                    const fingerColor = k.finger ? FINGER_META[k.finger].color : undefined;

                    const bgStyle = isTarget
                      ? "linear-gradient(180deg, #BE123C 0%, #9F1239 100%)"
                      : isWrong
                        ? "linear-gradient(180deg, #FCA5A5 0%, #EF4444 100%)"
                        : k.kind === "accent"
                          ? "linear-gradient(180deg, #BE123C 0%, #9F1239 55%, #881337 100%)"
                          : k.kind === "mod"
                            ? "linear-gradient(180deg, #DFD2C4 0%, #C2B2A2 100%)"
                            : "linear-gradient(180deg, #FCF9F5 0%, #E8DDD1 100%)";

                    const lipColor =
                      isTarget || k.kind === "accent"
                        ? "#6B0D26"
                        : k.kind === "mod"
                          ? "#9E8F80"
                          : "#BFB1A2";

                    const textColor =
                      isTarget || isWrong || k.kind === "accent" ? "#FFF7ED" : "#2F2326";

                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => {
                          if (k.match) handleChar(k.match);
                        }}
                        style={{
                          flex: k.flex ?? 1,
                          background: bgStyle,
                          color: textColor,
                          boxShadow: isPressed
                            ? `0 1px 0 ${lipColor}`
                            : isTarget
                              ? `0 5px 0 ${lipColor}, 0 0 18px rgba(245,158,11,0.58)`
                              : `0 5px 0 ${lipColor}`,
                          transform: isPressed
                            ? "translateY(4px)"
                            : isWrong
                              ? "translateX(3px)"
                              : "translateY(0)",
                        }}
                        className="relative flex h-8 cursor-pointer select-none items-center justify-center rounded-lg border-t border-white/50 font-mono text-[10px] font-extrabold transition-all duration-75 sm:h-10 sm:text-xs"
                      >
                        <span>{k.label}</span>
                        {/* Finger zone dot */}
                        {showFingerGuide && fingerColor && k.kind === "alpha" && (
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: fingerColor }}
                            className="absolute right-1 top-1 h-1 w-1 rounded-full opacity-85"
                          />
                        )}
                        {/* Homing bar on F & J */}
                        {isHoming && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1 h-[2px] w-3 rounded-full bg-current opacity-60"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* 4. Translucent Left & Right Hand Guides on Wrist Rest */}
          <div className="flex w-full max-w-md items-center justify-between pt-2">
            <HandGuideSvg side="left" activeFinger={activeFinger} visible={showFingerGuide} />
            <span className="text-[11px] font-semibold text-[#FAF5F0]/55">
              {t("Gõ trực tiếp trên bàn phím của bạn")}
            </span>
            <HandGuideSvg side="right" activeFinger={activeFinger} visible={showFingerGuide} />
          </div>
        </div>
      </div>

      {/* Completion Tết Modal */}
      {finished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#E5D5C5] bg-[#FAF5F0] shadow-2xl">
            <div className="border-b border-[#E6D6C8] bg-gradient-to-br from-[#F3EAE3] via-[#FAF5F0] to-amber-50/70 px-6 py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-white shadow-md">
                <Trophy className="h-7 w-7 text-[#FDE68A]" />
              </div>
              <h2 className="mt-3 text-2xl font-extrabold text-[#1F1215]">
                {rightCount === deck.length ? t("Trọn vẹn!") : t("Làm tốt lắm!")}
              </h2>
              <p className="mt-1 text-sm text-[#6E5659]">
                {weak.length ? t("Còn {n} từ nên xem lại.", { n: weak.length }) : t("Bạn nhớ hết các từ trong lượt này.")}
              </p>
            </div>

            <div className="space-y-4 p-6">
              <dl className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3">
                  <dt className="text-[11px] font-bold uppercase text-[#6E5659]">WPM</dt>
                  <dd className="mt-0.5 text-xl font-black tabular-nums text-[#8C2332]">{wpm}</dd>
                </div>
                <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3">
                  <dt className="text-[11px] font-bold uppercase text-[#6E5659]">{t("Chính xác")}</dt>
                  <dd className="mt-0.5 text-xl font-black tabular-nums text-emerald-700">{accuracy}%</dd>
                </div>
                <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3">
                  <dt className="text-[11px] font-bold uppercase text-[#6E5659]">{t("Chuỗi cao nhất")}</dt>
                  <dd className="mt-0.5 text-xl font-black tabular-nums text-[#D97706]">{maxStreak}x</dd>
                </div>
              </dl>

              {weak.length > 0 ? (
                <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {weak.map((w, i) => (
                    <li key={`${w.id}-${i}`} className="flex items-center gap-3 rounded-xl border border-[#E5D5C5] bg-white px-3.5 py-2 text-sm">
                      <span className="font-bold text-[#1F1215]">{w.word}</span>
                      <span className="min-w-0 flex-1 truncate text-[#6E5659]">{w.meaning}</span>
                      <button
                        type="button"
                        onClick={() => onSpeech(cleanHead(w.word))}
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
                    className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center rounded-xl bg-[#F3EAE3] px-4 text-sm font-bold text-[#7A1B2E] hover:bg-[#E9DDD3]"
                  >
                    {t("Chọn trò khác")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startRound(weak.length > 0 ? weak : undefined)}
                  className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9F1239] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#7A1B2E]"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t("Luyện vòng mới")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
