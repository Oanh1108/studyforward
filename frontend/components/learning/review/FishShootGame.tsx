"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Flame,
  Heart,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  X,
} from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { useT } from "@/lib/i18n/useT";
import { shuffle } from "@/lib/shuffle";
import { wordAndSynonyms } from "@/lib/vocabulary/games";

type SwimStyle = "fish" | "flap" | "pulse" | "jet" | "bob" | "mermaid";
type DepthTier = 0.84 | 0.98 | 1.12;

type SpeciesInfo = {
  id: string;
  name: string;
  src: string;
  size: number;
  swimStyle: SwimStyle;
};

const SPECIES: SpeciesInfo[] = [
  { id: "turtle", name: "Rùa biển xanh", src: "/images/games/fish-shooter/turtle.webp", size: 102, swimStyle: "fish" },
  { id: "clown", name: "Cá hề", src: "/images/games/fish-shooter/clown.webp", size: 86, swimStyle: "fish" },
  { id: "octopus", name: "Bạch tuộc san hô", src: "/images/games/fish-shooter/octopus.webp", size: 96, swimStyle: "jet" },
  { id: "ray", name: "Cá đuối đốm", src: "/images/games/fish-shooter/ray.webp", size: 108, swimStyle: "flap" },
  { id: "jelly", name: "Sứa phát sáng", src: "/images/games/fish-shooter/jelly.webp", size: 88, swimStyle: "pulse" },
  { id: "angel", name: "Cá bướm hoàng gia", src: "/images/games/fish-shooter/angel.webp", size: 92, swimStyle: "fish" },
  { id: "dolphin", name: "Cá heo xanh", src: "/images/games/fish-shooter/dolphin.webp", size: 114, swimStyle: "fish" },
  { id: "seahorse", name: "Cá ngựa vàng", src: "/images/games/fish-shooter/seahorse.webp", size: 84, swimStyle: "bob" },
  { id: "koi", name: "Cá koi gấm Tết", src: "/images/games/fish-shooter/koi.webp", size: 100, swimStyle: "fish" },
  { id: "shark", name: "Cá mập voi", src: "/images/games/fish-shooter/shark.webp", size: 118, swimStyle: "fish" },
];

const MERMAID_SRC = "/images/games/fish-shooter/mermaid.webp";
const DEPTH_TIERS: DepthTier[] = [0.84, 0.98, 1.12];

type CreatureEntity = {
  uid: string;
  species: SpeciesInfo;
  item: SpacedWordItem;
  isTarget: boolean;
  x: number; // % 0..100
  y: number; // % 0..100
  vx: number; // % per frame
  vy: number; // % per frame
  depth: DepthTier;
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
  gold?: boolean;
};

type TailBubble = {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
};

// Shared image cache so strip-mesh canvases draw immediately without re-fetching
const imageCache = new Map<string, HTMLImageElement>();
function getCachedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  let img = imageCache.get(src);
  if (!img) {
    img = new window.Image();
    img.src = src;
    imageCache.set(src, img);
  }
  if (img.complete && img.naturalWidth > 0) {
    return img;
  }
  if (onLoad) {
    img.addEventListener("load", onLoad, { once: true });
  }
  return null;
}

/**
 * Renders a creature sprite onto a 2x-DPR Canvas2D using 24-26 strip-mesh slices
 * for organic S-wave swimming, wing flapping, bell pulsing, and pitch tilting.
 */
