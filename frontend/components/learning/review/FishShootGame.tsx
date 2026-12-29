"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Crosshair,
  Flame,
  Heart,
  Lightbulb,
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

type SpeciesInfo = {
  id: string;
  name: string;
  src: string;
  size: number;
};

const SPECIES: SpeciesInfo[] = [
  { id: "turtle", name: "Rùa biển xanh", src: "/images/games/fish-shooter/turtle.svg", size: 102 },
  { id: "clown", name: "Cá hề", src: "/images/games/fish-shooter/clown.svg", size: 86 },
  { id: "octopus", name: "Bạch tuộc san hô", src: "/images/games/fish-shooter/octopus.svg", size: 96 },
  { id: "ray", name: "Cá đuối đốm", src: "/images/games/fish-shooter/ray.svg", size: 108 },
  { id: "jelly", name: "Sứa phát sáng", src: "/images/games/fish-shooter/jelly.svg", size: 88 },
  { id: "angel", name: "Cá bướm hoàng gia", src: "/images/games/fish-shooter/angel.svg", size: 92 },
  { id: "dolphin", name: "Cá heo xanh", src: "/images/games/fish-shooter/dolphin.svg", size: 114 },
  { id: "seahorse", name: "Cá ngựa vàng", src: "/images/games/fish-shooter/seahorse.svg", size: 84 },
  { id: "koi", name: "Cá koi gấm Tết", src: "/images/games/fish-shooter/koi.svg", size: 100 },
  { id: "shark", name: "Cá mập voi", src: "/images/games/fish-shooter/shark.svg", size: 118 },
];

type CreatureEntity = {
  uid: string;
  species: SpeciesInfo;
  item: SpacedWordItem;
  isTarget: boolean;
  x: number; // % 0..100
  y: number; // % 0..100
  vx: number; // % per frame (0.025..0.057)
  phase: number;
};

type MermaidState = {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  dir: 1 | -1;
  secondsLeft: number;
};

type BeamShot = {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  gold?: boolean;
};

type RippleEffect = {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
};

function playOceanSfx(
  kind: "shoot" | "hit" | "miss" | "mermaid_appear" | "mermaid_hit",
  enabled: boolean,
) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const now = ctx.currentTime;

    if (kind === "shoot") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.09);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (kind === "hit") {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, now + i * 0.06);
        g.gain.setValueAtTime(0.09, now + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.23);
      });
    } else if (kind === "mermaid_appear") {
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + i * 0.09);
        g.gain.setValueAtTime(0.08, now + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.4);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.42);
      });
    } else if (kind === "mermaid_hit") {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, now + i * 0.065);
        g.gain.setValueAtTime(0.11, now + i * 0.065);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.35);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + i * 0.065);
        osc.stop(now + i * 0.065 + 0.36);
      });
    } else {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.2);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

