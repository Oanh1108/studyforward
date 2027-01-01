"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Heart,
  Keyboard,
  MousePointerClick,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { shuffle } from "@/lib/shuffle";
import { useT } from "@/lib/i18n/useT";
import { playEffectSound } from "./shared";

type PlayMode = "choice" | "type";
type SpeedMode = "fast" | "medium";
type QuestionField = "meaning" | "ipa";

interface FallingDrop {
  uid: string;
  item: SpacedWordItem;
  lane: number;
  x: number; // % (18, 39, 61, 82)
  y: number; // % (0..100)
  speed: number; // % per second
}

interface FloatingXp {
  id: number;
  x: number;
  y: number;
  text: string;
}

const MAX_LIVES = 3;
const MAX_ACTIVE_DROPS = 4;
const LANES = [18, 39, 61, 82] as const;

const RAIN_STREAKS = Array.from({ length: 34 }, (_, i) => ({
  left: ((i * 29 + 7) % 96) + 2,
  top: ((i * 43 + 11) % 85) + 2,
  height: 22 + (i % 4) * 11,
  opacity: 0.08 + (i % 5) * 0.024,
}));

const BOKEH_DOTS = [
  { left: 12, top: 18, size: 10, opacity: 0.16 },
  { left: 31, top: 28, size: 6, opacity: 0.12 },
  { left: 54, top: 14, size: 12, opacity: 0.14 },
  { left: 76, top: 24, size: 8, opacity: 0.15 },
  { left: 88, top: 42, size: 7, opacity: 0.11 },
  { left: 22, top: 56, size: 9, opacity: 0.1 },
];

const cleanHead = (word: string) =>
  word.split("=>")[0].split("=")[0].replace(/\([^)]*\)/g, "").trim();

const promptValue = (item: SpacedWordItem, field: QuestionField): string => {
  if (field === "ipa") return item.phonetic?.trim() || item.meaning;
  return item.meaning;
};

function createInitialWave(deck: SpacedWordItem[], speedMode: SpeedMode): { drops: FallingDrop[]; nextIdx: number } {
  const count = Math.min(3, deck.length);
  const laneOrder = shuffle([0, 1, 2, 3]);
  const initialY = [4, 16, 30];
  const baseSpeed = speedMode === "fast" ? 11.5 : 8.5;
  const drops: FallingDrop[] = [];

  for (let i = 0; i < count; i++) {
    const lane = laneOrder[i];
    drops.push({
      uid: `${deck[i].id}-init-${i}-${Date.now()}`,
      item: deck[i],
      lane,
      x: LANES[lane],
      y: initialY[i],
      speed: baseSpeed + (i % 2) * 1.1,
    });
  }
  return { drops, nextIdx: count };
}