function CreatureStripCanvas({
  src,
  baseSize,
  swimStyle,
  dir,
  pitchDeg,
  depth = 1,
  phase,
  alt,
  paused = false,
}: {
  src: string;
  baseSize: number;
  swimStyle: SwimStyle;
  dir: 1 | -1;
  pitchDeg: number;
  depth?: number;
  phase: number;
  alt: string;
  paused?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ dir, pitchDeg, depth, phase, swimStyle, baseSize, paused });
  stateRef.current = { dir, pitchDeg, depth, phase, swimStyle, baseSize, paused };
  const frozenTimeRef = useRef<number | null>(null);

  useEffect(() => {
    let rafId = 0;
    let loadedImg = getCachedImage(src, () => {
      loadedImg = imageCache.get(src) ?? null;
    });

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = window.requestAnimationFrame(render);
        return;
      }
      if (!loadedImg || !loadedImg.complete || loadedImg.naturalWidth === 0) {
        loadedImg = getCachedImage(src);
        rafId = window.requestAnimationFrame(render);
        return;
      }

      const {
        dir: curDir,
        pitchDeg: curPitch,
        depth: curDepth,
        phase: curPhase,
        swimStyle: curStyle,
        baseSize: curSize,
        paused: curPaused,
      } = stateRef.current;

      if (curPaused) {
        if (frozenTimeRef.current === null) {
          frozenTimeRef.current = now * 0.001;
        }
      } else {
        frozenTimeRef.current = null;
      }

      const dpr = 2;
      const drawW = curSize * curDepth;
      const aspect = loadedImg.naturalHeight / loadedImg.naturalWidth;
      const drawH = drawW * aspect;

      // Extra margin around sprite so wave displacement & ±14° pitch never clip
      const padX = Math.ceil(drawW * 0.18);
      const padY = Math.ceil(drawH * 0.24);
      const boxW = Math.ceil(drawW + padX * 2);
      const boxH = Math.ceil(drawH + padY * 2);

      const targetW = boxW * dpr;
      const targetH = boxH * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        rafId = window.requestAnimationFrame(render);
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, boxW, boxH);

      ctx.save();
      ctx.translate(boxW / 2, boxH / 2);
      ctx.scale(curDir, 1);
      ctx.rotate((curPitch * Math.PI) / 180);

      const t = frozenTimeRef.current ?? now * 0.001;
      const imgW = loadedImg.naturalWidth;
      const imgH = loadedImg.naturalHeight;
      const strips = curStyle === "mermaid" ? 26 : 24;

      if (curStyle === "pulse" || curStyle === "jet" || curStyle === "bob") {
        // Horizontal strips from top (v = 0) to bottom (v = 1)
        const sh = imgH / strips;
        const dh = drawH / strips;
        const freq = curStyle === "jet" ? 4.8 : curStyle === "pulse" ? 3.8 : 3.5;

        for (let i = 0; i < strips; i++) {
          const v = (i + 0.5) / strips;
          const sy = i * sh;
          const dy = -drawH / 2 + i * dh;

          let scaleX = 1;
          let dxOffset = 0;
          let dyOffset = 0;

          if (curStyle === "pulse" || curStyle === "jet") {
            const bellEnd = 0.46;
            if (v < bellEnd) {
              const bellFactor = 1 - v / bellEnd;
              const pulse = Math.sin(t * freq + curPhase);
              scaleX = 1 + pulse * (curStyle === "jet" ? 0.14 : 0.11) * bellFactor;
              dyOffset = -pulse * 2.5 * bellFactor;
            } else {
              const tentacleWeight = Math.pow((v - bellEnd) / (1 - bellEnd), 1.35);
              dxOffset =
                Math.sin(t * (freq + 1.2) + curPhase - v * 5.2) *
                (curStyle === "jet" ? 9.5 : 8) *
                tentacleWeight;
            }
          } else {
            // Seahorse bob: steady head, gentle curved tail sway
            const tailWeight = v > 0.38 ? Math.pow((v - 0.38) / 0.62, 1.45) : 0;
            dxOffset = Math.sin(t * freq + curPhase - v * 4.0) * 5.5 * tailWeight;
            dyOffset = Math.cos(t * 2.6 + curPhase) * 2.0;
          }

          const stripW = drawW * scaleX;
          ctx.drawImage(
            loadedImg,
            0,
            sy,
            imgW,
            sh,
            -stripW / 2 + dxOffset,
            dy + dyOffset,
            stripW,
            dh + 0.7,
          );
        }
      } else {
        // Vertical strips from tail (u = 0) to head (u = 1)
        const sw = imgW / strips;
        const dw = drawW / strips;

        for (let i = 0; i < strips; i++) {
          const u = (i + 0.5) / strips;
          const sx = i * sw;
          const dx = -drawW / 2 + i * dw;

          let dyOffset = 0;
          let scaleY = 1;

          if (curStyle === "flap") {
            const wingArc = Math.sin(u * Math.PI);
            const flap = Math.sin(t * 4.6 + curPhase - u * 3.1);
            dyOffset = flap * 8.5 * (0.3 + 0.7 * wingArc);
            scaleY = 1 + flap * 0.08 * wingArc;
          } else if (curStyle === "mermaid") {
            // Keep upper body/face (u > 0.5) steady; undulate fish tail smoothly
            const tailWeight = u < 0.52 ? Math.pow((0.52 - u) / 0.52, 1.55) : 0;
            dyOffset = Math.sin(t * 5.4 + curPhase - u * 5.2) * 10 * tailWeight;
          } else {
            // Fish / turtle / dolphin / shark: keep head steady (u -> 1), S-wave to tail
            const tailWeight = Math.pow(1 - u, 1.75);
            dyOffset = Math.sin(t * 6.2 + curPhase - u * 4.4) * 9.5 * tailWeight;
          }

          const stripH = drawH * scaleY;
          ctx.drawImage(
            loadedImg,
            sx,
            0,
            sw,
            imgH,
            dx,
            -stripH / 2 + dyOffset,
            dw + 0.7,
            stripH,
          );
        }
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [src]);

  const sat = depth < 0.9 ? 0.84 : depth > 1.05 ? 1.12 : 1;
  return (
    <canvas
      ref={canvasRef}
      aria-label={alt}
      style={{
        width: `${Math.round(baseSize * depth * 1.36)}px`,
        height: "auto",
        filter: `saturate(${sat}) drop-shadow(0 6px 12px rgba(0,0,0,0.45))`,
      }}
      className="pointer-events-none block transition-transform duration-150 group-hover:scale-105"
    />
  );
}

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
        osc.frequency.setValueAtTime(f, now + i * 0.055);
        g.gain.setValueAtTime(0.09, now + i * 0.055);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.18);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.19);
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