function buildWave(target: SpacedWordItem, allPool: SpacedWordItem[]): CreatureEntity[] {
  const others = shuffle(allPool.filter((w) => w.id !== target.id));
  const distractors: SpacedWordItem[] = [];
  for (let i = 0; i < 9; i++) {
    if (others.length > 0) {
      distractors.push(others[i % others.length]);
    } else {
      distractors.push(target);
    }
  }
  const items = shuffle([
    { item: target, isTarget: true },
    ...distractors.map((d) => ({ item: d, isTarget: false })),
  ]);
  const shuffledSpecies = shuffle([...SPECIES]);

  // 10 staggered starting slots (5 cols x 2 rows) so labels don't overlap
  const slots = shuffle(
    Array.from({ length: 10 }, (_, idx) => {
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      return {
        x: 10 + col * 19 + (row === 1 ? 6 : 0) + (Math.random() * 4 - 2),
        y: 18 + row * 24 + (idx % 2 === 0 ? -3 : 4) + (Math.random() * 4 - 2),
      };
    }),
  );

  return items.map((entry, idx) => {
    const dir = idx % 2 === 0 ? 1 : -1;
    const speed = 0.025 + Math.random() * 0.032; // 0.025..0.057 %/frame
    return {
      uid: `${entry.item.id}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      species: shuffledSpecies[idx % shuffledSpecies.length],
      item: entry.item,
      isTarget: entry.isTarget,
      x: slots[idx].x,
      y: slots[idx].y,
      vx: dir * speed,
      phase: Math.random() * Math.PI * 2,
    };
  });
}

export function FishShootGame({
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
  const [roundIdx, setRoundIdx] = useState(0);
  const [creatures, setCreatures] = useState<CreatureEntity[]>([]);
  const [hearts, setHearts] = useState(3);
  const [xp, setXp] = useState(0);
  const [combo, setCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [mermaidsCaught, setMermaidsCaught] = useState(0);
  const [showIpa, setShowIpa] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [finished, setFinished] = useState(false);

  const [cannonAngle, setCannonAngle] = useState(0);
  const [barrelRecoil, setBarrelRecoil] = useState(false);
  const [muzzleFlash, setMuzzleFlash] = useState(false);
  const [aimPoint, setAimPoint] = useState<{ x: number; y: number } | null>(null);
  const [beams, setBeams] = useState<BeamShot[]>([]);
  const [ripples, setRipples] = useState<RippleEffect[]>([]);
  const [mermaid, setMermaid] = useState<MermaidState>({
    active: false,
    x: -10,
    y: 36,
    vx: 0.25,
    dir: 1,
    secondsLeft: 12,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const bubbleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cannonRef = useRef<HTMLDivElement | null>(null);
  const soundRef = useRef(soundEnabled);
  const roundLockRef = useRef(false);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const startRound = useCallback((pool: SpacedWordItem[]) => {
    const shuffled = shuffle(pool);
    setDeck(shuffled);
    setRoundIdx(0);
    setHearts(3);
    setXp(0);
    setCombo(0);
    setCorrectCount(0);
    setMermaidsCaught(0);
    setShowIpa(false);
    setFinished(false);
    roundLockRef.current = false;
    setMermaid({ active: false, x: -10, y: 36, vx: 0.25, dir: 1, secondsLeft: 12 });
    if (shuffled[0]) {
      setCreatures(buildWave(shuffled[0], pool));
    }
  }, []);

  useEffect(() => {
    startRound(wordPool);
  }, [wordPool, startRound]);

  const currentTarget = deck[roundIdx];
  const targetHead = useMemo(
    () => (currentTarget ? wordAndSynonyms(currentTarget).head : ""),
    [currentTarget],
  );

  // Rising bubbles canvas (60fps)
  useEffect(() => {
    const canvas = bubbleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const bubbles = Array.from({ length: 34 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 2 + Math.random() * 5,
      vy: 0.5 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.2 + Math.random() * 0.45,
    }));

    const draw = (time: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      for (const b of bubbles) {
        b.y -= b.vy;
        const bx = b.x + Math.sin(time * 0.002 + b.phase) * 8;
        if (b.y < -16) {
          b.y = h + 16;
          b.x = Math.random() * w;
        }
        ctx.beginPath();
        ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(224, 242, 254, ${b.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 255, 255, ${(b.alpha * 0.6).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(bx - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(draw);
    };
    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  // Creature + Mermaid movement loop (60fps)
  useEffect(() => {
    if (finished || galleryOpen) return;
    let rafId = 0;
    const tick = () => {
      setCreatures((prev) =>
        prev.map((c) => {
          let nx = c.x + c.vx;
          let nvx = c.vx;
          if (nx < 6) {
            nx = 6;
            nvx = Math.abs(c.vx);
          } else if (nx > 94) {
            nx = 94;
            nvx = -Math.abs(c.vx);
          }
          return { ...c, x: nx, vx: nvx };
        }),
      );

      setMermaid((m) => {
        if (!m.active) return m;
        const nx = m.x + m.vx;
        if (m.dir === 1 && nx > 114) {
          return { ...m, x: -10 };
        }
        if (m.dir === -1 && nx < -14) {
          return { ...m, x: 110 };
        }
        return { ...m, x: nx };
      });

      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [finished, galleryOpen]);

  // Mermaid 12-second countdown
  useEffect(() => {
    if (!mermaid.active) return;
    const id = window.setInterval(() => {
      setMermaid((m) => {
        if (!m.active) return m;
        if (m.secondsLeft <= 1) {
          return { ...m, active: false, secondsLeft: 0 };
        }
        return { ...m, secondsLeft: m.secondsLeft - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mermaid.active]);

  // Tab key for audio hint
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab" && currentTarget && !finished) {
        e.preventDefault();
        onSpeech(targetHead);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentTarget, finished, onSpeech, targetHead]);

  const spawnMermaid = useCallback(() => {
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const speed = 0.22 + Math.random() * 0.06;
    playOceanSfx("mermaid_appear", soundRef.current);
    setMermaid({
      active: true,
      x: dir === 1 ? -10 : 110,
      y: 24 + Math.random() * 32,
      vx: dir * speed,
      dir,
      secondsLeft: 12,
    });
  }, []);

  const getCannonPivot = useCallback(() => {
    const rect = cannonRef.current?.getBoundingClientRect();
    if (!rect) return { x: window.innerWidth / 2, y: window.innerHeight - 130 };
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.62 };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pivot = getCannonPivot();
    const dx = e.clientX - pivot.x;
    const dy = pivot.y - e.clientY;
    const deg = Math.max(-68, Math.min(68, (Math.atan2(dx, Math.max(20, dy)) * 180) / Math.PI));
    setCannonAngle(deg);
    setAimPoint({ x: e.clientX, y: e.clientY });
  };

  const fireEffect = useCallback(
    (clientX: number, clientY: number, label: string, color: string, gold = false) => {
      const pivot = getCannonPivot();
      setBarrelRecoil(true);
      setMuzzleFlash(true);
      window.setTimeout(() => setBarrelRecoil(false), 140);
      window.setTimeout(() => setMuzzleFlash(false), 110);

      const id = Date.now() + Math.random();
      setBeams((b) => [...b, { id, x1: pivot.x, y1: pivot.y, x2: clientX, y2: clientY, gold }]);
      setRipples((r) => [...r, { id, x: clientX, y: clientY, text: label, color }]);
      window.setTimeout(() => {
        setBeams((b) => b.filter((item) => item.id !== id));
        setRipples((r) => r.filter((item) => item.id !== id));
      }, 650);
    },
    [getCannonPivot],
  );

  const advanceRound = useCallback(
    (nextHearts: number) => {
      if (nextHearts <= 0 || roundIdx + 1 >= deck.length) {
        setFinished(true);
        onGameComplete?.();
        return;
      }
      const nextIdx = roundIdx + 1;
      setRoundIdx(nextIdx);
      setShowIpa(false);
      roundLockRef.current = false;
      setCreatures(buildWave(deck[nextIdx], wordPool));
    },
    [deck, onGameComplete, roundIdx, wordPool],
  );

  const handleShootCreature = (c: CreatureEntity, e: React.MouseEvent) => {
    e.stopPropagation();
    if (roundLockRef.current || finished || !currentTarget) return;

    playOceanSfx("shoot", soundRef.current);

    if (c.isTarget) {
      roundLockRef.current = true;
      const nextCombo = combo + 1;
      const gained = 100 + nextCombo * 20;
      const nextCorrect = correctCount + 1;
      setCombo(nextCombo);
      setCorrectCount(nextCorrect);
      setXp((v) => v + gained);
      playOceanSfx("hit", soundRef.current);
      fireEffect(e.clientX, e.clientY, `+${gained} XP`, "#6EE7B7");
      onWordAnswered?.(currentTarget, true);

      if (nextCorrect % 10 === 0) {
        spawnMermaid();
      }

      window.setTimeout(() => {
        advanceRound(hearts);
      }, 520);
    } else {
      const nextHearts = hearts - 1;
      setCombo(0);
      setHearts(nextHearts);
      playOceanSfx("miss", soundRef.current);
      fireEffect(e.clientX, e.clientY, t("Trượt mục tiêu!"), "#FDA4AF");
      onWordAnswered?.(currentTarget, false);

      if (nextHearts <= 0) {
        roundLockRef.current = true;
        window.setTimeout(() => advanceRound(0), 550);
      }
    }
  };

  const handleShootMermaid = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!mermaid.active || finished) return;
    playOceanSfx("mermaid_hit", soundRef.current);
    setXp((v) => v + 500);
    setMermaidsCaught((m) => m + 1);
    setMermaid((m) => ({ ...m, active: false }));
    fireEffect(e.clientX, e.clientY, "+500 XP 🧜‍♀️", "#FDE047", true);
  };

  if (!currentTarget && !finished) return null;

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      className="relative flex h-dvh w-screen flex-col overflow-hidden select-none bg-[#042336] text-[#FFFDF9]"
    >
      {/* Reef Background */}
      <img
        src="/images/games/fish-shooter/reef-bg.jpg"
        alt=""
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-[#041d2e]/45 via-transparent to-[#041d2e]/55" />

      {/* Rising Bubbles Canvas */}
      <canvas ref={bubbleCanvasRef} className="pointer-events-none absolute inset-0 z-[1] h-full w-full" />

      {/* SVG Dashed Aim Line & Laser Harpoon Beams */}
      <svg className="pointer-events-none fixed inset-0 z-30 h-full w-full">
        {aimPoint && !finished && !galleryOpen && (() => {
          const pivot = getCannonPivot();
          return (
            <line
              x1={pivot.x}
              y1={pivot.y}
              x2={aimPoint.x}
              y2={aimPoint.y}
              stroke="#FDE047"
              strokeOpacity="0.45"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
          );
        })()}
        {beams.map((b) => (
          <line
            key={b.id}
            x1={b.x1}
            y1={b.y1}
            x2={b.x2}
            y2={b.y2}
            stroke={b.gold ? "#FDE047" : "#6EE7B7"}
            strokeWidth={b.gold ? "5" : "3.5"}
            strokeLinecap="round"
          />
        ))}
      </svg>

      {/* Hit / Miss Ripple Floaters */}
      {ripples.map((r) => (
        <div
          key={r.id}
          style={{ left: r.x, top: r.y, color: r.color }}
          className="pointer-events-none fixed z-30 -translate-x-1/2 -translate-y-1/2 text-sm font-extrabold drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] animate-bounce"
        >
          {r.text}
        </div>
      ))}

      {/* Top Frosted HUD */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b border-amber-200/20 bg-[#051F30]/65 px-4 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-2.5 sm:gap-3">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-amber-100 hover:bg-white/10"
              title={t("Quay lại")}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#9F1239] px-3 py-1 text-xs font-extrabold text-amber-50">
            <Crosshair className="h-3.5 w-3.5 text-[#FDE047]" />
            <span>{t("Bắn cá từ vựng")}</span>
          </div>
          <div className="flex items-center gap-1">
            {Array.from({ length: 3 }, (_, i) => (
              <Heart
                key={i}
                className={`h-4 w-4 ${i < hearts ? "fill-rose-400 text-rose-400" : "text-white/25"}`}
              />
            ))}
          </div>
          <span className="font-mono text-xs font-bold text-[#FDE047] tabular-nums">
            {xp.toLocaleString("vi-VN")} XP
          </span>
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 px-2.5 py-0.5 text-xs font-extrabold text-[#FDE047]">
              <Flame className="h-3.5 w-3.5" />
              {combo}x
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden rounded-full bg-black/35 px-3 py-1 text-xs font-bold text-emerald-200 sm:inline-flex tabular-nums">
            🧜‍♀️ {correctCount % 10}/10
          </span>
          <button
            type="button"
            onClick={() => setGalleryOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-black/35 px-3 py-1 text-xs font-bold text-amber-100 hover:bg-black/55"
          >
            🐠 {t("10 loài")}
          </button>
          <span className="font-mono text-xs font-bold text-amber-100 tabular-nums">
            {Math.min(roundIdx + 1, deck.length)}/{deck.length}
          </span>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-amber-100 hover:bg-white/10"
              title={soundEnabled ? t("Tắt âm thanh") : t("Bật âm thanh")}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-white/45" />}
            </button>
          )}
        </div>
      </header>

      {/* Mermaid Bonus Banner */}
      {mermaid.active && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#FDE047] bg-[#580C20]/90 px-4 py-1.5 text-xs font-extrabold text-[#FDE047] shadow-xl backdrop-blur-md">
          <Sparkles className="h-4 w-4 animate-spin" />
          <span>{t("Nàng tiên cá xuất hiện! Bắn trúng +500 XP")}</span>
          <span className="rounded-full bg-[#FDE047] px-2 py-0.5 font-mono text-[#580C20] tabular-nums">
            {mermaid.secondsLeft}s
          </span>
        </div>
      )}

      {/* Ocean Playfield: 10 Simultaneous Creatures + Mermaid */}
      <div className="relative z-10 flex-1 overflow-hidden">
        {creatures.map((c) => {
          const facing = c.vx >= 0 ? 1 : -1;
          const label = wordAndSynonyms(c.item).head;
          return (
            <button
              key={c.uid}
              type="button"
              onClick={(e) => handleShootCreature(c, e)}
              style={{
                left: `${c.x}%`,
                top: `${c.y}%`,
                transform: "translate(-50%, -50%)",
              }}
              className="group absolute flex cursor-crosshair flex-col items-center focus:outline-none"
            >
              <span className="mb-1 rounded-full border border-amber-200/50 bg-[#18060E]/80 px-2.5 py-0.5 text-xs font-extrabold text-[#FFFDF9] shadow-md backdrop-blur-xs transition-transform group-hover:scale-110 group-hover:border-[#FDE047]">
                {label}
              </span>
              <img
                src={c.species.src}
                alt={c.species.name}
                style={{
                  width: `${c.species.size}px`,
                  transform: `scaleX(${facing})`,
                }}
                className="pointer-events-none h-auto drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] transition-transform group-hover:scale-105"
              />
            </button>
          );
        })}

        {/* Mermaid Bonus Sprite */}
        {mermaid.active && (
          <button
            type="button"
            onClick={handleShootMermaid}
            style={{
              left: `${mermaid.x}%`,
              top: `${mermaid.y}%`,
              transform: "translate(-50%, -50%)",
            }}
            className="absolute z-20 flex cursor-crosshair flex-col items-center focus:outline-none"
          >
            <span className="mb-1 rounded-full border border-[#FDE047] bg-[#9F1239] px-3 py-0.5 text-xs font-extrabold text-[#FDE047] shadow-lg">
              +500 XP
            </span>
            <img
              src="/images/games/fish-shooter/mermaid.svg"
              alt="Nàng tiên cá"
              style={{ transform: `scaleX(${mermaid.dir})` }}
              className="pointer-events-none h-24 w-auto drop-shadow-[0_0_18px_rgba(253,224,71,0.75)]"
            />
          </button>
        )}
      </div>

      {/* Bottom 2-Part Brass-Mahogany Cannon + Cream Target Card */}
      <div className="relative z-20 flex flex-col items-center px-4 pb-3 sm:pb-4">
        {/* 2-Part Cannon anchored right above Target Card */}
        <div ref={cannonRef} className="pointer-events-none relative -mb-3 flex h-24 w-32 items-end justify-center">
          <div
            style={{
              transformOrigin: "50% 68%",
              transform: `rotate(${cannonAngle}deg) translateY(${barrelRecoil ? "8px" : "0px"})`,
              transition: "transform 0.08s ease-out",
            }}
            className="relative z-10 flex items-center justify-center"
          >
            {muzzleFlash && (
              <span className="absolute -top-3 h-8 w-8 rounded-full bg-[#FDE047] opacity-90 blur-[2px]" />
            )}
            <img
              src="/images/games/fish-shooter/cannon-barrel.svg"
              alt=""
              className="h-20 w-auto drop-shadow-lg"
            />
          </div>
          <img
            src="/images/games/fish-shooter/cannon-base.svg"
            alt=""
            className="absolute bottom-0 z-20 h-11 w-auto drop-shadow-md"
          />
        </div>

        {/* Cream Paper Target Card */}
        {currentTarget && (
          <div className="w-full max-w-[780px] rounded-2xl border-2 border-[#D4B07F] bg-gradient-to-b from-[#FFFDF9] to-[#F5EBDF] px-5 py-3 text-[#2A1519] shadow-[0_6px_0_#9E7E57,0_16px_36px_rgba(0,0,0,0.45)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                  {t("MỤC TIÊU CẦN BẮN")}
                </span>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h2 className="font-serif text-xl font-extrabold sm:text-2xl">{currentTarget.meaning}</h2>
                  {showIpa && currentTarget.phonetic && (
                    <span className="font-mono text-xs font-semibold text-[#7A5C58]">{currentTarget.phonetic}</span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowIpa((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4B07F] bg-white px-3 py-2 text-xs font-bold text-[#580C20] hover:bg-amber-50"
                >
                  <Lightbulb className="h-3.5 w-3.5 text-[#D97706]" />
                  {t("Gợi ý IPA")}
                </button>
                <button
                  type="button"
                  onClick={() => onSpeech(targetHead)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#9F1239] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#580C20]"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  {t("Nghe gợi ý (Tab)")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 10 Species Collection Modal */}
      {galleryOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-3xl border-2 border-[#D4B07F] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] p-6 text-[#2A1519] shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-extrabold">{t("Bộ sưu tập 10 sinh vật biển")}</h3>
              <button
                type="button"
                onClick={() => setGalleryOpen(false)}
                className="rounded-full p-1.5 text-stone-500 hover:bg-stone-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {SPECIES.map((sp) => (
                <div
                  key={sp.id}
                  className="flex flex-col items-center rounded-2xl border border-[#E5D6C3] bg-white p-3 text-center"
                >
                  <img src={sp.src} alt={sp.name} className="h-14 w-auto object-contain" />
                  <span className="mt-2 text-xs font-bold text-[#2A1519]">{t(sp.name)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-4 rounded-2xl border border-[#D97706]/50 bg-gradient-to-r from-[#580C20] to-[#9F1239] p-4 text-[#FFFDF9]">
              <img src="/images/games/fish-shooter/mermaid.svg" alt="Nàng tiên cá" className="h-16 w-auto" />
              <div>
                <p className="text-sm font-extrabold text-[#FDE047]">
                  {t("Sự kiện Nàng tiên cá (+500 XP)")}
                </p>
                <p className="mt-0.5 text-xs text-amber-100/85">
                  {t("Xuất hiện mỗi 10 câu trả lời đúng trong 12 giây — bắn trúng để nhận ngay +500 XP!")}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Completion Modal */}
      {finished && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border-2 border-[#D4B07F] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] p-6 text-center text-[#2A1519] shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-[#FDE047] shadow-lg">
              <Trophy className="h-7 w-7" />
            </div>
            <h3 className="mt-4 font-serif text-2xl font-extrabold">
              {hearts <= 0 ? t("Hết tim rồi!") : t("Hoàn thành Bắn cá từ vựng!")}
            </h3>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[#E5D6C3] bg-white p-3">
                <p className="text-xs font-semibold text-stone-500">{t("Tổng XP")}</p>
                <p className="mt-1 font-mono text-xl font-extrabold text-[#9F1239] tabular-nums">
                  {xp.toLocaleString("vi-VN")}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5D6C3] bg-white p-3">
                <p className="text-xs font-semibold text-stone-500">{t("Nàng tiên cá")}</p>
                <p className="mt-1 font-mono text-xl font-extrabold text-[#D97706] tabular-nums">
                  {mermaidsCaught} 🧜‍♀️
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-center gap-3">
              {onBackToSetup && (
                <button
                  type="button"
                  onClick={onBackToSetup}
                  className="rounded-xl border border-[#D4B07F] bg-white px-4 py-2.5 text-sm font-bold text-[#580C20] hover:bg-amber-50"
                >
                  {t("Chọn trò khác")}
                </button>
              )}
              <button
                type="button"
                onClick={() => startRound(wordPool)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#9F1239] px-5 py-2.5 text-sm font-extrabold text-white shadow-md hover:bg-[#580C20]"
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
