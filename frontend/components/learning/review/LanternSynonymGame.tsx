"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Heart,
  Lightbulb,
  RotateCcw,
  Trophy,
} from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { analyzeWordStructure } from "@/lib/spacedRepetition";
import { shuffle } from "@/lib/shuffle";
import { useT } from "@/lib/i18n/useT";
import { wordAndSynonyms } from "@/lib/vocabulary/games";
import { BUILTIN_SYNONYM_BANK } from "@/lib/vocabulary/synonymBank";
import { playEffectSound } from "./shared";

const MAX_HEARTS = 3;
const MAX_SYN_PER_WAVE = 3;
const MAX_SPARKS = 950;

type FireworkStyle = "peony" | "willow" | "dualRing";

interface FireflyParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
  phase: number;
}

interface RocketEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  style: FireworkStyle;
  trail: { x: number; y: number }[];
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  drag: number;
  grav: number;
  color: string;
  size: number;
  trail: { x: number; y: number }[];
  crackle: boolean;
  cracked: boolean;
  isCrackleChild?: boolean;
}

interface ExplosionFlash {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
}

function playFireworkAudio(kind: "whoosh" | "boom", enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const now = ctx.currentTime;

    const dur = kind === "whoosh" ? 0.38 : 0.62;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (kind === "whoosh") {
      filter.type = "bandpass";
      filter.Q.setValueAtTime(2.5, now);
      filter.frequency.setValueAtTime(700, now);
      filter.frequency.exponentialRampToValueAtTime(1650, now + 0.36);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    } else {
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(65, now + 0.6);

      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    }

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur);
    window.setTimeout(() => ctx.close().catch(() => {}), Math.ceil(dur * 1000) + 120);
  } catch {
    // Ignore audio context restrictions
  }
}

const DISTRACTOR_POOL: string[] = Array.from(
  new Set(BUILTIN_SYNONYM_BANK.flatMap((p) => [p.w1, p.w2])),
);

interface RedLanternNode {
  id: string;
  word: string;
  meaning: string;
  ipa: string;
  isPoly: boolean;
  polyTag: string;
  item: SpacedWordItem;
}

interface CreamLanternNode {
  id: string;
  label: string;
  /** For pair mode: id of matching red lantern. For cluster mode: "correct" | "distractor". */
  matchKey: string;
  isEnglish: boolean;
  isCorrect: boolean;
  meaning: string;
  item?: SpacedWordItem;
}

interface PairWave {
  kind: "pair";
  redLanterns: RedLanternNode[];
  creamLanterns: CreamLanternNode[];
}

interface ClusterWave {
  kind: "cluster";
  clusterId: string;
  mother: RedLanternNode;
  creamLanterns: CreamLanternNode[];
  totalSynonyms: number;
  baseMatched: number;
  subCorrectTarget: number;
}

type AutoWave = PairWave | ClusterWave;

interface CanvasParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
  kind: "firefly" | "spark";
  phase: number;
}

function shortMeaning(raw: string): string {
  const clean = raw.trim();
  if (clean.length <= 28) return clean;
  const firstPart = clean.split(/[;,]/)[0]?.trim() || clean;
  return firstPart.length <= 30 ? firstPart : `${firstPart.slice(0, 27)}…`;
}

function extractPolyTag(item: SpacedWordItem): string {
  const m = item.meaning?.trim() || "";
  const posMatch = m.match(/^\(([^)]+)\)\s*(.*)$/);
  if (posMatch) {
    const pos = posMatch[1].trim();
    const rest = posMatch[2].split(/[;,]/)[0]?.trim() || "";
    const shortRest = rest.split(/\s+/).slice(0, 2).join(" ");
    return shortRest ? `${pos} ${shortRest}` : pos;
  }
  const first = m.split(/[;,]/)[0]?.trim() || "";
  return first.split(/\s+/).slice(0, 3).join(" ");
}

function speakSequence(words: string[], enabled: boolean, fallback?: (w: string) => void) {
  if (!enabled || words.length === 0) return;
  const cleanWords = words.map((w) => analyzeWordStructure(w).cleanForSpeech).filter(Boolean);
  if (cleanWords.length === 0) return;

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
      cleanWords.forEach((w, idx) => {
        const u = new SpeechSynthesisUtterance(w);
        u.lang = "en-US";
        u.rate = 0.94;
        if (idx > 0) {
          // Slight natural gap queued automatically by speechSynthesis
          u.pitch = 1.02;
        }
        window.speechSynthesis.speak(u);
      });
      return;
    } catch {
      // Fallback below
    }
  }
  fallback?.(cleanWords[0]);
}