function speakWordEn(word: string, enabled: boolean, fallback?: (w: string) => void) {
  if (!enabled || !word) return;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(word);
      utter.lang = "en-US";
      utter.rate = 0.94;
      window.speechSynthesis.speak(utter);
      return;
    } catch {
      // Fallback below
    }
  }
  fallback?.(word);
}

function normalizeWordKey(item: SpacedWordItem): string {
  return (wordAndSynonyms(item).head || item.word).trim().toLowerCase();
}

const STAGGERED_SLOTS = [
  // Top row: 4 fish (y: 21-24%, safely below top HUD)
  { x: 12, y: 22 },
  { x: 37, y: 24 },
  { x: 63, y: 21 },
  { x: 88, y: 24 },
  // Middle row: 3 fish (y: 41-45%)
  { x: 22, y: 42 },
  { x: 50, y: 45 },
  { x: 78, y: 41 },
  // Bottom row: 3 fish (y: 62-66%)
  { x: 15, y: 63 },
  { x: 48, y: 66 },
  { x: 83, y: 62 },
];

function buildWave(target: SpacedWordItem, allPool: SpacedWordItem[]): CreatureEntity[] {
  const seen = new Set<string>([normalizeWordKey(target)]);
  const distractors: SpacedWordItem[] = [];
  for (const candidate of shuffle(allPool)) {
    if (candidate.id === target.id) continue;
    const key = normalizeWordKey(candidate);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    distractors.push(candidate);
    if (distractors.length === 9) break;
  }

  const items = shuffle([
    { item: target, isTarget: true },
    ...distractors.map((d) => ({ item: d, isTarget: false })),
  ]);
  const shuffledSpecies = shuffle([...SPECIES]);
  const slots = shuffle(
    STAGGERED_SLOTS.map((slot) => ({
      x: slot.x + (Math.random() * 3 - 1.5),
      y: slot.y + (Math.random() * 1.4 - 0.7),
    })),
  );

  return items.map((entry, idx) => {
    const dir = idx % 2 === 0 ? 1 : -1;
    const depth = DEPTH_TIERS[idx % DEPTH_TIERS.length];
    const baseSpeed = 0.025 + Math.random() * 0.032; // 0.025..0.057 %/frame
    const speed = baseSpeed * (0.86 + depth * 0.14);
    const vy = (Math.random() - 0.5) * 0.018;
    return {
      uid: `${entry.item.id}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      species: shuffledSpecies[idx % shuffledSpecies.length],
      item: entry.item,
      isTarget: entry.isTarget,
      x: slots[idx].x,
      y: slots[idx].y,
      vx: dir * speed,
      vy,
      depth,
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
  const playfieldRef = useRef<HTMLDivElement | null>(null);
  const bubbleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tailBubblesRef = useRef<TailBubble[]>([]);
  const creaturesRef = useRef<CreatureEntity[]>([]);
  const cannonRef = useRef<HTMLDivElement | null>(null);
  const soundRef = useRef(soundEnabled);
  const roundLockRef = useRef(false);
  const [hitUid, setHitUid] = useState<string | null>(null);
  const hitUidRef = useRef<string | null>(null);
  hitUidRef.current = hitUid;

  creaturesRef.current = creatures;

  useEffect(() => {
    soundRef.current = soundEnabled;
    if (!soundEnabled && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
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
    setHitUid(null);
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

  // Rising ocean bubbles + creature tail bubbles canvas (60fps)
  useEffect(() => {
    const canvas = bubbleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = canvas.offsetWidth || window.innerWidth;
      canvas.height = canvas.offsetHeight || window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const bubbles = Array.from({ length: 36 }, () => ({
      x: Math.random() * (canvas.width || window.innerWidth),
      y: Math.random() * (canvas.height || window.innerHeight),
      r: 2 + Math.random() * 5,
      vy: 0.55 + Math.random() * 1.15,
      sw: Math.random() * Math.PI * 2,
    }));

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      if (w === 0 || h === 0) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }
      ctx.clearRect(0, 0, w, h);

      // 36 ambient rising bubbles
      for (const b of bubbles) {
        b.y -= b.vy;
        b.sw += 0.03;
        b.x += Math.sin(b.sw) * 0.45;
        if (b.y < -10) {
          b.y = h + 10;
          b.x = Math.random() * w;
        }
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(186, 230, 253, 0.5)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(0.8, b.r * 0.25), 0, Math.PI * 2);
        ctx.fill();
      }

      // Emit small tail bubbles behind swimming creatures
      if (Math.random() < 0.22 && creaturesRef.current.length > 0) {
        const c = creaturesRef.current[Math.floor(Math.random() * creaturesRef.current.length)];
        const dir = c.vx >= 0 ? 1 : -1;
        const tailX = (c.x / 100) * w - dir * (c.species.size * c.depth * 0.42);
        const tailY = (c.y / 100) * (h - 140);
        tailBubblesRef.current.push({
          x: tailX,
          y: tailY,
          r: 1.5 + Math.random() * 2.5,
          vy: 0.7 + Math.random() * 0.8,
          vx: -dir * (0.2 + Math.random() * 0.3),
          alpha: 0.55,
        });
      }

      // Update & draw tail bubbles
      const nextTail: TailBubble[] = [];
      for (const tb of tailBubblesRef.current) {
        tb.x += tb.vx;
        tb.y -= tb.vy;
        tb.alpha -= 0.008;
        if (tb.alpha > 0.02 && tb.y > -10) {
          nextTail.push(tb);
          ctx.beginPath();
          ctx.arc(tb.x, tb.y, tb.r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(186, 230, 253, ${tb.alpha.toFixed(2)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      tailBubblesRef.current = nextTail;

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
          if (c.uid === hitUidRef.current) return c;
          let nx = c.x + c.vx;
          let nvx = c.vx;
          if (nx < 6) {
            nx = 6;
            nvx = Math.abs(c.vx);
          } else if (nx > 94) {
            nx = 94;
            nvx = -Math.abs(c.vx);
          }

          let ny = c.y + c.vy;
          let nvy = c.vy;
          if (ny < 18) {
            ny = 18;
            nvy = Math.abs(c.vy);
          } else if (ny > 70) {
            ny = 70;
            nvy = -Math.abs(c.vy);
          }

          return { ...c, x: nx, y: ny, vx: nvx, vy: nvy };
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
    const pfRect = playfieldRef.current?.getBoundingClientRect();
    if (pfRect) {
      return { x: pfRect.left + pfRect.width / 2, y: pfRect.top + pfRect.height - 62 };
    }
    const rect = cannonRef.current?.getBoundingClientRect();
    if (!rect) return { x: window.innerWidth / 2, y: window.innerHeight - 130 };
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.68 };
  }, []);

  const getMuzzleTip = useCallback(
    (angleDeg: number) => {
      const pivot = getCannonPivot();
      const rad = (angleDeg * Math.PI) / 180;
      const barrelLength = 60;
      return {
        x: pivot.x + Math.sin(rad) * barrelLength,
        y: pivot.y - Math.cos(rad) * barrelLength,
      };
    },
    [getCannonPivot],
  );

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
      const dx = clientX - pivot.x;
      const dy = pivot.y - clientY;
      const deg = Math.max(-68, Math.min(68, (Math.atan2(dx, Math.max(20, dy)) * 180) / Math.PI));
      setCannonAngle(deg);
      const muzzle = getMuzzleTip(deg);

      setBarrelRecoil(true);
      setMuzzleFlash(true);
      window.setTimeout(() => setBarrelRecoil(false), 140);
      window.setTimeout(() => setMuzzleFlash(false), 110);

      const id = Date.now() + Math.random();
      setBeams((b) => [...b, { id, x1: muzzle.x, y1: muzzle.y, x2: clientX, y2: clientY, gold }]);
      setRipples((r) => [...r, { id, x: clientX, y: clientY, text: label, color, gold }]);
      window.setTimeout(() => {
        setBeams((b) => b.filter((item) => item.id !== id));
        setRipples((r) => r.filter((item) => item.id !== id));
      }, 950);
    },
    [getCannonPivot, getMuzzleTip],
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
      setHitUid(null);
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
      setHitUid(c.uid);
      const nextCombo = combo + 1;
      const gained = 100 + nextCombo * 20;
      const nextCorrect = correctCount + 1;
      setCombo(nextCombo);
      setCorrectCount(nextCorrect);
      setXp((v) => v + gained);
      playOceanSfx("hit", soundRef.current);
      window.setTimeout(() => {
        speakWordEn(targetHead, soundRef.current, onSpeech);
      }, 90);
      fireEffect(e.clientX, e.clientY, `🔊 ${targetHead} • +${gained} XP`, "#6EE7B7");
      onWordAnswered?.(currentTarget, true);

      if (nextCorrect > 0 && nextCorrect % 10 === 0) {
        spawnMermaid();
      }

      window.setTimeout(() => {
        advanceRound(hearts);
      }, 1150);
    } else {
      const nextHearts = hearts - 1;
      setCombo(0);
      setHearts(nextHearts);
      playOceanSfx("miss", soundRef.current);
      fireEffect(e.clientX, e.clientY, t("Trượt mục tiêu!"), "#FDA4AF");
      onWordAnswered?.(currentTarget, false);

      if (nextHearts <= 0) {
        roundLockRef.current = true;
        window.setTimeout(() => advanceRound(0), 600);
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
      {/* Rising Bubbles & Tail Bubbles Canvas */}
      <canvas ref={bubbleCanvasRef} className="pointer-events-none absolute inset-0 z-[5] h-full w-full" />
      <div className="pointer-events-none absolute inset-0 z-[6] bg-gradient-to-b from-[#041d2e]/35 via-transparent to-[#041d2e]/45" />

      {/* SVG Dashed Aim Line & Glowing Harpoon Beams */}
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
          <g key={b.id}>
            <line
              x1={b.x1}
              y1={b.y1}
              x2={b.x2}
              y2={b.y2}
              stroke={b.gold ? "#FDE047" : "#6EE7B7"}
              strokeOpacity="0.35"
              strokeWidth={b.gold ? "11" : "8"}
              strokeLinecap="round"
            />
            <line
              x1={b.x1}
              y1={b.y1}
              x2={b.x2}
              y2={b.y2}
              stroke={b.gold ? "#FEF08A" : "#A7F3D0"}
              strokeWidth={b.gold ? "4" : "3"}
              strokeLinecap="round"
            />
          </g>
        ))}
      </svg>

      {/* Water Shockwave Rings */}
      {ripples.map((r) => (
        <div
          key={r.id}
          style={{ left: r.x, top: r.y }}
          className="pointer-events-none fixed z-30 -translate-x-1/2 -translate-y-1/2"
        >
          <span
            style={{ borderColor: r.color }}
            className="block h-16 w-16 rounded-full border-2 opacity-75 animate-ping"
          />
        </div>
      ))}

      {/* Top Floating HUD blended into ocean background */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-14 items-center justify-between bg-gradient-to-b from-[#041d2e]/35 via-[#041d2e]/10 to-transparent px-4 sm:px-6">
        <div className="pointer-events-auto flex items-center gap-2.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] sm:gap-3">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-0 bg-transparent text-amber-100 outline-none ring-0 hover:bg-white/10 focus:outline-none focus-visible:outline-none focus-visible:ring-0"
              title={t("Quay lại")}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="flex items-center gap-1">
            {Array.from({ length: 3 }, (_, i) => (
              <Heart
                key={i}
                className={`h-4 w-4 ${i < hearts ? "fill-rose-400 text-rose-400" : "text-white/30"}`}
              />
            ))}
          </div>
          <span className="font-mono text-xs font-bold text-[#FDE047] tabular-nums">
            {xp.toLocaleString("vi-VN")} XP
          </span>
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/30 px-2.5 py-0.5 text-xs font-extrabold text-[#FDE047] backdrop-blur-xs">
              <Flame className="h-3.5 w-3.5" />
              {combo}x
            </span>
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

      {/* Ocean Playfield: 10 Simultaneous Strip-Mesh Creatures + Mermaid + 2-Part Cannon */}
      <div ref={playfieldRef} className="relative z-20 flex-1 overflow-hidden">
        {creatures.map((c) => {
          const facing: 1 | -1 = c.vx >= 0 ? 1 : -1;
          const pitchDeg = Math.max(
            -14,
            Math.min(14, (c.vy / Math.max(0.02, Math.abs(c.vx))) * 16),
          );
          const zIndex = c.depth < 0.9 ? 8 : c.depth > 1.05 ? 12 : 10;
          const label = wordAndSynonyms(c.item).head;
          const isHit = c.uid === hitUid;
          return (
            <button
              key={c.uid}
              type="button"
              onClick={(e) => handleShootCreature(c, e)}
              style={{
                left: `${c.x}%`,
                top: `${c.y}%`,
                zIndex: isHit ? 19 : zIndex,
                transform: "translate(-50%, -50%)",
              }}
              className="group absolute flex cursor-crosshair flex-col items-center focus:outline-none"
            >
              <span
                className={`-mb-1 rounded-full border px-2.5 py-0.5 text-xs font-extrabold shadow-md backdrop-blur-xs transition-transform ${
                  isHit
                    ? "scale-110 border-[#6EE7B7] bg-[#065F46]/90 text-[#A7F3D0]"
                    : "border-amber-200/50 bg-[#18060E]/80 text-[#FFFDF9] group-hover:scale-110 group-hover:border-[#FDE047]"
                }`}
              >
                {label}
              </span>
              <CreatureStripCanvas
                src={c.species.src}
                baseSize={c.species.size}
                swimStyle={c.species.swimStyle}
                dir={facing}
                pitchDeg={pitchDeg}
                depth={c.depth}
                phase={c.phase}
                alt={c.species.name}
                paused={isHit}
              />
            </button>
          );
        })}

        {/* Mermaid Bonus Sprite (higher z-index, swims right over the 10 creatures) */}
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
            <span className="-mb-1 rounded-full border border-[#FDE047] bg-[#9F1239] px-3 py-0.5 text-xs font-extrabold text-[#FDE047] shadow-lg">
              +500 XP
            </span>
            <CreatureStripCanvas
              src={MERMAID_SRC}
              baseSize={120}
              swimStyle="mermaid"
              dir={mermaid.dir}
              pitchDeg={0}
              depth={1}
              phase={0.7}
              alt="Nàng tiên cá"
            />
          </button>
        )}
        {/* 2-Part Cannon anchored right above Target Card */}
        <div
          id="cannonMount"
          ref={cannonRef}
          className="pointer-events-none absolute -bottom-[12px] left-1/2 z-30 flex h-[144px] w-[144px] -translate-x-1/2 items-end justify-center"
        >
          <img
            src="/images/games/fish-shooter/cannon-base.webp"
            alt=""
            className="relative z-10 -mb-4 h-[124px] w-[124px] object-contain drop-shadow-md"
          />
          <div
            style={{
              transformOrigin: "50% 68%",
              transform: `rotate(${cannonAngle}deg) translateY(${barrelRecoil ? "9px" : "0px"})`,
              transition: "transform 0.08s ease-out",
            }}
            className="absolute bottom-[36px] left-1/2 z-20 -ml-[56px] flex h-[112px] w-[112px] items-center justify-center"
          >
            {muzzleFlash && (
              <span className="absolute -top-2 h-9 w-9 rounded-full bg-[#FDE047] opacity-90 blur-[3px]" />
            )}
            <img
              src="/images/games/fish-shooter/cannon-barrel.webp"
              alt=""
              className="h-[112px] w-[112px] object-contain drop-shadow-lg"
            />
          </div>
        </div>
      </div>

      {/* Bottom Cream Target Card */}
      <div className="relative z-20 flex flex-col items-center px-4 pb-3 sm:pb-4">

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
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowIpa((v) => !v)}
                  aria-label={t("Gợi ý IPA")}
                  title={t("Gợi ý IPA")}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-0 bg-transparent text-[#D97706] outline-none ring-0 hover:bg-amber-500/10 focus:outline-none focus-visible:outline-none focus-visible:ring-0"
                >
                  <Lightbulb className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onSpeech(targetHead)}
                  aria-label={t("Nghe gợi ý (Tab)")}
                  title={t("Nghe gợi ý (Tab)")}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-0 bg-transparent text-[#9F1239] outline-none ring-0 hover:bg-[#9F1239]/10 focus:outline-none focus-visible:outline-none focus-visible:ring-0"
                >
                  <Volume2 className="h-4 w-4" />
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
              <img src={MERMAID_SRC} alt="Nàng tiên cá" className="h-16 w-auto" />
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
