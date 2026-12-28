"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Heart,
  Lightbulb,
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

type SpeciesId = "bluetang" | "clownfish" | "redsnapper" | "emeraldwrasse";

interface FishEntity {
  uid: string;
  item: SpacedWordItem;
  species: SpeciesId;
  x: number; // px in CSS coords
  y: number; // px in CSS coords
  vx: number;
  vy: number;
  phase: number;
  scale: number;
  isTarget: boolean;
  darting: boolean;
  flashUntil: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetUid: string | null;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  sub?: string;
  color: string;
  alpha: number;
}

interface BgBubble {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
  alpha: number;
}

interface BgSilhouette {
  x: number;
  y: number;
  vx: number;
  scale: number;
  alpha: number;
}

const MAX_LIVES = 3;
const SPECIES_LIST: SpeciesId[] = ["bluetang", "clownfish", "redsnapper", "emeraldwrasse"];

const cleanHead = (word: string) =>
  word.split("=>")[0].split("=")[0].replace(/\([^)]*\)/g, "").trim();

// Lightweight Web Audio API synth for underwater shoot / hit / miss
function playOceanSynth(kind: "shoot" | "hit" | "miss") {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === "shoot") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.09);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (kind === "hit") {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t0 = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.11, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.19);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.linearRampToValueAtTime(105, now + 0.18);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    }
    window.setTimeout(() => ctx.close().catch(() => {}), 500);
  } catch {
    /* audio blocked */
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawTropicalFish(
  ctx: CanvasRenderingContext2D,
  f: FishEntity,
  t: number,
  hovered: boolean,
) {
  const facing = f.vx >= 0 ? 1 : -1;
  const wag = Math.sin(t * 7 + f.phase) * 0.28;
  const s = f.scale;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(facing * s, s);

  if (f.flashUntil > t) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 45);
  }

  // Soft belly shadow
  ctx.save();
  ctx.fillStyle = "rgba(3, 18, 30, 0.24)";
  ctx.beginPath();
  ctx.ellipse(0, 26, 30, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Species palette
  const palette =
    f.species === "bluetang"
      ? { bodyA: "#60A5FA", bodyB: "#2563EB", bodyC: "#1D4ED8", fin: "#FACC15", stripe: "#0F172A" }
      : f.species === "clownfish"
        ? { bodyA: "#FDBA74", bodyB: "#F97316", bodyC: "#C2410C", fin: "#FB923C", stripe: "#FFFFFF" }
        : f.species === "redsnapper"
          ? { bodyA: "#FDA4AF", bodyB: "#BE123C", bodyC: "#7F1D1D", fin: "#F59E0B", stripe: "rgba(253,224,71,0.35)" }
          : { bodyA: "#6EE7B7", bodyB: "#10B981", bodyC: "#065F46", fin: "#2DD4BF", stripe: "rgba(255,255,255,0.22)" };

  // Animated tail fin with translucent rays
  ctx.save();
  ctx.translate(-30, 0);
  ctx.rotate(wag);
  ctx.fillStyle = palette.fin;
  ctx.globalAlpha *= 0.92;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-18, -16, -24, -14);
  ctx.quadraticCurveTo(-17, 0, -24, 14);
  ctx.quadraticCurveTo(-18, 16, 0, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 0.8;
  for (let r = -8; r <= 8; r += 4) {
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(-20, r);
    ctx.stroke();
  }
  ctx.restore();

  // Dorsal & pelvic fins
  ctx.fillStyle = palette.fin;
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.quadraticCurveTo(-2, -28, 12, -13);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-8, 14);
  ctx.quadraticCurveTo(-12, 23, 2, 14);
  ctx.closePath();
  ctx.fill();

  // Teardrop body
  const grad = ctx.createLinearGradient(0, -18, 0, 18);
  grad.addColorStop(0, palette.bodyA);
  grad.addColorStop(0.5, palette.bodyB);
  grad.addColorStop(1, palette.bodyC);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(34, 0);
  ctx.bezierCurveTo(26, -20, -14, -20, -32, 0);
  ctx.bezierCurveTo(-14, 20, 26, 20, 34, 0);
  ctx.closePath();
  ctx.fill();

  // Species markings (clipped to body)
  ctx.save();
  ctx.clip();
  if (f.species === "clownfish") {
    [-14, 2, 16].forEach((sx) => {
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#18181B";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.rect(sx - 3, -22, 6, 44);
      ctx.fill();
      ctx.stroke();
    });
  } else if (f.species === "bluetang") {
    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.ellipse(-2, -7, 20, 6, -0.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = palette.stripe;
    ctx.lineWidth = 1.5;
    for (let sx = -16; sx <= 10; sx += 8) {
      ctx.beginPath();
      ctx.moveTo(sx, -16);
      ctx.quadraticCurveTo(sx + 4, 0, sx, 16);
      ctx.stroke();
    }
  }

  // Subtle scale mesh
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 0.7;
  for (let gx = -18; gx <= 12; gx += 7) {
    for (let gy = -8; gy <= 8; gy += 7) {
      ctx.beginPath();
      ctx.arc(gx, gy, 3.2, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.stroke();
    }
  }

  // Dorsal specular highlight
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.ellipse(4, -10, 18, 4.5, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Pectoral fin (fluttering)
  ctx.save();
  ctx.translate(6, 4);
  ctx.rotate(Math.sin(t * 9 + f.phase) * 0.22);
  ctx.fillStyle = palette.fin;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.ellipse(-4, 4, 8, 4.5, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gill curve
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(13, 0, 9, Math.PI * 0.7, Math.PI * 1.3);
  ctx.stroke();

  // Glossy eye
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(21, -4, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#090D16";
  ctx.beginPath();
  ctx.arc(22.2, -4, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(23, -5, 0.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Rotating dashed targeting reticle on hover
  if (hovered) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(t * 1.8);
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 44 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Floating horizontal English word pill above fish
  const wordText = cleanHead(f.item.word);
  ctx.save();
  ctx.font = "700 13px Inter, system-ui, sans-serif";
  const metrics = ctx.measureText(wordText);
  const pw = Math.min(180, Math.max(64, metrics.width + 24));
  const ph = 28;
  const px = f.x - pw / 2;
  const py = f.y - 54 * s;

  // Connector line down to fish back
  ctx.strokeStyle = hovered ? "rgba(245, 158, 11, 0.9)" : "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(f.x, py + ph);
  ctx.lineTo(f.x, f.y - 18 * s);
  ctx.stroke();

  drawRoundedRect(ctx, px, py, pw, ph, 14);
  if (hovered) {
    ctx.fillStyle = "#FAF5F0";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = "#8C2332";
  } else {
    ctx.fillStyle = "rgba(6, 28, 46, 0.72)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = "#FAF5F0";
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(wordText, f.x, py + ph / 2 + 0.5, pw - 14);
  ctx.restore();
}

export function FishShootGame({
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
  const [roundIdx, setRoundIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [rightCount, setRightCount] = useState(0);
  const [weak, setWeak] = useState<SpacedWordItem[]>([]);
  const [finished, setFinished] = useState(false);
  const [showIpaHint, setShowIpaHint] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [shaking, setShaking] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizeRef = useRef({ w: 1200, h: 720 });
  const pointerRef = useRef({ x: 600, y: 300, active: false });
  const hoveredUidRef = useRef<string | null>(null);
  const cannonRef = useRef({ angle: 0, recoil: 0, flashUntil: 0 });
  const fishesRef = useRef<FishEntity[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatersRef = useRef<Floater[]>([]);
  const bgBubblesRef = useRef<BgBubble[]>([]);
  const bgSilhouettesRef = useRef<BgSilhouette[]>([]);
  const pendingAdvanceRef = useRef<number | null>(null);

  const livesRef = useRef(MAX_LIVES);
  const roundIdxRef = useRef(0);
  const deckRef = useRef(deck);
  const streakRef = useRef(0);
  const pausedRef = useRef(paused);
  const finishedRef = useRef(finished);
  const soundRef = useRef(soundEnabled);

  useEffect(() => {
    deckRef.current = deck;
  }, [deck]);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    finishedRef.current = finished;
  }, [finished]);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const spawnWave = useCallback(
    (target: SpacedWordItem) => {
      const { w, h } = sizeRef.current;
      const distractors = shuffle(
        wordPool.filter(
          (item) =>
            item.id !== target.id &&
            cleanHead(item.word).toLowerCase() !== cleanHead(target.word).toLowerCase(),
        ),
      ).slice(0, 3);
      const items = shuffle([target, ...distractors]);
      const speciesOrder = shuffle([...SPECIES_LIST]);
      const minY = Math.max(120, h * 0.18);
      const maxY = Math.max(minY + 120, h - 195);
      const stepY = (maxY - minY) / Math.max(1, items.length);

      fishesRef.current = items.map((item, i) => {
        const goRight = i % 2 === 0;
        return {
          uid: `${item.id}-${i}-${Date.now()}`,
          item,
          species: speciesOrder[i % speciesOrder.length],
          x: goRight ? 110 + Math.random() * (w * 0.3) : w - 110 - Math.random() * (w * 0.3),
          y: minY + stepY * (i + 0.5),
          vx: (goRight ? 1 : -1) * (58 + Math.random() * 44),
          vy: (Math.random() - 0.5) * 14,
          phase: Math.random() * Math.PI * 2,
          scale: w < 640 ? 0.85 : 1.02,
          isTarget: item.id === target.id,
          darting: false,
          flashUntil: 0,
        };
      });
    },
    [wordPool],
  );

  const showToastMsg = useCallback((text: string, ok: boolean) => {
    setToast({ text, ok });
    window.setTimeout(() => setToast(null), 2200);
  }, []);

  const startRound = useCallback(
    (customDeck?: SpacedWordItem[]) => {
      if (pendingAdvanceRef.current) {
        window.clearTimeout(pendingAdvanceRef.current);
        pendingAdvanceRef.current = null;
      }
      const nextDeck = shuffle(customDeck && customDeck.length > 0 ? customDeck : wordPool);
      setDeck(nextDeck);
      deckRef.current = nextDeck;
      roundIdxRef.current = 0;
      setRoundIdx(0);
      livesRef.current = MAX_LIVES;
      setLives(MAX_LIVES);
      streakRef.current = 0;
      setStreak(0);
      setMaxStreak(0);
      setScore(0);
      setRightCount(0);
      setWeak([]);
      setFinished(false);
      setPaused(false);
      setShowIpaHint(false);
      setToast(null);
      projectilesRef.current = [];
      shockwavesRef.current = [];
      particlesRef.current = [];
      floatersRef.current = [];
      if (nextDeck[0]) spawnWave(nextDeck[0]);
    },
    [wordPool, spawnWave],
  );

  // Initialize background elements & first wave on mount
  useEffect(() => {
    const updateSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      sizeRef.current = { w: rect.width, h: rect.height };
    };
    updateSize();

    const { w, h } = sizeRef.current;
    bgBubblesRef.current = Array.from({ length: 34 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 2 + Math.random() * 4.5,
      speed: 24 + Math.random() * 34,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.45,
    }));
    bgSilhouettesRef.current = Array.from({ length: 14 }, (_, i) => ({
      x: Math.random() * w,
      y: 90 + Math.random() * (h * 0.55),
      vx: (i % 2 === 0 ? 1 : -1) * (12 + Math.random() * 14),
      scale: 0.35 + Math.random() * 0.35,
      alpha: 0.1 + Math.random() * 0.12,
    }));

    if (deckRef.current[0] && fishesRef.current.length === 0) {
      spawnWave(deckRef.current[0]);
    }

    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, [spawnWave]);

  const handleProjectileImpact = useCallback(
    (fish: FishEntity, nowSec: number) => {
      const currentTarget = deckRef.current[roundIdxRef.current];
      if (!currentTarget) return;

      if (fish.isTarget) {
        if (soundRef.current) playOceanSynth("hit");
        onWordAnswered?.(currentTarget, true);
        setRightCount((c) => c + 1);

        const ns = streakRef.current + 1;
        streakRef.current = ns;
        setStreak(ns);
        setMaxStreak((m) => Math.max(m, ns));
        const gained = 15 + ns * 3;
        setScore((sc) => sc + gained);

        shockwavesRef.current.push(
          { x: fish.x, y: fish.y, r: 10, maxR: 88, color: "#FACC15", alpha: 0.9 },
          { x: fish.x, y: fish.y, r: 4, maxR: 62, color: "#22D3EE", alpha: 0.85 },
        );
        for (let i = 0; i < 18; i++) {
          const ang = (Math.PI * 2 * i) / 18;
          const spd = 80 + Math.random() * 130;
          particlesRef.current.push({
            x: fish.x,
            y: fish.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: 2.5 + Math.random() * 3.5,
            color: i % 2 === 0 ? "#FDE047" : "#67E8F9",
            alpha: 1,
          });
        }
        floatersRef.current.push({
          x: fish.x,
          y: fish.y - 16,
          text: `+${gained} XP`,
          sub: ns >= 2 ? `Combo ${ns}x!` : undefined,
          color: "#FCD34D",
          alpha: 1,
        });

        const wordClean = cleanHead(currentTarget.word);
        showToastMsg(`${wordClean} ✓`, true);
        onSpeech(wordClean);
        fishesRef.current = fishesRef.current.filter((f) => f.uid !== fish.uid);

        pendingAdvanceRef.current = window.setTimeout(() => {
          const nextIdx = roundIdxRef.current + 1;
          if (nextIdx >= deckRef.current.length) {
            setFinished(true);
          } else {
            roundIdxRef.current = nextIdx;
            setRoundIdx(nextIdx);
            setShowIpaHint(false);
            spawnWave(deckRef.current[nextIdx]);
          }
        }, 550);
      } else {
        if (soundRef.current) playOceanSynth("miss");
        onWordAnswered?.(currentTarget, false);
        streakRef.current = 0;
        setStreak(0);
        setWeak((w) => (w.some((x) => x.id === currentTarget.id) ? w : [...w, currentTarget]));
        setShaking(true);
        window.setTimeout(() => setShaking(false), 300);

        shockwavesRef.current.push({
          x: fish.x,
          y: fish.y,
          r: 8,
          maxR: 70,
          color: "#FB7185",
          alpha: 0.9,
        });
        fish.flashUntil = nowSec + 0.5;
        fish.darting = true;
        fish.vx = (fish.vx >= 0 ? 1 : -1) * 320;

        const wrongWord = cleanHead(fish.item.word);
        showToastMsg(`${t("Sai rồi")} (${wrongWord}: ${fish.item.meaning})`, false);

        const nl = Math.max(0, livesRef.current - 1);
        livesRef.current = nl;
        setLives(nl);
        if (nl <= 0) {
          pendingAdvanceRef.current = window.setTimeout(() => setFinished(true), 450);
        }
      }
    },
    [onWordAnswered, onSpeech, showToastMsg, spawnWave, t],
  );

  // Main 60fps Canvas Render & Physics Loop
  useEffect(() => {
    let raf = 0;
    let lastMs = performance.now();

    const render = (nowMs: number) => {
      const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
      lastMs = nowMs;
      const tSec = nowMs / 1000;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) {
        raf = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const { w, h } = sizeRef.current;
      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Deep turquoise coral reef ocean backdrop
      const seaGrad = ctx.createLinearGradient(0, 0, 0, h);
      seaGrad.addColorStop(0, "#0E6B8A");
      seaGrad.addColorStop(0.45, "#084D6E");
      seaGrad.addColorStop(0.82, "#063651");
      seaGrad.addColorStop(1, "#042338");
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, 0, w, h);

      // Sunlit surface glow
      const sunGrad = ctx.createRadialGradient(w * 0.5, 0, 10, w * 0.5, h * 0.1, w * 0.6);
      sunGrad.addColorStop(0, "rgba(125, 211, 252, 0.42)");
      sunGrad.addColorStop(0.5, "rgba(34, 211, 238, 0.14)");
      sunGrad.addColorStop(1, "rgba(6, 54, 81, 0)");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Swaying caustic god rays (screen blend)
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 6; i++) {
        const baseX = w * (0.14 + i * 0.15) + Math.sin(tSec * 0.45 + i) * 24;
        const rayW = 50 + (i % 3) * 26;
        const rayGrad = ctx.createLinearGradient(baseX, 0, baseX + 60, h * 0.85);
        rayGrad.addColorStop(0, "rgba(186, 230, 253, 0.16)");
        rayGrad.addColorStop(1, "rgba(186, 230, 253, 0)");
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(baseX - rayW * 0.3, 0);
        ctx.lineTo(baseX + rayW * 0.3, 0);
        ctx.lineTo(baseX + rayW * 1.35, h * 0.88);
        ctx.lineTo(baseX - rayW * 0.6, h * 0.88);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 3. White sandy ocean floor with caustic ripples
      const sandGrad = ctx.createLinearGradient(0, h - 105, 0, h);
      sandGrad.addColorStop(0, "rgba(216, 198, 168, 0)");
      sandGrad.addColorStop(0.35, "rgba(216, 198, 168, 0.28)");
      sandGrad.addColorStop(1, "rgba(194, 173, 140, 0.62)");
      ctx.fillStyle = sandGrad;
      ctx.beginPath();
      ctx.moveTo(0, h - 78);
      ctx.quadraticCurveTo(w * 0.35, h - 98, w * 0.65, h - 80);
      ctx.quadraticCurveTo(w * 0.85, h - 70, w, h - 88);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // 4. Framing coral clusters along left & right edges (leaving center water open)
      const drawCoralCluster = (cx: number, cy: number, flip: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(flip, 1);
        const colors = ["#0F766E", "#115E59", "#9F1239", "#D97706"];
        colors.forEach((col, idx) => {
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.ellipse(idx * 22, -idx * 18, 18, 44, -0.25 + idx * 0.14, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      };
      drawCoralCluster(18, h - 42, 1);
      drawCoralCluster(w - 18, h - 42, -1);

      // 5. Distant silhouette fish
      for (const s of bgSilhouettesRef.current) {
        if (!pausedRef.current && !finishedRef.current) {
          s.x += s.vx * dt;
          if (s.x > w + 40) s.x = -40;
          if (s.x < -40) s.x = w + 40;
        }
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.scale((s.vx >= 0 ? 1 : -1) * s.scale, s.scale);
        ctx.fillStyle = `rgba(3, 22, 38, ${s.alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2);
        ctx.moveTo(-16, 0);
        ctx.lineTo(-26, -7);
        ctx.lineTo(-26, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 6. Rising translucent bubbles
      for (const b of bgBubblesRef.current) {
        if (!pausedRef.current && !finishedRef.current) {
          b.y -= b.speed * dt;
          b.x += Math.sin(tSec * 2 + b.phase) * 10 * dt;
          if (b.y < -12) {
            b.y = h + 12;
            b.x = Math.random() * w;
          }
        }
        ctx.save();
        ctx.strokeStyle = `rgba(224, 242, 254, ${b.alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.9})`;
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 7. Update & draw tropical target/distractor fish
      const minY = Math.max(120, h * 0.18);
      const maxY = Math.max(minY + 120, h - 195);
      let nextHovered: string | null = null;

      for (const f of fishesRef.current) {
        if (!pausedRef.current && !finishedRef.current) {
          f.x += f.vx * dt;
          f.y += f.vy * dt + Math.sin(tSec * 2.2 + f.phase) * 10 * dt;
          if (f.darting) {
            if (f.x < -90 || f.x > w + 90) {
              f.darting = false;
              f.vx = (f.x < 0 ? 1 : -1) * 75;
            }
          } else {
            if (f.x > w - 75) {
              f.x = w - 75;
              f.vx = -Math.abs(f.vx);
            } else if (f.x < 75) {
              f.x = 75;
              f.vx = Math.abs(f.vx);
            }
          }
          if (f.y < minY) {
            f.y = minY;
            f.vy = Math.abs(f.vy);
          } else if (f.y > maxY) {
            f.y = maxY;
            f.vy = -Math.abs(f.vy);
          }
        }

        // Hover hit test (fish body or word pill above fish)
        const px = pointerRef.current.x;
        const py = pointerRef.current.y;
        const hitBody = Math.hypot(px - f.x, py - f.y) < 42 * f.scale;
        const hitPill = Math.abs(px - f.x) < 76 && Math.abs(py - (f.y - 40 * f.scale)) < 20;
        if (hitBody || hitPill) nextHovered = f.uid;
      }
      hoveredUidRef.current = nextHovered;

      for (const f of fishesRef.current) {
        drawTropicalFish(ctx, f, tSec, f.uid === nextHovered);
      }

      // 8. Cannon at bottom center (above target bar)
      const cannonX = w / 2;
      const cannonY = h - 108;
      const dx = pointerRef.current.x - cannonX;
      const dy = Math.max(20, cannonY - pointerRef.current.y);
      const targetAngle = Math.max(-1.25, Math.min(1.25, Math.atan2(dx, dy)));
      cannonRef.current.angle += (targetAngle - cannonRef.current.angle) * 0.22;
      cannonRef.current.recoil *= 0.82;

      // Dashed aiming line
      if (pointerRef.current.active && !pausedRef.current && !finishedRef.current) {
        ctx.save();
        ctx.strokeStyle = nextHovered ? "rgba(250, 204, 21, 0.85)" : "rgba(255, 255, 255, 0.35)";
        ctx.lineWidth = nextHovered ? 2 : 1.3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(cannonX + Math.sin(cannonRef.current.angle) * 42, cannonY - Math.cos(cannonRef.current.angle) * 42);
        ctx.lineTo(pointerRef.current.x, pointerRef.current.y);
        ctx.stroke();
        ctx.restore();
      }

      // Update & draw projectiles
      const nextProjectiles: Projectile[] = [];
      for (const p of projectilesRef.current) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        let hitFish: FishEntity | undefined;
        for (const f of fishesRef.current) {
          if (Math.hypot(p.x - f.x, p.y - f.y) < 38 * f.scale) {
            hitFish = f;
            break;
          }
        }
        if (hitFish) {
          handleProjectileImpact(hitFish, tSec);
          continue;
        }
        if (p.x < -30 || p.x > w + 30 || p.y < -30 || p.y > h + 30) continue;

        ctx.save();
        const pg = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 11);
        pg.addColorStop(0, "#FFFFFF");
        pg.addColorStop(0.4, "#22D3EE");
        pg.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        nextProjectiles.push(p);
      }
      projectilesRef.current = nextProjectiles;

      // Draw cannon barrel & stone-brass pedestal
      ctx.save();
      ctx.translate(cannonX, cannonY);
      // Barrel
      ctx.save();
      ctx.rotate(cannonRef.current.angle);
      ctx.translate(0, cannonRef.current.recoil);
      drawRoundedRect(ctx, -11, -46, 22, 46, 8);
      ctx.fillStyle = "#9F1239";
      ctx.fill();
      ctx.strokeStyle = "#D97706";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Brass bands & cyan core
      ctx.fillStyle = "#D97706";
      ctx.fillRect(-11, -38, 22, 5);
      ctx.fillRect(-11, -18, 22, 5);
      ctx.fillStyle = "#22D3EE";
      ctx.beginPath();
      ctx.arc(0, -28, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Muzzle flash
      if (cannonRef.current.flashUntil > tSec) {
        ctx.fillStyle = "rgba(253, 224, 71, 0.85)";
        ctx.beginPath();
        ctx.arc(0, -52, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Stone pedestal + brass ring
      ctx.fillStyle = "#1E293B";
      ctx.beginPath();
      ctx.arc(0, 4, 24, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = "#D97706";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      // 9. Shockwaves, Particles & Floating XP
      shockwavesRef.current = shockwavesRef.current.filter((sw) => {
        sw.r += 190 * dt;
        sw.alpha -= 1.6 * dt;
        if (sw.alpha <= 0 || sw.r >= sw.maxR) return false;
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, sw.alpha);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return true;
      });

      particlesRef.current = particlesRef.current.filter((pt) => {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.alpha -= 1.8 * dt;
        if (pt.alpha <= 0) return false;
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return true;
      });

      floatersRef.current = floatersRef.current.filter((fl) => {
        fl.y -= 44 * dt;
        fl.alpha -= 1.05 * dt;
        if (fl.alpha <= 0) return false;
        ctx.save();
        ctx.globalAlpha = Math.max(0, fl.alpha);
        ctx.font = "800 18px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        if (fl.sub) {
          ctx.font = "800 13px Inter, system-ui, sans-serif";
          ctx.fillStyle = "#67E8F9";
          ctx.fillText(fl.sub, fl.x, fl.y - 20);
        }
        ctx.restore();
        return true;
      });

      ctx.restore();
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [handleProjectileImpact]);

  const fireAt = (clientX: number, clientY: number) => {
    if (paused || finished) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    pointerRef.current = { x: px, y: py, active: true };

    const { w, h } = sizeRef.current;
    const cannonX = w / 2;
    const cannonY = h - 108;
    const dx = px - cannonX;
    const dy = py - cannonY;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = 980;

    if (soundRef.current) playOceanSynth("shoot");
    cannonRef.current.recoil = 10;
    cannonRef.current.flashUntil = performance.now() / 1000 + 0.08;

    projectilesRef.current.push({
      x: cannonX + (dx / dist) * 42,
      y: cannonY + (dy / dist) * 42,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      targetUid: hoveredUidRef.current,
    });
  };

  const currentTarget = deck[roundIdx] ?? null;

  // Keyboard shortcuts: Esc/Space pause, Tab speak
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished) return;
      if (e.key === "Escape" || e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "Tab" && currentTarget && !paused) {
        e.preventDefault();
        onSpeech(cleanHead(currentTarget.word));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finished, paused, currentTarget, onSpeech]);

  const ipaText = currentTarget?.phonetic?.trim();
  const twoLetters = currentTarget ? cleanHead(currentTarget.word).slice(0, 2) : "";

  return (
    <div className={`relative h-dvh w-screen overflow-hidden bg-[#042338] ${shaking ? "translate-x-1" : ""} transition-transform duration-75`}>
      {/* Full-screen Coral Reef <canvas> */}
      <canvas
        ref={canvasRef}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          pointerRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top, active: true };
        }}
        onMouseLeave={() => {
          pointerRef.current.active = false;
        }}
        onClick={(e) => fireAt(e.clientX, e.clientY)}
        className="block h-full w-full cursor-crosshair"
      />

      {/* 1. Single Floating Frosted-Glass HUD (h-12) */}
      <header className="absolute inset-x-0 top-0 z-30 flex h-12 items-center justify-between border-b border-white/16 bg-[rgba(6,28,46,0.56)] px-3 backdrop-blur-md sm:px-5">
        <div className="flex items-center gap-3 sm:gap-4">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label={t("Quay lại")}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/85 hover:bg-white/15 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="hidden text-sm font-extrabold text-white sm:block">
            {t("Bắn cá từ vựng")}
          </h1>
          <div className="flex items-center gap-1" aria-label={t("Mạng còn")}>
            {Array.from({ length: MAX_LIVES }).map((_, i) => (
              <Heart
                key={i}
                className={`h-4 w-4 ${i < lives ? "fill-[#FB7185] text-[#FB7185]" : "text-white/25"}`}
              />
            ))}
          </div>
          <span className="text-xs font-extrabold tabular-nums text-[#FCD34D] sm:text-sm">
            {score} XP
          </span>
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 px-2 py-0.5 text-[11px] font-extrabold text-[#FCD34D] ring-1 ring-amber-400/50">
              <Flame className="h-3 w-3" /> {streak}x
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-xs font-bold tabular-nums text-white/90">
            {roundIdx + 1}/{deck.length}
          </span>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={t("Bật/tắt âm thanh")}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/85 hover:bg-white/15 hover:text-white"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? t("Tiếp tục") : t("Tạm dừng")}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/85 hover:bg-white/15 hover:text-white"
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Top-left subtle hint */}
      <div className="pointer-events-none absolute left-3 top-14 z-20 sm:left-5">
        <span className="inline-block rounded-full bg-[rgba(6,28,46,0.45)] px-3 py-1 text-[11px] font-semibold text-white/80 backdrop-blur-xs">
          {t("Ngắm và bấm bắn vào chú cá mang từ đúng")}
        </span>
      </div>

      {/* Top-right feedback toast */}
      {toast && (
        <div
          className={`pointer-events-none absolute right-3 top-14 z-20 rounded-full px-3.5 py-1.5 text-xs font-extrabold text-white shadow-lg backdrop-blur-md sm:right-5 ${
            toast.ok ? "bg-emerald-600/90" : "bg-[#9F1239]/90"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* 5. Bottom Target Bar (Tết Cream Paper) */}
      {currentTarget && (
        <div className="absolute inset-x-3 bottom-3 z-20 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5D5C5] bg-[#FAF5F0]/95 px-4 py-3 shadow-xl backdrop-blur-md sm:inset-x-6 sm:px-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#9F1239]/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                {t("MỤC TIÊU CẦN BẮN")}
              </span>
              {showIpaHint && (
                <span className="rounded-full bg-[#F3EAE3] px-2.5 py-0.5 text-xs font-bold text-[#7A1B2E]">
                  {ipaText ? `${ipaText} · ` : ""}{twoLetters}…
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-lg font-extrabold text-[#1F1215] sm:text-xl">
              {currentTarget.meaning}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowIpaHint((v) => !v)}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#F3EAE3] px-3.5 text-xs font-bold text-[#7A1B2E] transition-colors hover:bg-[#E9DDD3]"
            >
              <Lightbulb className="h-3.5 w-3.5" /> {t("Gợi ý IPA")}
            </button>
            <button
              type="button"
              onClick={() => onSpeech(cleanHead(currentTarget.word))}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#9F1239] px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#7A1B2E]"
            >
              <Volume2 className="h-4 w-4" /> {t("Nghe gợi ý")} (Tab)
            </button>
          </div>
        </div>
      )}

      {/* Pause / Finished / Out-of-lives Tết Modal */}
      {(paused || finished) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          {paused && !finished ? (
            <div className="w-full max-w-sm rounded-3xl border border-[#E5D5C5] bg-[#FAF5F0] p-6 text-center shadow-2xl">
              <p className="text-xl font-extrabold text-[#1F1215]">{t("Đang tạm dừng")}</p>
              <p className="mt-1 text-sm text-[#6E5659]">
                {roundIdx + 1}/{deck.length}
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9F1239] text-sm font-bold text-white hover:bg-[#7A1B2E]"
                >
                  <Play className="h-4 w-4 fill-current" /> {t("Tiếp tục")}
                </button>
                {onBackToSetup && (
                  <button
                    type="button"
                    onClick={onBackToSetup}
                    className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-[#F3EAE3] text-sm font-bold text-[#7A1B2E] hover:bg-[#E9DDD3]"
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
                  {lives === 0 ? t("Ôn thêm một lượt nhé!") : rightCount === deck.length ? t("Trọn vẹn!") : t("Làm tốt lắm!")}
                </h2>
                <p className="mt-1 text-sm text-[#6E5659]">
                  {weak.length ? t("Còn {n} từ nên xem lại.", { n: weak.length }) : t("Bạn nhớ hết các từ trong lượt này.")}
                </p>
              </div>

              <div className="space-y-4 p-6">
                <dl className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3">
                    <dt className="text-[11px] font-bold uppercase text-[#6E5659]">{t("Điểm")}</dt>
                    <dd className="mt-0.5 text-xl font-black tabular-nums text-[#8C2332]">{score}</dd>
                  </div>
                  <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3">
                    <dt className="text-[11px] font-bold uppercase text-[#6E5659]">{t("Đã bắn")}</dt>
                    <dd className="mt-0.5 text-xl font-black tabular-nums text-[#1F1215]">
                      {rightCount}/{deck.length}
                    </dd>
                  </div>
                  <div className="rounded-2xl border border-[#E5D5C5] bg-white p-3">
                    <dt className="text-[11px] font-bold uppercase text-[#6E5659]">{t("Combo tối đa")}</dt>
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