export function buildAutoWaves(deck: SpacedWordItem[]): AutoWave[] {
  const normalizedDeck = shuffle(deck);
  const headCounts = new Map<string, number>();
  for (const item of normalizedDeck) {
    const { head } = wordAndSynonyms(item);
    const key = head.trim().toLowerCase();
    if (!key) continue;
    headCounts.set(key, (headCounts.get(key) ?? 0) + 1);
  }

  const waves: AutoWave[] = [];
  const pairQueue: {
    node: RedLanternNode;
    synonym: string | null;
  }[] = [];

  for (let i = 0; i < normalizedDeck.length; i++) {
    const item = normalizedDeck[i];
    const { head, synonyms } = wordAndSynonyms(item);
    const headLower = head.trim().toLowerCase();
    if (!headLower) continue;

    const uniqueSyns = Array.from(
      new Set(synonyms.map((s) => s.trim()).filter((s) => s && s.toLowerCase() !== headLower)),
    );
    const isPoly = (headCounts.get(headLower) ?? 0) >= 2;
    const st = analyzeWordStructure(item.word);
    const ipa = item.phonetic?.trim() || st.phonetic?.trim() || "";

    const redNode: RedLanternNode = {
      id: `red-${item.id}-${i}`,
      word: head,
      meaning: item.meaning || "",
      ipa,
      isPoly,
      polyTag: isPoly ? extractPolyTag(item) : "",
      item,
    };

    if (uniqueSyns.length >= 2) {
      // Cluster mode
      const forbidden = new Set([headLower, ...uniqueSyns.map((s) => s.toLowerCase())]);
      const pickDistractors = () =>
        shuffle(DISTRACTOR_POOL.filter((d) => !forbidden.has(d.toLowerCase()))).slice(0, 2);

      if (uniqueSyns.length <= 4) {
        const distractors = pickDistractors();
        const creamNodes: CreamLanternNode[] = shuffle([
          ...uniqueSyns.map((syn, idx) => ({
            id: `c-${redNode.id}-${idx}`,
            label: syn,
            matchKey: "correct",
            isEnglish: true,
            isCorrect: true,
            meaning: redNode.meaning,
            item,
          })),
          ...distractors.map((dist, idx) => ({
            id: `d-${redNode.id}-${idx}`,
            label: dist,
            matchKey: "distractor",
            isEnglish: true,
            isCorrect: false,
            meaning: "",
          })),
        ]);
        waves.push({
          kind: "cluster",
          clusterId: redNode.id,
          mother: redNode,
          creamLanterns: creamNodes,
          totalSynonyms: uniqueSyns.length,
          baseMatched: 0,
          subCorrectTarget: uniqueSyns.length,
        });
      } else {
        // Split into sub-waves of MAX_SYN_PER_WAVE (3) + 2 distractors
        for (let offset = 0; offset < uniqueSyns.length; offset += MAX_SYN_PER_WAVE) {
          const chunk = uniqueSyns.slice(offset, offset + MAX_SYN_PER_WAVE);
          const distractors = pickDistractors();
          const creamNodes: CreamLanternNode[] = shuffle([
            ...chunk.map((syn, idx) => ({
              id: `c-${redNode.id}-${offset}-${idx}`,
              label: syn,
              matchKey: "correct",
              isEnglish: true,
              isCorrect: true,
              meaning: redNode.meaning,
              item,
            })),
            ...distractors.map((dist, idx) => ({
              id: `d-${redNode.id}-${offset}-${idx}`,
              label: dist,
              matchKey: "distractor",
              isEnglish: true,
              isCorrect: false,
              meaning: "",
            })),
          ]);
          waves.push({
            kind: "cluster",
            clusterId: redNode.id,
            mother: redNode,
            creamLanterns: creamNodes,
            totalSynonyms: uniqueSyns.length,
            baseMatched: offset,
            subCorrectTarget: chunk.length,
          });
        }
      }
    } else {
      pairQueue.push({
        node: redNode,
        synonym: uniqueSyns.length === 1 ? uniqueSyns[0] : null,
      });
    }
  }

  // Greedily group pairQueue into waves of up to 3 pairs, never putting two same word.toLowerCase() in the same wave
  const remaining = [...pairQueue];
  while (remaining.length > 0) {
    const waveReds: RedLanternNode[] = [];
    const waveCreams: CreamLanternNode[] = [];
    const usedWords = new Set<string>();
    const usedAnswers = new Set<string>();

    for (let i = 0; i < remaining.length && waveReds.length < 3; ) {
      const entry = remaining[i];
      const wKey = entry.node.word.trim().toLowerCase();
      const ansLabel = entry.synonym ?? shortMeaning(entry.node.meaning);
      const ansKey = ansLabel.trim().toLowerCase();

      if (usedWords.has(wKey) || usedAnswers.has(ansKey)) {
        i++;
        continue;
      }

      usedWords.add(wKey);
      usedAnswers.add(ansKey);
      waveReds.push(entry.node);
      waveCreams.push({
        id: `cream-${entry.node.id}`,
        label: ansLabel,
        matchKey: entry.node.id,
        isEnglish: entry.synonym !== null,
        isCorrect: true,
        meaning: entry.node.meaning,
        item: entry.node.item,
      });
      remaining.splice(i, 1);
    }

    // Safety: if every remaining item collided with usedWords (shouldn't happen when waveReds is empty, but guard)
    if (waveReds.length === 0 && remaining.length > 0) {
      const entry = remaining.shift()!;
      const ansLabel = entry.synonym ?? shortMeaning(entry.node.meaning);
      waveReds.push(entry.node);
      waveCreams.push({
        id: `cream-${entry.node.id}`,
        label: ansLabel,
        matchKey: entry.node.id,
        isEnglish: entry.synonym !== null,
        isCorrect: true,
        meaning: entry.node.meaning,
        item: entry.node.item,
      });
    }

    waves.push({
      kind: "pair",
      redLanterns: waveReds,
      creamLanterns: shuffle(waveCreams),
    });
  }

  return [
    ...shuffle(waves.filter((w): w is PairWave => w.kind === "pair")),
    ...waves.filter((w): w is ClusterWave => w.kind === "cluster"),
  ];
}