export function WordRainGame({
  wordPool,
  soundEnabled,
  onToggleSound,
  onSpeech,
  onWordAnswered,
  onBackToSetup,
  initialQuestionField = "meaning",
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onToggleSound?: () => void;
  onSpeech: (word: string) => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onBackToSetup?: () => void;
  initialQuestionField?: QuestionField;
}) {
  const t = useT();
  const hasIpa = useMemo(() => wordPool.some((w) => !!w.phonetic?.trim()), [wordPool]);

  const [deck, setDeck] = useState<SpacedWordItem[]>(() => shuffle(wordPool));
  const [mode, setMode] = useState<PlayMode>("choice");
  const [speedMode, setSpeedMode] = useState<SpeedMode>("fast");
  const [questionField, setQuestionField] = useState<QuestionField>(
    initialQuestionField === "ipa" && hasIpa ? "ipa" : "meaning",
  );
  const [paused, setPaused] = useState(false);

  const initWave = useMemo(() => createInitialWave(deck, "fast"), [deck]);
  const [drops, setDrops] = useState<FallingDrop[]>(() => initWave.drops);
  const [targetUid, setTargetUid] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [rightCount, setRightCount] = useState(0);
  const [weak, setWeak] = useState<SpacedWordItem[]>([]);
  const [finished, setFinished] = useState(false);
  const [floaters, setFloaters] = useState<FloatingXp[]>([]);
  const [shaking, setShaking] = useState(false);
  const [choiceFeedback, setChoiceFeedback] = useState<{ opt: string; ok: boolean } | null>(null);

  const simRef = useRef<{
    drops: FallingDrop[];
    nextIdx: number;
    nextSpawnDelay: number;
    lastSpawn: number;
    lives: number;
  }>({
    drops: initWave.drops,
    nextIdx: initWave.nextIdx,
    nextSpawnDelay: 1350,
    lastSpawn: performance.now(),
    lives: MAX_LIVES,
  });

  const deckRef = useRef(deck);
  const speedRef = useRef(speedMode);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    deckRef.current = deck;
  }, [deck]);

  useEffect(() => {
    speedRef.current = speedMode;
  }, [speedMode]);

  const spawnDelayFor = (sp: SpeedMode) =>
    sp === "fast" ? 1150 + Math.random() * 600 : 1750 + Math.random() * 700;

  const startRound = useCallback(
    (customDeck?: SpacedWordItem[]) => {
      const nextDeck = shuffle(customDeck && customDeck.length > 0 ? customDeck : wordPool);
      const wave = createInitialWave(nextDeck, speedRef.current);
      setDeck(nextDeck);
      deckRef.current = nextDeck;
      simRef.current = {
        drops: wave.drops,
        nextIdx: wave.nextIdx,
        nextSpawnDelay: spawnDelayFor(speedRef.current),
        lastSpawn: performance.now(),
        lives: MAX_LIVES,
      };
      setDrops(wave.drops);
      setTargetUid(null);
      setTyped("");
      setLives(MAX_LIVES);
      setScore(0);
      setStreak(0);
      setMaxStreak(0);
      setRightCount(0);
      setWeak([]);
      setFinished(false);
      setPaused(false);
      setFloaters([]);
      setChoiceFeedback(null);
    },
    [wordPool],
  );

  // Main 60fps simulation loop (purely driven via simRef for React StrictMode safety)
  useEffect(() => {
    if (finished || paused || deck.length === 0) return;

    let raf = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;
      const moved: FallingDrop[] = [];
      const missedItems: SpacedWordItem[] = [];

      for (const d of sim.drops) {
        const ny = d.y + d.speed * dt;
        if (ny >= 94) {
          missedItems.push(d.item);
        } else {
          moved.push({ ...d, y: ny });
        }
      }

      if (missedItems.length > 0) {
        if (soundEnabled) playEffectSound("wrong");
        for (const item of missedItems) {
          onWordAnswered?.(item, false);
        }
        setWeak((w) => {
          const seen = new Set(w.map((x) => x.id));
          const added = missedItems.filter((x) => !seen.has(x.id));
          return added.length ? [...w, ...added] : w;
        });
        setStreak(0);
        setShaking(true);
        window.setTimeout(() => setShaking(false), 320);

        const nextLives = Math.max(0, sim.lives - missedItems.length);
        sim.lives = nextLives;
        setLives(nextLives);
        if (nextLives <= 0) {
          sim.drops = [];
          setDrops([]);
          setFinished(true);
          return;
        }
      }

      // Spawn next drop in an open lane (no existing drop with y < 26% in that lane)
      const hasMore = sim.nextIdx < deckRef.current.length;
      const timeReady = moved.length === 0 || now - sim.lastSpawn >= sim.nextSpawnDelay;

      if (hasMore && moved.length < MAX_ACTIVE_DROPS && timeReady) {
        const availableLanes = [0, 1, 2, 3].filter(
          (lane) => !moved.some((d) => d.lane === lane && d.y < 26),
        );
        if (availableLanes.length > 0) {
          const lane = availableLanes[Math.floor(Math.random() * availableLanes.length)];
          const item = deckRef.current[sim.nextIdx];
          const progress = sim.nextIdx / Math.max(1, deckRef.current.length);
          sim.nextIdx += 1;
          sim.lastSpawn = now;
          sim.nextSpawnDelay = spawnDelayFor(speedRef.current);

          const baseSpeed = speedRef.current === "fast" ? 11.5 + progress * 4.2 : 8.5 + progress * 3.0;
          moved.push({
            uid: `${item.id}-${sim.nextIdx}-${Math.round(now)}`,
            item,
            lane,
            x: LANES[lane],
            y: 4,
            speed: baseSpeed,
          });
        }
      }

      sim.drops = moved;
      setDrops(moved);

      if (sim.nextIdx >= deckRef.current.length && moved.length === 0) {
        setFinished(true);
        return;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [finished, paused, deck.length, soundEnabled, onWordAnswered]);

  // Lowest falling drop is auto-targeted
  const activeDrop = useMemo(() => {
    if (drops.length === 0) return null;
    const found = targetUid ? drops.find((d) => d.uid === targetUid) : null;
    if (found) return found;
    return drops.reduce((lowest, d) => (d.y > lowest.y ? d : lowest), drops[0]);
  }, [drops, targetUid]);

  const activeUid = activeDrop?.uid ?? null;
  const activeItemId = activeDrop?.item.id ?? null;
  const activePrompt = activeDrop ? promptValue(activeDrop.item, questionField) : null;

  // Build 4 options only when target word or questionField changes
  const choiceOptions = useMemo(() => {
    if (!activeUid || !activeItemId || !activePrompt) return [];
    const distractors = wordPool
      .filter((w) => w.id !== activeItemId && promptValue(w, questionField) !== activePrompt)
      .map((w) => promptValue(w, questionField));
    const uniqueDistractors = [...new Set(distractors)];
    const picked = shuffle(uniqueDistractors).slice(0, 3);
    return shuffle([activePrompt, ...picked]);
  }, [activeUid, activeItemId, activePrompt, questionField, wordPool]);

  const addFloater = useCallback((x: number, y: number, xp: number) => {
    const id = Date.now() + Math.random();
    setFloaters((prev) => [...prev, { id, x, y, text: `+${xp} XP` }]);
    window.setTimeout(() => {
      setFloaters((prev) => prev.filter((f) => f.id !== id));
    }, 750);
  }, []);

  const handleCorrectHit = useCallback(
    (drop: FallingDrop) => {
      if (soundEnabled) playEffectSound("correct");
      onWordAnswered?.(drop.item, true);
      const remaining = simRef.current.drops.filter((d) => d.uid !== drop.uid);
      simRef.current.drops = remaining;
      setDrops(remaining);
      setTargetUid(null);
      setTyped("");
      setRightCount((c) => c + 1);
      const nextStreak = streak + 1;
      const gained = 10 + nextStreak * 2;
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
      setScore((sc) => sc + gained);
      addFloater(drop.x, drop.y, gained);
    },
    [soundEnabled, onWordAnswered, streak, addFloater],
  );

  const handleWrongAttempt = useCallback(
    (drop: FallingDrop) => {
      if (soundEnabled) playEffectSound("wrong");
      setStreak(0);
      const nudged = simRef.current.drops.map((d) =>
        d.uid === drop.uid ? { ...d, y: Math.min(88, d.y + 6) } : d,
      );
      simRef.current.drops = nudged;
      setDrops(nudged);
    },
    [soundEnabled],
  );

  const pickOption = useCallback(
    (opt: string) => {
      if (!activeDrop || paused || finished) return;
      const targetVal = promptValue(activeDrop.item, questionField);
      const isOk = opt === targetVal;
      setChoiceFeedback({ opt, ok: isOk });
      window.setTimeout(() => setChoiceFeedback(null), 260);
      if (isOk) {
        handleCorrectHit(activeDrop);
      } else {
        handleWrongAttempt(activeDrop);
      }
    },
    [activeDrop, paused, finished, questionField, handleCorrectHit, handleWrongAttempt],
  );

  // Typing mode matches ANY falling drop on screen
  const handleTypedChange = (val: string) => {
    setTyped(val);
    if (paused || finished) return;
    const norm = val.trim().toLowerCase();
    if (!norm) return;
    const matched = simRef.current.drops.find(
      (d) => cleanHead(d.item.word).toLowerCase() === norm,
    );
    if (matched) {
      handleCorrectHit(matched);
    }
  };

  // Keyboard shortcuts: 1-4, Tab (speak), Esc/Space (pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished) return;
      const target = e.target as HTMLElement | null;
      const inInput = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";

      if (e.key === "Escape" || (e.key === " " && !inInput)) {
        e.preventDefault();
        setPaused((p) => !p);
        return;
      }
      if (paused) return;

      if (e.key === "Tab" && activeDrop) {
        e.preventDefault();
        onSpeech(cleanHead(activeDrop.item.word));
        return;
      }
      if (mode === "choice" && ["1", "2", "3", "4"].includes(e.key)) {
        const opt = choiceOptions[Number(e.key) - 1];
        if (opt) {
          e.preventDefault();
          pickOption(opt);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finished, paused, mode, choiceOptions, pickOption, activeDrop, onSpeech]);

  useEffect(() => {
    if (mode === "type" && !paused && !finished) {
      inputRef.current?.focus();
    }
  }, [mode, paused, finished]);

  const anyNearDanger = drops.some((d) => d.y > 72);
  const percent = deck.length ? Math.round((rightCount / deck.length) * 100) : 0;

  return (
    <div className={`flex h-dvh w-full flex-col overflow-hidden bg-[#1A0A0E] ${shaking ? "translate-x-1" : ""} transition-transform duration-75`}>
      {/* 1 & 2. Tết Night Sky Arena with Blended Floating HUD */}
      <div className="relative min-h-0 flex-1 overflow-hidden select-none bg-[#1A0A0E]">
        <img
          src="/images/game-covers/wordrain.jpg"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1A0A0E]/55 via-[#1A0A0E]/25 to-[#2C1018]/65"
        />

        {/* Single Unified Tết HUD blended into night sky */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-16 items-center justify-between gap-2 bg-gradient-to-b from-[#1A0A0E]/50 via-[#1A0A0E]/15 to-transparent px-3 sm:px-5">
          <div className="pointer-events-auto flex min-w-0 items-center gap-2.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] sm:gap-4">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label={t("Quay lại")}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#FAF5F0]/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="hidden truncate text-sm font-extrabold text-[#FAF5F0] sm:block sm:text-base">
            {t("Mưa từ vựng")}
          </h1>

          {/* Lives */}
          <div className="flex items-center gap-1" aria-label={t("Mạng còn")}>
            {Array.from({ length: MAX_LIVES }).map((_, i) => (
              <Heart
                key={i}
                className={`h-4 w-4 transition-all ${
                  i < lives ? "fill-[#FB7185] text-[#FB7185]" : "text-white/20"
                }`}
              />
            ))}
          </div>

          {/* XP */}
          <span className="text-xs font-extrabold tabular-nums text-[#FAF5F0] sm:text-sm">
            {score} <span className="text-[11px] font-semibold text-[#F59E0B]">XP</span>
          </span>

          {/* Combo */}
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#D97706]/25 px-2.5 py-0.5 text-xs font-extrabold text-[#FCD34D] ring-1 ring-[#D97706]/50">
              <Flame className="h-3.5 w-3.5 text-[#F59E0B]" /> {streak}x
            </span>
          )}

          {/* Progress */}
          <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold tabular-nums text-[#FAF5F0]/85 md:inline-flex">
            {t("Đã vượt qua")}: {rightCount}/{deck.length}
          </span>
        </div>

        {/* Right Controls */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] sm:gap-2">
          {/* Mode: Chọn đáp án | Gõ từ */}
          <div className="inline-flex rounded-xl border border-white/10 bg-black/25 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setMode("choice")}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 transition-colors ${
                mode === "choice" ? "bg-[#FAF5F0] text-[#8C2332]" : "text-[#FAF5F0]/75 hover:text-white"
              }`}
            >
              <MousePointerClick className="h-3 w-3" />
              <span className="hidden sm:inline">{t("Chọn đáp án")}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("type")}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 transition-colors ${
                mode === "type" ? "bg-[#FAF5F0] text-[#8C2332]" : "text-[#FAF5F0]/75 hover:text-white"
              }`}
            >
              <Keyboard className="h-3 w-3" />
              <span className="hidden sm:inline">{t("Gõ từ")}</span>
            </button>
          </div>

          {/* Speed: Nhanh | Vừa */}
          <div className="hidden rounded-xl border border-white/10 bg-black/25 p-0.5 text-[11px] font-bold sm:inline-flex">
            <button
              type="button"
              onClick={() => setSpeedMode("fast")}
              className={`cursor-pointer rounded-lg px-2 py-1 transition-colors ${
                speedMode === "fast" ? "bg-[#D97706] text-white" : "text-[#FAF5F0]/75 hover:text-white"
              }`}
            >
              {t("Nhanh")}
            </button>
            <button
              type="button"
              onClick={() => setSpeedMode("medium")}
              className={`cursor-pointer rounded-lg px-2 py-1 transition-colors ${
                speedMode === "medium" ? "bg-[#D97706] text-white" : "text-[#FAF5F0]/75 hover:text-white"
              }`}
            >
              {t("Vừa")}
            </button>
          </div>

          {/* Question field: Nghĩa | IPA */}
          <div className="inline-flex rounded-xl border border-white/10 bg-black/25 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setQuestionField("meaning")}
              className={`cursor-pointer rounded-lg px-2 py-1 transition-colors ${
                questionField === "meaning" ? "bg-[#9F1239] text-white" : "text-[#FAF5F0]/75 hover:text-white"
              }`}
            >
              {t("Nghĩa")}
            </button>
            <button
              type="button"
              onClick={() => setQuestionField("ipa")}
              disabled={!hasIpa}
              title={!hasIpa ? t("Bộ từ này chưa có dữ liệu IPA") : undefined}
              className={`cursor-pointer rounded-lg px-2 py-1 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                questionField === "ipa" ? "bg-[#9F1239] text-white" : "text-[#FAF5F0]/75 hover:text-white"
              }`}
            >
              IPA
            </button>
          </div>

          {/* Sound Toggle */}
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={t("Bật/tắt âm thanh")}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-black/25 text-[#FAF5F0]/80 hover:text-white"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          )}

          {/* Pause */}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? t("Tiếp tục") : t("Tạm dừng")}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-black/25 text-[#FAF5F0]/80 hover:text-white"
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
        </div>
      </header>
        {/* Subtle slanted rain streaks */}
        {RAIN_STREAKS.map((r, i) => (
          <span
            key={i}
            aria-hidden="true"
            style={{
              left: `${r.left}%`,
              top: `${r.top}%`,
              height: `${r.height}px`,
              opacity: r.opacity,
            }}
            className="pointer-events-none absolute w-[1.5px] rotate-[12deg] rounded-full bg-gradient-to-b from-transparent via-[#FDE68A] to-transparent"
          />
        ))}

        {/* Soft gold bokeh dots */}
        {BOKEH_DOTS.map((b, i) => (
          <span
            key={i}
            aria-hidden="true"
            style={{
              left: `${b.left}%`,
              top: `${b.top}%`,
              width: `${b.size}px`,
              height: `${b.size}px`,
              opacity: b.opacity,
            }}
            className="pointer-events-none absolute rounded-full bg-[#F59E0B] blur-[1px]"
          />
        ))}

        {/* Falling Word Pills across 4 lanes */}
        {drops.map((d) => {
          const isTarget = activeDrop?.uid === d.uid;
          const label = mode === "type" ? promptValue(d.item, questionField) : cleanHead(d.item.word);
          return (
            <button
              key={d.uid}
              type="button"
              onClick={() => {
                setTargetUid(d.uid);
                onSpeech(cleanHead(d.item.word));
              }}
              style={{ left: `${d.x}%`, top: `${d.y}%`, transform: "translate(-50%, -50%)" }}
              className={`absolute flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2 text-sm transition-shadow ${
                isTarget
                  ? "z-20 border-2 border-[#D97706] bg-[#FAF5F0] font-extrabold text-[#8C2332] shadow-[0_0_24px_rgba(245,158,11,0.45)]"
                  : "z-10 border border-[#FAF5F0]/20 bg-[#2B1118]/85 font-bold text-[#FAF5F0] backdrop-blur-sm hover:border-[#F59E0B]/60"
              }`}
            >
              {isTarget && (
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#9F1239]" aria-hidden="true" />
              )}
              <span className="max-w-[160px] truncate">{label}</span>
            </button>
          );
        })}

        {/* Floating +XP Popups */}
        {floaters.map((f) => (
          <span
            key={f.id}
            style={{ left: `${f.x}%`, top: `${f.y}%`, transform: "translate(-50%, -100%)" }}
            className="pointer-events-none absolute z-30 animate-bounce text-sm font-black text-[#FCD34D] drop-shadow"
          >
            {f.text}
          </span>
        ))}

        {/* Danger Horizon Line */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-[#9F1239] via-[#F59E0B] to-[#9F1239] transition-opacity ${
            anyNearDanger ? "animate-pulse opacity-100 shadow-[0_0_16px_rgba(245,158,11,0.7)]" : "opacity-70"
          }`}
        />
      </div>

      {/* 3. Tết Cream Paper Answer Panel */}
      <div className="shrink-0 border-t border-[#E6D6C8] bg-[#FAF5F0] px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="mx-auto max-w-4xl">
          {mode === "choice" ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold text-[#6E5659] sm:text-sm">
                  {activeDrop
                    ? questionField === "ipa"
                      ? t("Chọn phiên âm IPA đúng cho từ đang chọn (phím 1–4):")
                      : t("Chọn nghĩa đúng cho từ đang chọn (phím 1–4):")
                    : t("Đang chờ từ tiếp theo...")}
                </p>
                {activeDrop && (
                  <button
                    type="button"
                    onClick={() => onSpeech(cleanHead(activeDrop.item.word))}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#E5D5C5] bg-white px-3 py-1 text-xs font-bold text-[#8C2332] transition-colors hover:border-[#9F1239] hover:bg-rose-50"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> {t("Nghe")} (Tab)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {choiceOptions.map((opt, idx) => {
                  const fb = choiceFeedback?.opt === opt ? choiceFeedback : null;
                  return (
                    <button
                      key={`${opt}-${idx}`}
                      type="button"
                      disabled={!activeDrop || paused || finished}
                      onClick={() => pickOption(opt)}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-sm font-bold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                        fb
                          ? fb.ok
                            ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                            : "border-[#9F1239] bg-rose-50 text-[#8C2332] -translate-x-0.5"
                          : "border-[#E5D5C5] bg-white text-[#1F1215] hover:border-[#9F1239] hover:bg-[#FFFDFB]"
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F3EAE3] text-xs font-extrabold text-[#8C2332]">
                        {idx + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <input
                ref={inputRef}
                type="text"
                value={typed}
                onChange={(e) => handleTypedChange(e.target.value)}
                disabled={paused || finished}
                placeholder={t("Gõ từ tương ứng với nghĩa đang rơi...")}
                className="h-12 flex-1 rounded-xl border border-[#E5D5C5] bg-white px-4 text-sm font-bold text-[#1F1215] outline-none transition-colors focus:border-[#9F1239] focus:ring-2 focus:ring-[#9F1239]/15"
              />
              {activeDrop && (
                <button
                  type="button"
                  onClick={() => onSpeech(cleanHead(activeDrop.item.word))}
                  title={t("Nghe gợi ý")}
                  className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E5D5C5] bg-white text-[#8C2332] hover:border-[#9F1239] hover:bg-rose-50"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 4. Tết Modals: Pause or Round Finished / Out of Lives */}
      {(paused || finished) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          {paused && !finished ? (
            <div className="w-full max-w-sm rounded-3xl border border-[#E5D5C5] bg-[#FAF5F0] p-6 text-center shadow-2xl">
              <p className="text-xl font-extrabold text-[#1F1215]">{t("Đang tạm dừng")}</p>
              <p className="mt-1 text-sm text-[#6E5659]">
                {t("Đã vượt qua")}: {rightCount}/{deck.length}
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9F1239] text-sm font-bold text-white transition-colors hover:bg-[#7A1B2E]"
                >
                  <Play className="h-4 w-4 fill-current" /> {t("Tiếp tục")}
                </button>
                {onBackToSetup && (
                  <button
                    type="button"
                    onClick={onBackToSetup}
                    className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-[#E5D5C5] bg-white text-sm font-bold text-[#1F1215] hover:bg-[#F3EAE3]"
                  >
                    {t("Chọn trò khác")}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#E5D5C5] bg-[#FAF5F0] shadow-2xl">
              <div className="border-b border-[#E6D6C8] bg-gradient-to-br from-[#F3EAE3] via-[#FAF5F0] to-amber-50/70 px-6 py-6 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-white shadow-md">
                  {lives === 0 ? <Heart className="h-7 w-7" /> : <Trophy className="h-7 w-7 text-[#FDE68A]" />}
                </div>
                <h2 className="mt-3 text-2xl font-extrabold text-[#1F1215]">
                  {percent === 100
                    ? t("Trọn vẹn!")
                    : percent >= 70
                      ? t("Làm tốt lắm!")
                      : percent >= 40
                        ? t("Đang tiến bộ!")
                        : t("Ôn thêm một lượt nhé!")}
                </h2>
                <p className="mt-1 text-sm text-[#6E5659]">
                  {weak.length
                    ? t("Còn {n} từ nên xem lại.", { n: weak.length })
                    : t("Bạn nhớ hết các từ trong lượt này.")}
                </p>
              </div>

              <div className="space-y-4 p-6">
                <dl className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3">
                    <dt className="text-[11px] font-bold uppercase text-[#6E5659]">{t("Điểm")}</dt>
                    <dd className="mt-0.5 text-xl font-black tabular-nums text-[#8C2332]">{score}</dd>
                  </div>
                  <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3">
                    <dt className="text-[11px] font-bold uppercase text-[#6E5659]">{t("Combo tối đa")}</dt>
                    <dd className="mt-0.5 text-xl font-black tabular-nums text-[#D97706]">{maxStreak}x</dd>
                  </div>
                  <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3">
                    <dt className="text-[11px] font-bold uppercase text-[#6E5659]">{t("Mạng còn")}</dt>
                    <dd className="mt-0.5 text-xl font-black tabular-nums text-[#1F1215]">{lives}/{MAX_LIVES}</dd>
                  </div>
                </dl>

                {weak.length > 0 ? (
                  <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    {weak.map((w, i) => (
                      <li
                        key={`${w.id}-${i}`}
                        className="flex items-center gap-3 rounded-xl border border-[#E5D5C5] bg-white px-3.5 py-2 text-sm"
                      >
                        <span className="font-bold text-[#1F1215]">{w.word}</span>
                        <span className="min-w-0 flex-1 truncate text-[#6E5659]">
                          {promptValue(w, questionField)}
                        </span>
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
                      className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border border-[#E5D5C5] bg-white px-4 text-sm font-bold text-[#1F1215] hover:bg-[#F3EAE3]"
                    >
                      {t("Chọn trò khác")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startRound(weak.length > 0 ? weak : undefined)}
                    className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9F1239] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#7A1B2E]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {weak.length ? t("Chơi lại từ cần xem") : t("Chơi lại")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