export function LanternSynonymGame({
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
  const [waves, setWaves] = useState<AutoWave[]>(() => buildAutoWaves(wordPool));
  const [waveIdx, setWaveIdx] = useState(0);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set());
  const [glowingIds, setGlowingIds] = useState<Set<string>>(new Set());
  const [wrongIds, setWrongIds] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<{ side: "red" | "cream"; id: string } | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [xp, setXp] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [matchedTotal, setMatchedTotal] = useState(0);
  const [hintBanner, setHintBanner] = useState<string | null>(null);
  const [finished, setFinished] = useState<"won" | "lost" | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rocketsRef = useRef<RocketEntity[]>([]);
  const sparksRef = useRef<FireworkSpark[]>([]);
  const flashesRef = useRef<ExplosionFlash[]>([]);
  const skyGlowRef = useRef(0);
  const soundRef = useRef(soundEnabled);
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const waveAdvanceLockRef = useRef(false);

  soundRef.current = soundEnabled;

  const startNewGame = useCallback(() => {
    const built = buildAutoWaves(wordPool);
    setWaves(built);
    setWaveIdx(0);
    setMatchedIds(new Set());
    setGlowingIds(new Set());
    setWrongIds(new Set());
    setSelected(null);
    setDragPos(null);
    setIsDragging(false);
    setHearts(MAX_HEARTS);
    setXp(0);
    setCombo(0);
    setMaxCombo(0);
    setMatchedTotal(0);
    setHintBanner(null);
    setFinished(null);
    waveAdvanceLockRef.current = false;
    rocketsRef.current = [];
    sparksRef.current = [];
    flashesRef.current = [];
    skyGlowRef.current = 0;
  }, [wordPool]);

  useEffect(() => {
    startNewGame();
  }, [startNewGame]);

  const currentWave = waves[waveIdx] ?? null;

  const explodeFirework = useCallback(
    (cx: number, cy: number, style?: FireworkStyle, baseColor?: string) => {
      const palette = ["#FDE047", "#F59E0B", "#FB7185", "#F9A8D4", "#6EE7B7", "#38BDF8"];
      const chosenStyle: FireworkStyle =
        style ?? (["peony", "willow", "dualRing"] as FireworkStyle[])[Math.floor(Math.random() * 3)];
      const color = baseColor ?? palette[Math.floor(Math.random() * palette.length)];

      playFireworkAudio("boom", soundRef.current);
      skyGlowRef.current = Math.min(0.75, skyGlowRef.current + 0.32);
      flashesRef.current.push({
        x: cx,
        y: cy,
        r: 240 + Math.random() * 140,
        alpha: 0.85,
        color,
      });

      const addSpark = (s: FireworkSpark) => {
        if (sparksRef.current.length >= MAX_SPARKS) {
          sparksRef.current.shift();
        }
        sparksRef.current.push(s);
      };

      if (chosenStyle === "peony") {
        const count = 115;
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
          const spd = 1.8 + Math.random() * 6.4;
          addSpark({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 1,
            decay: 0.014 + Math.random() * 0.008,
            drag: 0.968,
            grav: 0.065,
            color: i % 4 === 0 ? "#FFFDF9" : color,
            size: 2.2 + Math.random() * 1.8,
            trail: [],
            crackle: Math.random() < 0.13,
            cracked: false,
          });
        }
      } else if (chosenStyle === "willow") {
        const count = 92;
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
          const spd = 1.6 + Math.random() * 5.2;
          addSpark({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.6,
            life: 1,
            decay: 0.009 + Math.random() * 0.006,
            drag: 0.958,
            grav: 0.095,
            color: i % 3 === 0 ? "#FFFDF9" : "#FDE047",
            size: 2.4 + Math.random() * 1.4,
            trail: [],
            crackle: Math.random() < 0.12,
            cracked: false,
          });
        }
      } else {
        // dualRing: 64 outer + 40 inner
        const innerColor = palette[(palette.indexOf(color) + 2) % palette.length];
        for (let i = 0; i < 64; i++) {
          const ang = (Math.PI * 2 * i) / 64;
          const spd = 6.0 + Math.random() * 1.2;
          addSpark({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 1,
            decay: 0.014 + Math.random() * 0.006,
            drag: 0.966,
            grav: 0.06,
            color,
            size: 2.4,
            trail: [],
            crackle: Math.random() < 0.14,
            cracked: false,
          });
        }
        for (let i = 0; i < 40; i++) {
          const ang = (Math.PI * 2 * i) / 40;
          const spd = 3.2 + Math.random() * 0.8;
          addSpark({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 1,
            decay: 0.016 + Math.random() * 0.006,
            drag: 0.966,
            grav: 0.06,
            color: innerColor,
            size: 2.0,
            trail: [],
            crackle: false,
            cracked: false,
          });
        }
      }
    },
    [],
  );

  const launchFireworkSalvo = useCallback((count: number) => {
    if (typeof window === "undefined") return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const palette = ["#FDE047", "#F59E0B", "#FB7185", "#F9A8D4", "#6EE7B7", "#38BDF8"];
    const styles: FireworkStyle[] = ["peony", "willow", "dualRing"];

    for (let i = 0; i < count; i++) {
      const delay = i * 110;
      window.setTimeout(() => {
        const frac = count === 1 ? 0.5 : i / (count - 1);
        const startX = w * (0.08 + frac * 0.84 + (Math.random() - 0.5) * 0.06);
        const targetY = h * (0.1 + Math.random() * 0.32);
        const startY = h + 10;
        const travel = startY - targetY;
        const vy = -Math.sqrt(2 * 0.22 * travel);
        playFireworkAudio("whoosh", soundRef.current);
        rocketsRef.current.push({
          x: startX,
          y: startY,
          vx: (Math.random() - 0.5) * 1.4,
          vy,
          targetY,
          color: palette[(i + Math.floor(Math.random() * 3)) % palette.length],
          style: styles[i % styles.length],
          trail: [],
        });
      }, delay);
    }
  }, []);

  // Canvas2D fireflies + sky-lighting fireworks (NO auto-launch on mount)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const fireflies: FireflyParticle[] = Array.from({ length: 28 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -(0.2 + Math.random() * 0.45),
      r: 1.4 + Math.random() * 2.2,
      alpha: 0.32 + Math.random() * 0.48,
      color: Math.random() < 0.7 ? "#FDE047" : "#F59E0B",
      phase: Math.random() * Math.PI * 2,
    }));

    let raf = 0;
    const draw = (now: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Sky ambient flash glow from explosions
      if (skyGlowRef.current > 0.01) {
        const sg = ctx.createRadialGradient(w * 0.5, h * 0.32, 20, w * 0.5, h * 0.32, Math.max(w, h) * 0.75);
        sg.addColorStop(0, `rgba(254, 240, 138, ${(skyGlowRef.current * 0.38).toFixed(3)})`);
        sg.addColorStop(0.5, `rgba(251, 146, 60, ${(skyGlowRef.current * 0.16).toFixed(3)})`);
        sg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, w, h);
        skyGlowRef.current *= 0.935;
      }

      // Ambient fireflies
      for (const f of fireflies) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(now * 0.0015 + f.phase) * 0.25;
        if (f.y < -12) {
          f.y = h + 12;
          f.x = Math.random() * w;
        }
        const twinkle = 0.55 + 0.45 * Math.sin(now * 0.003 + f.phase);
        ctx.globalAlpha = f.alpha * twinkle;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Explosion flashes (r = 240-380px)
      const nextFlashes: ExplosionFlash[] = [];
      for (const fl of flashesRef.current) {
        fl.alpha *= 0.86;
        if (fl.alpha > 0.02) {
          nextFlashes.push(fl);
          const fg = ctx.createRadialGradient(fl.x, fl.y, 4, fl.x, fl.y, fl.r);
          fg.addColorStop(0, `rgba(255, 255, 255, ${(fl.alpha * 0.75).toFixed(3)})`);
          fg.addColorStop(0.28, `rgba(253, 224, 71, ${(fl.alpha * 0.4).toFixed(3)})`);
          fg.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.globalAlpha = 1;
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      flashesRef.current = nextFlashes;

      // Ascending Rockets (13-point fiery gold trail)
      const nextRockets: RocketEntity[] = [];
      for (const rk of rocketsRef.current) {
        rk.trail.push({ x: rk.x, y: rk.y });
        if (rk.trail.length > 13) rk.trail.shift();

        rk.x += rk.vx;
        rk.y += rk.vy;
        rk.vy += 0.22;

        // Draw rocket trail
        for (let tIdx = 1; tIdx < rk.trail.length; tIdx++) {
          const prev = rk.trail[tIdx - 1];
          const cur = rk.trail[tIdx];
          const frac = tIdx / rk.trail.length;
          ctx.globalAlpha = frac * 0.9;
          ctx.strokeStyle = frac > 0.7 ? "#FFFDF9" : "#FDE047";
          ctx.lineWidth = 1.5 + frac * 2.5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(cur.x, cur.y);
          ctx.stroke();
        }

        // Rocket head
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 3.2, 0, Math.PI * 2);
        ctx.fill();

        if (rk.y <= rk.targetY || rk.vy >= -1.2) {
          explodeFirework(rk.x, rk.y, rk.style, rk.color);
        } else {
          nextRockets.push(rk);
        }
      }
      rocketsRef.current = nextRockets;

      // Firework sparks + crackle secondary bursts
      const nextSparks: FireworkSpark[] = [];
      for (const s of sparksRef.current) {
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 10) s.trail.shift();

        s.vx *= s.drag;
        s.vy *= s.drag;
        s.vy += s.grav;
        s.x += s.vx;
        s.y += s.vy;
        s.life -= s.decay;

        if (s.crackle && !s.cracked && s.life < 0.22) {
          s.cracked = true;
          for (let c = 0; c < 8; c++) {
            const ang = (Math.PI * 2 * c) / 8 + Math.random() * 0.4;
            const spd = 1.4 + Math.random() * 2.4;
            if (sparksRef.current.length + nextSparks.length < MAX_SPARKS) {
              nextSparks.push({
                x: s.x,
                y: s.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 0.75,
                decay: 0.04,
                drag: 0.94,
                grav: 0.05,
                color: c % 2 === 0 ? "#FFFFFF" : "#FDE047",
                size: 1.6,
                trail: [],
                crackle: false,
                cracked: true,
                isCrackleChild: true,
              });
            }
          }
        }

        if (s.life > 0.02) {
          nextSparks.push(s);

          // Draw spark trail
          if (s.trail.length > 1 && !s.isCrackleChild) {
            for (let tIdx = 1; tIdx < s.trail.length; tIdx++) {
              const prev = s.trail[tIdx - 1];
              const cur = s.trail[tIdx];
              const frac = tIdx / s.trail.length;
              ctx.globalAlpha = s.life * frac * 0.7;
              ctx.strokeStyle = s.life > 0.65 ? "#FFFDF9" : s.color;
              ctx.lineWidth = Math.max(0.8, s.size * frac * 0.9);
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(cur.x, cur.y);
              ctx.stroke();
            }
          }

          // Spark head (white-hot core when life > 0.65)
          const flicker = s.isCrackleChild ? (Math.random() > 0.35 ? 1 : 0.25) : 1;
          ctx.globalAlpha = Math.max(0, s.life * flicker);
          ctx.fillStyle = s.life > 0.65 ? "#FFFFFF" : s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      sparksRef.current = nextSparks;

      ctx.restore();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [explodeFirework]);

  const explodeBetweenNodes = useCallback(
    (idA: string, idB: string) => {
      const elA = nodeRefs.current[idA];
      const elB = nodeRefs.current[idB];
      if (elA && elB) {
        const rA = elA.getBoundingClientRect();
        const rB = elB.getBoundingClientRect();
        const mx = (rA.left + rA.width / 2 + rB.left + rB.width / 2) / 2;
        const my = (rA.top + rA.height / 2 + rB.top + rB.height / 2) / 2;
        explodeFirework(mx, my);
      }
    },
    [explodeFirework],
  );

  const getNodeCenter = useCallback((nodeId: string) => {
    const el = nodeRefs.current[nodeId];
    const st = stageRef.current;
    if (!el || !st) return null;
    const er = el.getBoundingClientRect();
    const sr = st.getBoundingClientRect();
    return {
      x: er.left - sr.left + er.width / 2,
      y: er.top - sr.top + er.height / 2,
    };
  }, []);

  const advanceToNextWave = useCallback(() => {
    if (waveIdx + 1 >= waves.length) {
      setFinished("won");
      onGameComplete?.();
    } else {
      setWaveIdx((w) => w + 1);
      setMatchedIds(new Set());
      setGlowingIds(new Set());
      setWrongIds(new Set());
      setSelected(null);
      setHintBanner(null);
      waveAdvanceLockRef.current = false;
    }
  }, [onGameComplete, waveIdx, waves.length]);

  const handleMatchAttempt = useCallback(
    (redId: string, creamId: string) => {
      if (!currentWave || waveAdvanceLockRef.current || finished) return;

      if (currentWave.kind === "pair") {
        const red = currentWave.redLanterns.find((r) => r.id === redId);
        const cream = currentWave.creamLanterns.find((c) => c.id === creamId);
        if (!red || !cream) return;

        if (cream.matchKey === red.id) {
          playEffectSound("correct", soundEnabled);
          explodeBetweenNodes(red.id, cream.id);

          const nextCombo = combo + 1;
          setCombo(nextCombo);
          setMaxCombo((m) => Math.max(m, nextCombo));
          setXp((v) => v + 100 + nextCombo * 25);
          setMatchedTotal((m) => m + 1);
          setHintBanner(null);

          speakSequence(
            cream.isEnglish ? [red.word, cream.label] : [red.word],
            soundEnabled,
            onSpeech,
          );
          onWordAnswered?.(red.item, true);

          setGlowingIds(new Set([red.id, cream.id]));
          const nextMatched = new Set(matchedIds);
          nextMatched.add(red.id);
          nextMatched.add(cream.id);

          const allPairDone = currentWave.redLanterns.every((r) => nextMatched.has(r.id));
          const isFinalGame = allPairDone && waveIdx + 1 >= waves.length;
          launchFireworkSalvo(isFinalGame ? 7 : nextCombo >= 3 ? 6 : 4);

          window.setTimeout(() => {
            setMatchedIds(nextMatched);
            setGlowingIds(new Set());
            if (allPairDone) {
              waveAdvanceLockRef.current = true;
              window.setTimeout(advanceToNextWave, 550);
            }
          }, 320);
        } else {
          playEffectSound("wrong", soundEnabled);
          setCombo(0);
          setWrongIds(new Set([red.id, cream.id]));
          const nextHearts = Math.max(0, hearts - 1);
          setHearts(nextHearts);
          onWordAnswered?.(red.item, false);

          window.setTimeout(() => {
            setWrongIds(new Set());
            if (nextHearts <= 0) {
              setFinished("lost");
            }
          }, 480);
        }
      } else {
        // Cluster wave
        const mother = currentWave.mother;
        const cream = currentWave.creamLanterns.find((c) => c.id === creamId);
        if (!cream || redId !== mother.id) return;

        if (cream.isCorrect) {
          playEffectSound("correct", soundEnabled);
          explodeBetweenNodes(mother.id, cream.id);

          const nextCombo = combo + 1;
          setCombo(nextCombo);
          setMaxCombo((m) => Math.max(m, nextCombo));
          setXp((v) => v + 100 + nextCombo * 25);
          setMatchedTotal((m) => m + 1);
          setHintBanner(null);

          speakSequence([mother.word, cream.label], soundEnabled, onSpeech);

          const nextMatched = new Set(matchedIds);
          nextMatched.add(cream.id);
          const matchedCountInSub = currentWave.creamLanterns.filter(
            (c) => c.isCorrect && nextMatched.has(c.id),
          ).length;
          const subDone = matchedCountInSub >= currentWave.subCorrectTarget;
          const isFinalSubOfCluster =
            subDone && currentWave.baseMatched + matchedCountInSub >= currentWave.totalSynonyms;

          launchFireworkSalvo(isFinalSubOfCluster ? 7 : nextCombo >= 3 ? 6 : 4);

          if (subDone) {
            onWordAnswered?.(mother.item, true);
          }

          setGlowingIds(new Set([mother.id, cream.id]));
          window.setTimeout(() => {
            setMatchedIds(nextMatched);
            setGlowingIds(new Set());
            if (subDone) {
              waveAdvanceLockRef.current = true;
              if (isFinalSubOfCluster) {
                const withMother = new Set(nextMatched);
                withMother.add(mother.id);
                setMatchedIds(withMother);
              }
              window.setTimeout(advanceToNextWave, 600);
            }
          }, 320);
        } else {
          playEffectSound("wrong", soundEnabled);
          setCombo(0);
          setWrongIds(new Set([mother.id, cream.id]));
          const nextHearts = Math.max(0, hearts - 1);
          setHearts(nextHearts);
          onWordAnswered?.(mother.item, false);

          window.setTimeout(() => {
            setWrongIds(new Set());
            if (nextHearts <= 0) {
              setFinished("lost");
            }
          }, 480);
        }
      }

      setSelected(null);
      setDragPos(null);
      setIsDragging(false);
    },
    [
      advanceToNextWave,
      combo,
      currentWave,
      explodeBetweenNodes,
      finished,
      hearts,
      launchFireworkSalvo,
      matchedIds,
      onSpeech,
      onWordAnswered,
      soundEnabled,
      waveIdx,
      waves.length,
    ],
  );

  const handleNodePointerDown = (
    side: "red" | "cream",
    id: string,
    wordToSpeak: string,
    e: React.PointerEvent,
  ) => {
    if (matchedIds.has(id) || finished || waveAdvanceLockRef.current) return;
    e.stopPropagation();

    const st = stageRef.current;
    if (st) {
      const sr = st.getBoundingClientRect();
      setDragPos({ x: e.clientX - sr.left, y: e.clientY - sr.top });
    }

    if (selected && selected.side !== side) {
      if (selected.side === "red") {
        handleMatchAttempt(selected.id, id);
      } else {
        handleMatchAttempt(id, selected.id);
      }
      return;
    }

    if (selected && selected.id === id) {
      setSelected(null);
      setIsDragging(false);
      return;
    }

    playEffectSound("click", soundEnabled);
    if (side === "red") {
      speakSequence([wordToSpeak], soundEnabled, onSpeech);
    }
    setSelected({ side, id });
    setIsDragging(true);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!selected || !stageRef.current) return;
    const sr = stageRef.current.getBoundingClientRect();
    setDragPos({ x: e.clientX - sr.left, y: e.clientY - sr.top });
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !selected) return;
    setIsDragging(false);

    // Check if pointer released over a target lantern on the opposite side
    const targetSide = selected.side === "red" ? "cream" : "red";
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-lantern-id]") as HTMLElement | null;
    const hitId = el?.dataset.lanternId;
    const hitSide = el?.dataset.lanternSide;
    if (hitId && hitSide === targetSide && !matchedIds.has(hitId)) {
      if (selected.side === "red") {
        handleMatchAttempt(selected.id, hitId);
      } else {
        handleMatchAttempt(hitId, selected.id);
      }
    }
  };

  const handleHint = () => {
    if (!currentWave || finished) return;
    if (selected?.side === "red") {
      const red =
        currentWave.kind === "cluster"
          ? currentWave.mother
          : currentWave.redLanterns.find((r) => r.id === selected.id);
      if (red) {
        setHintBanner(
          `${red.word}${red.ipa ? ` ${red.ipa}` : ""} — ${red.meaning}`,
        );
        return;
      }
    }
    if (currentWave.kind === "cluster") {
      const m = currentWave.mother;
      setHintBanner(`${m.word}${m.ipa ? ` ${m.ipa}` : ""} — ${m.meaning}`);
    } else {
      const r = currentWave.redLanterns.find((item) => !matchedIds.has(item.id));
      if (r) {
        setHintBanner(`${r.word}${r.ipa ? ` ${r.ipa}` : ""} — ${r.meaning}`);
      }
    }
  };

  const clusterMatchedCount =
    currentWave?.kind === "cluster"
      ? currentWave.baseMatched +
        currentWave.creamLanterns.filter((c) => c.isCorrect && matchedIds.has(c.id)).length
      : 0;

  const selectedOrigin = selected ? getNodeCenter(selected.id) : null;

  return (
    <div
      ref={stageRef}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      className="relative flex h-dvh w-screen flex-col justify-between overflow-hidden bg-[#16080D] text-[#FFFDF9] select-none"
      style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
    >
      <style>{`
        @keyframes lanternSway {
          0%, 100% { transform: rotate(-2.4deg); }
          50% { transform: rotate(2.4deg); }
        }
        @keyframes lanternShake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-7px); }
          50% { transform: translateX(7px); }
          75% { transform: translateX(-5px); }
        }
      `}</style>

      {/* 1. Real Sky Background + Edge Vignette */}
      <img
        src="/images/lantern-match/lantern-sky-bg.jpg"
        alt=""
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, rgba(20,6,12,0.12) 35%, rgba(12,4,8,0.68) 100%)",
        }}
      />

      {/* Fireflies & Firework Sparks Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-[5] h-full w-full" />

      {/* Glowing Golden Silk Thread SVG */}
      <svg className="pointer-events-none absolute inset-0 z-20 h-full w-full">
        <defs>
          <filter id="silkGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {selectedOrigin && dragPos && (
          <path
            d={`M ${selectedOrigin.x} ${selectedOrigin.y} Q ${(selectedOrigin.x + dragPos.x) / 2} ${
              Math.min(selectedOrigin.y, dragPos.y) + 32
            } ${dragPos.x} ${dragPos.y}`}
            fill="none"
            stroke="#FDE047"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={isDragging ? undefined : "7 6"}
            filter="url(#silkGlow)"
          />
        )}
      </svg>

      {/* Minimalist Single-Row Blended Top HUD */}
      <header className="relative z-30 flex h-14 shrink-0 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label={t("Quay lại")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-amber-100 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="flex items-center gap-3 rounded-full border border-white/10 bg-[#14050B]/60 px-3.5 py-1.5 backdrop-blur-md">
            <div className="flex items-center gap-1" aria-label={t("Mạng còn")}>
              {Array.from({ length: MAX_HEARTS }).map((_, i) => (
                <Heart
                  key={i}
                  className={`h-4 w-4 ${i < hearts ? "fill-rose-400 text-rose-400" : "text-white/25"}`}
                />
              ))}
            </div>
            <span className="font-mono text-xs font-extrabold text-[#FDE047] tabular-nums sm:text-sm">
              {xp} XP
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleHint}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-[#FDE047]/80 bg-[#14050B]/55 px-3.5 py-1.5 text-xs font-bold text-[#FDE047] backdrop-blur-xs transition-colors hover:bg-[#14050B]/80"
        >
          <Lightbulb className="h-3.5 w-3.5" />
          <span>{t("Gợi ý")}</span>
        </button>
      </header>

      {/* Subtle Floating Hint Toast (only shown briefly when clicking Hint) */}
      {hintBanner && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-full border border-[#FDE047]/65 bg-[#14050B]/85 px-4 py-1.5 text-xs font-bold text-[#fef3c7] shadow-lg backdrop-blur-md">
          {hintBanner}
        </div>
      )}

      {/* Main Lantern Playfield */}
      {currentWave && (
        <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col justify-around px-4 py-1">
          {/* TOP ROW: Red Silk Hoi An Lanterns */}
          <div className="flex flex-wrap items-start justify-center gap-8 md:gap-14">
            {(currentWave.kind === "cluster" ? [currentWave.mother] : currentWave.redLanterns).map(
              (red, idx) => {
                const isMatched = matchedIds.has(red.id);
                const isGlowing = glowingIds.has(red.id);
                const isWrong = wrongIds.has(red.id);
                const isSel = selected?.side === "red" && selected.id === red.id;

                return (
                  <button
                    key={red.id}
                    ref={(el) => {
                      nodeRefs.current[red.id] = el;
                    }}
                    data-lantern-id={red.id}
                    data-lantern-side="red"
                    type="button"
                    disabled={isMatched}
                    onPointerDown={(e) => handleNodePointerDown("red", red.id, red.word, e)}
                    className={`group relative flex aspect-square w-[135px] items-center justify-center transition-all duration-500 focus:outline-none sm:w-[155px] ${
                      isMatched
                        ? "-translate-y-16 scale-75 opacity-0 pointer-events-none"
                        : "cursor-pointer"
                    }`}
                    style={
                      isWrong
                        ? { animation: "lanternShake 0.4s ease-in-out" }
                        : !isMatched
                          ? {
                              transformOrigin: "top center",
                              animation: `lanternSway ${3.4 + idx * 0.45}s ease-in-out infinite`,
                              animationDelay: `${idx * -0.7}s`,
                            }
                          : undefined
                    }
                  >
                    {/* Hanging Cord */}
                    <span className="pointer-events-none absolute bottom-full left-1/2 h-8 w-[1.5px] -translate-x-1/2 bg-gradient-to-b from-amber-300/20 to-amber-400/80" />

                    {/* Real Red Lantern Sprite */}
                    <img
                      src="/images/lantern-match/lantern-red.webp"
                      alt={red.word}
                      draggable={false}
                      className={`h-full w-full select-none object-contain pointer-events-none transition-all duration-200 ${
                        isGlowing || isSel
                          ? "scale-105 drop-shadow-[0_0_24px_rgba(253,224,71,0.9)]"
                          : isWrong
                            ? "drop-shadow-[0_0_20px_rgba(244,63,94,0.95)]"
                            : "drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)] group-hover:scale-105"
                      }`}
                    />

                    {/* Calligraphy Pill Tag centered on lantern belly */}
                    <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
                      <span
                        className={`whitespace-nowrap rounded-full border-[1.5px] bg-[rgba(58,10,22,0.93)] px-3.5 py-1 text-[15px] font-bold text-[#fef3c7] shadow-[0_6px_16px_rgba(0,0,0,0.52)] ${
                          isWrong
                            ? "border-[#fb7185]"
                            : isSel || isGlowing
                              ? "border-[#fde047]"
                              : "border-[rgba(253,224,71,0.75)]"
                        }`}
                      >
                        {red.word}
                      </span>

                      {red.isPoly && red.polyTag && (
                        <span className="mt-1 whitespace-nowrap rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-semibold text-rose-950 shadow-sm">
                          {red.polyTag}
                        </span>
                      )}

                      {currentWave.kind === "cluster" && (
                        <span className="mt-1 rounded-full bg-black/70 px-2 py-0.5 font-mono text-[11px] font-bold text-[#FDE047] tabular-nums">
                          {clusterMatchedCount}/{currentWave.totalSynonyms}
                        </span>
                      )}
                    </div>
                  </button>
                );
              },
            )}
          </div>

          {/* BOTTOM ROW: Warm Cream Paper Lanterns */}
          <div className="flex flex-wrap items-start justify-center gap-8 md:gap-14">
            {currentWave.creamLanterns.map((cream, idx) => {
              const isMatched = matchedIds.has(cream.id);
              const isGlowing = glowingIds.has(cream.id);
              const isWrong = wrongIds.has(cream.id);
              const isSel = selected?.side === "cream" && selected.id === cream.id;

              return (
                <button
                  key={cream.id}
                  ref={(el) => {
                    nodeRefs.current[cream.id] = el;
                  }}
                  data-lantern-id={cream.id}
                  data-lantern-side="cream"
                  type="button"
                  disabled={isMatched}
                  onPointerDown={(e) => handleNodePointerDown("cream", cream.id, cream.label, e)}
                  className={`group relative flex aspect-square w-[135px] items-center justify-center transition-all duration-500 focus:outline-none sm:w-[155px] ${
                    isMatched
                      ? "-translate-y-16 scale-75 opacity-0 pointer-events-none"
                      : "cursor-pointer"
                  }`}
                  style={
                    isWrong
                      ? { animation: "lanternShake 0.4s ease-in-out" }
                      : !isMatched
                        ? {
                            transformOrigin: "top center",
                            animation: `lanternSway ${3.6 + idx * 0.4}s ease-in-out infinite`,
                            animationDelay: `${idx * -0.55}s`,
                          }
                        : undefined
                  }
                >
                  <span className="pointer-events-none absolute bottom-full left-1/2 h-8 w-[1.5px] -translate-x-1/2 bg-gradient-to-b from-amber-200/20 to-amber-300/80" />

                  <img
                    src="/images/lantern-match/lantern-cream.webp"
                    alt={cream.label}
                    draggable={false}
                    className={`h-full w-full select-none object-contain pointer-events-none transition-all duration-200 ${
                      isGlowing || isSel
                        ? "scale-105 drop-shadow-[0_0_24px_rgba(253,224,71,0.9)]"
                        : isWrong
                          ? "drop-shadow-[0_0_20px_rgba(244,63,94,0.95)]"
                          : "drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)] group-hover:scale-105"
                    }`}
                  />

                  {/* Cream Calligraphy Pill Tag */}
                  <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center">
                    <span
                      className={`whitespace-nowrap rounded-full border-[1.5px] bg-gradient-to-b from-[#fffdf9] to-[#f9efe2] px-3.5 py-1 text-[15px] font-bold text-[#4a121b] shadow-[0_6px_16px_rgba(0,0,0,0.52)] ${
                        isWrong
                          ? "border-[#e11d48]"
                          : isSel || isGlowing
                            ? "border-[#9f1239]"
                            : "border-[#d4a259]"
                      }`}
                    >
                      {cream.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* End Modal */}
      {finished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border-2 border-[#D4B07F] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] p-6 text-center text-[#2A1519] shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-[#FDE047] shadow-md">
              <Trophy className="h-7 w-7" />
            </div>
            <h2 className="mt-3 font-serif text-2xl font-extrabold">
              {finished === "won" ? t("Thắp sáng trọn vẹn!") : t("Hết tim rồi!")}
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#6E5659]">{t("Điểm")}</p>
                <p className="mt-0.5 font-mono text-lg font-black text-[#9F1239] tabular-nums">{xp}</p>
              </div>
              <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#6E5659]">{t("Combo")}</p>
                <p className="mt-0.5 font-mono text-lg font-black text-[#D97706] tabular-nums">
                  {maxCombo}x
                </p>
              </div>
              <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#6E5659]">{t("Đã ghép")}</p>
                <p className="mt-0.5 font-mono text-lg font-black text-emerald-700 tabular-nums">
                  {matchedTotal}
                </p>
              </div>
            </div>
            <div className="mt-5 flex gap-2.5">
              {onBackToSetup && (
                <button
                  type="button"
                  onClick={onBackToSetup}
                  className="h-11 flex-1 cursor-pointer rounded-xl border border-[#D4B07F] bg-white px-4 text-sm font-bold text-[#2A1519] hover:bg-amber-50"
                >
                  {t("Chọn trò khác")}
                </button>
              )}
              <button
                type="button"
                onClick={startNewGame}
                className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#9F1239] px-4 text-sm font-bold text-white hover:bg-[#580C20]"
              >
                <RotateCcw className="h-4 w-4" /> {t("Chơi lại")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
