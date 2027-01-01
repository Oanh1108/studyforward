"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Crown,
  Flame,
  Heart,
  RotateCcw,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { analyzeWordStructure } from "@/lib/spacedRepetition";
import { shuffle } from "@/lib/shuffle";
import { useT } from "@/lib/i18n/useT";

type Phase = "tower" | "boss";
type SkillKey = "Trảm" | "Hỏa Bút" | "Quang Ấn" | "Phong Ấn";

interface QuestionItem {
  item: SpacedWordItem;
  headword: string;
  ipa: string;
  correct: string;
  options: string[];
}

interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  decay: number;
  color: string;
}

interface ShockwaveRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

interface ActiveSkillVfx {
  kind: SkillKey | "BossOrb";
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  progress: number;
  speed: number;
  color: string;
  onImpact?: () => void;
  impacted?: boolean;
}

const TOWER_FLOORS = 8;
const MAX_HEARTS = 3;
const BOSS_MAX_HP = 1000;
const HERO_MAX_HP = 100;
const BOSS_SKILLS: readonly SkillKey[] = ["Trảm", "Hỏa Bút", "Quang Ấn", "Phong Ấn"];

const SKILL_COLORS: Record<SkillKey, string> = {
  Trảm: "#34d399",
  "Hỏa Bút": "#f97316",
  "Quang Ấn": "#f59e0b",
  "Phong Ấn": "#e11d48",
};

function playTowerAudio(kind: "right" | "slash" | "boom" | "hurt" | "wrong" | "victory") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === "right") {
      [660, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.06);
        g.gain.setValueAtTime(0.11, now + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.23);
      });
    } else if (kind === "slash") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(820, now);
      osc.frequency.exponentialRampToValueAtTime(170, now + 0.14);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (kind === "boom") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.32);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (kind === "hurt" || kind === "wrong") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(kind === "hurt" ? 190 : 150, now);
      osc.frequency.linearRampToValueAtTime(75, now + 0.22);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        const t0 = now + i * 0.07;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.11, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
        osc.connect(g).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.3);
      });
    }
    window.setTimeout(() => ctx.close().catch(() => {}), 550);
  } catch {
    /* ignore audio errors */
  }
}

function buildQuestion(item: SpacedWordItem, pool: SpacedWordItem[]): QuestionItem {
  const st = analyzeWordStructure(item.word);
  const correct = item.meaning || item.word;
  const distractors = shuffle(
    pool
      .filter((w) => w.id !== item.id && (w.meaning || w.word).toLowerCase() !== correct.toLowerCase())
      .map((w) => w.meaning || w.word),
  );
  const uniqueDistractors = [...new Set(distractors)].slice(0, 3);
  const options = shuffle([correct, ...uniqueDistractors]);
  const rawIpa = item.phonetic?.trim() || st.phonetic?.trim() || "";
  const cleanLower = st.headword.toLowerCase().trim();
  const ipa = rawIpa && rawIpa.replace(/[ˈˌ/]/g, "").toLowerCase() !== cleanLower ? rawIpa : "";
  return { item, headword: st.headword, ipa, correct, options };
}

export function VocabTowerGame({
  wordPool,
  soundEnabled,
  onToggleSound,
  onWordAnswered,
  onBackToSetup,
  onGameComplete,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onToggleSound?: () => void;
  onSpeech?: (word: string) => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onBackToSetup?: () => void;
  onGameComplete?: () => void;
}) {
  const t = useT();
  const [phase, setPhase] = useState<Phase>("tower");
  const [deck, setDeck] = useState<SpacedWordItem[]>(() => shuffle(wordPool));
  const [floorIdx, setFloorIdx] = useState(0);
  const [bossTurn, setBossTurn] = useState(0);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [heroHp, setHeroHp] = useState(HERO_MAX_HP);
  const [bossHp, setBossHp] = useState(BOSS_MAX_HP);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [totalDamage, setTotalDamage] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [bossBanner, setBossBanner] = useState(false);

  // Combat animation states
  const [heroLunge, setHeroLunge] = useState(false);
  const [bossLunge, setBossLunge] = useState(false);
  const [bossHitFlash, setBossHitFlash] = useState(false);
  const [heroHitFlash, setHeroHitFlash] = useState(false);
  const [heroRedFlash, setHeroRedFlash] = useState(false);
  const [screenShake, setScreenShake] = useState(false);
  const [damagePopup, setDamagePopup] = useState<{
    side: "boss" | "hero";
    text: string;
    crit?: boolean;
  } | null>(null);

  const [outcome, setOutcome] = useState<"won" | "lost" | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heroSpriteRef = useRef<HTMLDivElement>(null);
  const bossSpriteRef = useRef<HTMLDivElement>(null);
  const vfxParticlesRef = useRef<VfxParticle[]>([]);
  const shockwavesRef = useRef<ShockwaveRing[]>([]);
  const activeSkillsRef = useRef<ActiveSkillVfx[]>([]);

  const phaseRef = useRef<Phase>(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const currentItem = useMemo(() => {
    if (deck.length === 0) return null;
    if (phase === "tower") return deck[floorIdx % deck.length];
    return deck[(TOWER_FLOORS + bossTurn) % deck.length];
  }, [deck, phase, floorIdx, bossTurn]);

  const question = useMemo(
    () => (currentItem ? buildQuestion(currentItem, wordPool) : null),
    [currentItem, wordPool],
  );

  const speakWord = useCallback((rawWord: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const clean = analyzeWordStructure(rawWord).cleanForSpeech;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = "en-US";
    u.rate = 0.92;
    window.speechSynthesis.speak(u);
  }, []);

  const enterBossPhase = useCallback(() => {
    setPhase("boss");
    setHeroHp(HERO_MAX_HP);
    setBossHp(BOSS_MAX_HP);
    setSelectedOpt(null);
    setBossBanner(true);
    window.setTimeout(() => setBossBanner(false), 1550);
  }, []);

  const resetFullRun = useCallback(() => {
    setDeck(shuffle(wordPool));
    setPhase("tower");
    setFloorIdx(0);
    setBossTurn(0);
    setHearts(MAX_HEARTS);
    setHeroHp(HERO_MAX_HP);
    setBossHp(BOSS_MAX_HP);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setTotalDamage(0);
    setSelectedOpt(null);
    setOutcome(null);
    setBossBanner(false);
    vfxParticlesRef.current = [];
    shockwavesRef.current = [];
    activeSkillsRef.current = [];
  }, [wordPool]);

  const retryBossOnly = useCallback(() => {
    setOutcome(null);
    setHearts(MAX_HEARTS);
    setBossTurn(0);
    vfxParticlesRef.current = [];
    shockwavesRef.current = [];
    activeSkillsRef.current = [];
    enterBossPhase();
  }, [enterBossPhase]);

  const burstParticles = useCallback((x: number, y: number, colors: string[], count = 30) => {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 2.4 + Math.random() * 6.5;
      vfxParticlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2.2 + Math.random() * 3.8,
        alpha: 1,
        decay: 0.022 + Math.random() * 0.018,
        color: colors[i % colors.length],
      });
    }
    shockwavesRef.current.push({
      x,
      y,
      r: 14,
      maxR: 120,
      alpha: 0.95,
      color: colors[0],
      lineWidth: 4,
    });
  }, []);

  // Continuous Canvas2D VFX: Ambient dust/petals + Spirit/Shadow foot aura + Skill projectiles + Shockwaves
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };
    resize();
    window.addEventListener("resize", resize);

    const ambient = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 2 + (i % 4) * 1.1,
      vx: 0.00018 + (i % 3) * 0.0001,
      vy: -(0.00025 + (i % 4) * 0.0001),
      rot: Math.random() * Math.PI * 2,
      pink: i % 3 === 0,
    }));

    let raf = 0;
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const isBoss = phaseRef.current === "boss";

      // 1. Ambient dust / petals
      for (const p of ambient) {
        if (isBoss) {
          p.x -= p.vx * 1.8;
          p.y += Math.abs(p.vy) * 1.6;
          p.rot += 0.02;
          if (p.y > 1.05) p.y = -0.05;
          if (p.x < -0.05) p.x = 1.05;
        } else {
          p.y += p.vy;
          p.x += Math.sin(p.rot) * 0.00012;
          p.rot += 0.01;
          if (p.y < -0.05) p.y = 1.05;
        }

        ctx.save();
        ctx.translate(p.x * w, p.y * h);
        ctx.rotate(p.rot);
        if (isBoss && p.pink) {
          ctx.fillStyle = "rgba(253, 164, 175, 0.65)";
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.5, p.r * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = isBoss ? "rgba(252, 211, 77, 0.55)" : "rgba(253, 224, 71, 0.45)";
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Rising spirit qi (Hero) & shadow qi (Boss) from characters' feet
      if (isBoss) {
        const heroEl = heroSpriteRef.current;
        if (heroEl && Math.random() < 0.45) {
          const hr = heroEl.getBoundingClientRect();
          const fx = hr.left - rect.left + hr.width * (0.28 + Math.random() * 0.44);
          const fy = hr.bottom - rect.top - 10;
          vfxParticlesRef.current.push({
            x: fx,
            y: fy,
            vx: (Math.random() - 0.5) * 0.6,
            vy: -(1.0 + Math.random() * 1.5),
            r: 1.8 + Math.random() * 2.4,
            alpha: 0.85,
            decay: 0.016,
            color: Math.random() < 0.65 ? "#6ee7b7" : "#fde047",
          });
        }
        const bossEl = bossSpriteRef.current;
        if (bossEl && Math.random() < 0.5) {
          const br = bossEl.getBoundingClientRect();
          const fx = br.left - rect.left + br.width * (0.26 + Math.random() * 0.48);
          const fy = br.bottom - rect.top - 10;
          vfxParticlesRef.current.push({
            x: fx,
            y: fy,
            vx: (Math.random() - 0.5) * 0.7,
            vy: -(1.1 + Math.random() * 1.7),
            r: 2 + Math.random() * 2.6,
            alpha: 0.85,
            decay: 0.016,
            color: Math.random() < 0.6 ? "#f43f5e" : "#fb923c",
          });
        }
      }

      // 3. Active Combat Skill Projectiles
      const nextSkills: ActiveSkillVfx[] = [];
      for (const sk of activeSkillsRef.current) {
        sk.progress = Math.min(1, sk.progress + sk.speed);
        const cx = sk.sx + (sk.tx - sk.sx) * sk.progress;
        const cy = sk.sy + (sk.ty - sk.sy) * sk.progress;

        ctx.save();
        if (sk.kind === "Trảm") {
          // Crescent emerald-gold sword qi arc
          ctx.translate(cx, cy);
          ctx.shadowColor = "#34d399";
          ctx.shadowBlur = 22;
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 7;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.arc(-18, 0, 44, -Math.PI * 0.36, Math.PI * 0.36);
          ctx.stroke();
          ctx.strokeStyle = "#6ee7b7";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(-14, 0, 38, -Math.PI * 0.32, Math.PI * 0.32);
          ctx.stroke();
        } else if (sk.kind === "Hỏa Bút") {
          // Blazing fireball with ember trail
          vfxParticlesRef.current.push({
            x: cx + (Math.random() - 0.5) * 14,
            y: cy + (Math.random() - 0.5) * 14,
            vx: -1.5 - Math.random() * 2,
            vy: (Math.random() - 0.5) * 1.5,
            r: 3 + Math.random() * 4,
            alpha: 0.95,
            decay: 0.04,
            color: Math.random() < 0.5 ? "#f97316" : "#fde047",
          });
          const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 26);
          grad.addColorStop(0, "#ffffff");
          grad.addColorStop(0.35, "#fde047");
          grad.addColorStop(0.75, "#f97316");
          grad.addColorStop(1, "rgba(249, 115, 22, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, 26, 0, Math.PI * 2);
          ctx.fill();
        } else if (sk.kind === "Quang Ấn") {
          // Giant golden beam descending straight from the moon onto Boss's head
          const beamTop = 0;
          const beamH = sk.ty * Math.min(1, sk.progress * 1.6);
          const beamW = 54 * (1 - sk.progress * 0.25);
          const grad = ctx.createLinearGradient(sk.tx - beamW, 0, sk.tx + beamW, 0);
          grad.addColorStop(0, "rgba(245, 158, 11, 0)");
          grad.addColorStop(0.35, "rgba(253, 224, 71, 0.75)");
          grad.addColorStop(0.5, "rgba(255, 255, 255, 0.95)");
          grad.addColorStop(0.65, "rgba(253, 224, 71, 0.75)");
          grad.addColorStop(1, "rgba(245, 158, 11, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(sk.tx - beamW, beamTop, beamW * 2, beamH);
        } else if (sk.kind === "Phong Ấn") {
          // Crimson-gold rotating seal projectile
          ctx.translate(cx, cy);
          ctx.rotate(sk.progress * Math.PI * 4);
          ctx.shadowColor = "#e11d48";
          ctx.shadowBlur = 18;
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 3;
          ctx.strokeRect(-18, -18, 36, 36);
          ctx.strokeStyle = "#f43f5e";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 24, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // BossOrb: crimson shadow-qi orb flying toward Hero
          vfxParticlesRef.current.push({
            x: cx + (Math.random() - 0.5) * 10,
            y: cy + (Math.random() - 0.5) * 10,
            vx: 1.4 + Math.random() * 1.6,
            vy: (Math.random() - 0.5) * 1.4,
            r: 2.5 + Math.random() * 3,
            alpha: 0.9,
            decay: 0.045,
            color: "#f43f5e",
          });
          const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, 24);
          grad.addColorStop(0, "#ffe4e6");
          grad.addColorStop(0.4, "#f43f5e");
          grad.addColorStop(1, "rgba(244, 63, 94, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, 24, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (sk.progress >= 1) {
          if (!sk.impacted) {
            sk.impacted = true;
            sk.onImpact?.();
          }
        } else {
          nextSkills.push(sk);
        }
      }
      activeSkillsRef.current = nextSkills;

      // 4. Update & draw expanding shockwave rings
      const nextRings: ShockwaveRing[] = [];
      for (const sw of shockwavesRef.current) {
        sw.r += 5.5;
        sw.alpha -= 0.042;
        if (sw.alpha > 0.02 && sw.r < sw.maxR) {
          nextRings.push(sw);
          ctx.save();
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
          ctx.strokeStyle = sw.color;
          ctx.globalAlpha = sw.alpha;
          ctx.lineWidth = sw.lineWidth;
          ctx.stroke();
          ctx.restore();
        }
      }
      shockwavesRef.current = nextRings;

      // 5. Update & draw burst / qi particles
      const nextVfx: VfxParticle[] = [];
      for (const vp of vfxParticlesRef.current) {
        vp.x += vp.vx;
        vp.y += vp.vy;
        vp.alpha -= vp.decay;
        if (vp.alpha > 0.02) {
          nextVfx.push(vp);
          ctx.save();
          ctx.globalAlpha = vp.alpha;
          ctx.fillStyle = vp.color;
          ctx.shadowColor = vp.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(vp.x, vp.y, vp.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      vfxParticlesRef.current = nextVfx;

      ctx.restore();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const launchSkillVfx = useCallback(
    (kind: SkillKey | "BossOrb", onImpact: () => void) => {
      const canvas = canvasRef.current;
      const heroEl = heroSpriteRef.current;
      const bossEl = bossSpriteRef.current;
      if (!canvas || !heroEl || !bossEl) {
        onImpact();
        return;
      }
      const cRect = canvas.getBoundingClientRect();
      const hRect = heroEl.getBoundingClientRect();
      const bRect = bossEl.getBoundingClientRect();

      const hx = hRect.left - cRect.left + hRect.width * 0.62;
      const hy = hRect.top - cRect.top + hRect.height * 0.45;
      const bx = bRect.left - cRect.left + bRect.width * 0.42;
      const by = bRect.top - cRect.top + bRect.height * 0.45;

      const isBossOrb = kind === "BossOrb";
      activeSkillsRef.current.push({
        kind,
        sx: isBossOrb ? bx : kind === "Quang Ấn" ? bx : hx,
        sy: isBossOrb ? by : kind === "Quang Ấn" ? 0 : hy,
        tx: isBossOrb ? hx : bx,
        ty: isBossOrb ? hy : by,
        progress: 0,
        speed: kind === "Quang Ấn" ? 0.085 : 0.075,
        color: isBossOrb ? "#f43f5e" : SKILL_COLORS[kind],
        onImpact,
      });
    },
    [],
  );

  const handleSelectOption = useCallback(
    (opt: string, optIdx?: number) => {
      if (!question || selectedOpt !== null || outcome !== null) return;
      setSelectedOpt(opt);
      const isCorrect = opt === question.correct;
      onWordAnswered?.(question.item, isCorrect);

      if (phase === "tower") {
        if (isCorrect) {
          if (soundEnabled) playTowerAudio("right");
          const ns = streak + 1;
          setStreak(ns);
          setMaxStreak((m) => Math.max(m, ns));
          setScore((sc) => sc + 100 + ns * 15);
          window.setTimeout(() => {
            setSelectedOpt(null);
            if (floorIdx + 1 >= TOWER_FLOORS) {
              enterBossPhase();
            } else {
              setFloorIdx((f) => f + 1);
            }
          }, 620);
        } else {
          if (soundEnabled) playTowerAudio("wrong");
          setStreak(0);
          setScreenShake(true);
          window.setTimeout(() => setScreenShake(false), 380);
          const nh = Math.max(0, hearts - 1);
          setHearts(nh);
          window.setTimeout(() => {
            setSelectedOpt(null);
            if (nh <= 0) {
              setOutcome("lost");
            } else if (floorIdx + 1 >= TOWER_FLOORS) {
              enterBossPhase();
            } else {
              setFloorIdx((f) => f + 1);
            }
          }, 900);
        }
      } else {
        // BOSS MODE
        if (isCorrect) {
          if (soundEnabled) playTowerAudio("slash");
          const ns = streak + 1;
          setStreak(ns);
          setMaxStreak((m) => Math.max(m, ns));
          const isCrit = ns >= 2;
          const dmg = isCrit ? 340 : 250;
          setTotalDamage((d) => d + dmg);
          setScore((sc) => sc + (isCrit ? 220 : 150));

          const resolvedIdx = optIdx ?? Math.max(0, question.options.indexOf(opt));
          const skillName = BOSS_SKILLS[resolvedIdx % BOSS_SKILLS.length];

          setHeroLunge(true);
          window.setTimeout(() => setHeroLunge(false), 260);

          launchSkillVfx(skillName, () => {
            if (soundEnabled) playTowerAudio("boom");
            const canvas = canvasRef.current;
            const bossEl = bossSpriteRef.current;
            if (canvas && bossEl) {
              const cRect = canvas.getBoundingClientRect();
              const bRect = bossEl.getBoundingClientRect();
              burstParticles(
                bRect.left - cRect.left + bRect.width * 0.5,
                bRect.top - cRect.top + bRect.height * 0.45,
                [SKILL_COLORS[skillName], "#fde047", "#ffffff"],
                skillName === "Phong Ấn" ? 42 : 30,
              );
            }

            setBossHitFlash(true);
            setScreenShake(true);
            setDamagePopup({
              side: "boss",
              text: isCrit ? `-${dmg} CRIT!` : `-${dmg}`,
              crit: true,
            });

            window.setTimeout(() => {
              setBossHitFlash(false);
              setScreenShake(false);
            }, 380);
            window.setTimeout(() => setDamagePopup(null), 900);

            const nextBossHp = Math.max(0, bossHp - dmg);
            setBossHp(nextBossHp);
            window.setTimeout(() => {
              setSelectedOpt(null);
              if (nextBossHp <= 0) {
                if (soundEnabled) playTowerAudio("victory");
                setOutcome("won");
                onGameComplete?.();
              } else {
                setBossTurn((bt) => bt + 1);
              }
            }, 680);
          });
        } else {
          if (soundEnabled) playTowerAudio("slash");
          setStreak(0);
          setBossLunge(true);
          window.setTimeout(() => setBossLunge(false), 260);

          launchSkillVfx("BossOrb", () => {
            if (soundEnabled) playTowerAudio("hurt");
            const canvas = canvasRef.current;
            const heroEl = heroSpriteRef.current;
            if (canvas && heroEl) {
              const cRect = canvas.getBoundingClientRect();
              const hRect = heroEl.getBoundingClientRect();
              burstParticles(
                hRect.left - cRect.left + hRect.width * 0.5,
                hRect.top - cRect.top + hRect.height * 0.45,
                ["#f43f5e", "#fb923c", "#ffffff"],
                28,
              );
            }

            setHeroHitFlash(true);
            setHeroRedFlash(true);
            setScreenShake(true);
            setDamagePopup({ side: "hero", text: "-34 HP" });

            window.setTimeout(() => {
              setHeroHitFlash(false);
              setHeroRedFlash(false);
              setScreenShake(false);
            }, 380);
            window.setTimeout(() => setDamagePopup(null), 900);

            const nextHeroHp = Math.max(0, heroHp - 34);
            const nextHearts = Math.max(0, hearts - 1);
            setHeroHp(nextHeroHp);
            setHearts(nextHearts);
            window.setTimeout(() => {
              setSelectedOpt(null);
              if (nextHeroHp <= 0 || nextHearts <= 0) {
                setOutcome("lost");
              } else {
                setBossTurn((bt) => bt + 1);
              }
            }, 720);
          });
        }
      }
    },
    [
      question,
      selectedOpt,
      outcome,
      onWordAnswered,
      phase,
      soundEnabled,
      streak,
      floorIdx,
      enterBossPhase,
      hearts,
      launchSkillVfx,
      burstParticles,
      bossHp,
      onGameComplete,
      heroHp,
    ],
  );

  // Keyboard shortcuts: 1-4
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!question || selectedOpt !== null || outcome !== null) return;
      if (["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const opt = question.options[idx];
        if (opt) {
          e.preventDefault();
          handleSelectOption(opt, idx);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [question, selectedOpt, outcome, handleSelectOption]);

  const towerProgressPct = Math.min(100, ((floorIdx + (phase === "boss" ? 1 : 0)) / TOWER_FLOORS) * 100);

  return (
    <div
      className="relative flex h-dvh w-screen flex-col justify-between overflow-hidden bg-[#1D0B0F]"
      style={screenShake ? { animation: "towerShake 0.38s ease-out" } : undefined}
    >
      <style>{`
        @keyframes spinCW {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes spinCCW {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        @keyframes heroBreath {
          0%, 100% {
            transform: translateY(0px);
            filter: drop-shadow(0 0 14px rgba(52, 211, 153, 0.55)) drop-shadow(0 0 26px rgba(251, 191, 36, 0.35));
          }
          50% {
            transform: translateY(-7px);
            filter: drop-shadow(0 0 24px rgba(52, 211, 153, 0.9)) drop-shadow(0 0 38px rgba(251, 191, 36, 0.65));
          }
        }
        @keyframes bossBreath {
          0%, 100% {
            transform: translateY(0px);
            filter: drop-shadow(0 0 16px rgba(244, 63, 94, 0.6)) drop-shadow(0 0 28px rgba(249, 115, 22, 0.4));
          }
          50% {
            transform: translateY(-9px);
            filter: drop-shadow(0 0 26px rgba(244, 63, 94, 0.95)) drop-shadow(0 0 42px rgba(249, 115, 22, 0.75));
          }
        }
        @keyframes towerShake {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(-8px, 4px); }
          40% { transform: translate(8px, -4px); }
          60% { transform: translate(-6px, -3px); }
          80% { transform: translate(6px, 3px); }
        }
      `}</style>

      {/* Background Cross-Fade Stack (z-0) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/tower-boss/tower-interior.jpg"
          alt=""
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[800ms] ${
            phase === "tower" ? "opacity-100" : "opacity-0"
          }`}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/tower-boss/boss-arena.jpg"
          alt=""
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[800ms] ${
            phase === "boss" ? "opacity-100" : "opacity-0"
          }`}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/10 to-black/60" />
        {heroRedFlash && <div className="absolute inset-0 bg-rose-600/25" />}
      </div>

      {/* VFX Particle & Skill Canvas (z-20) */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-20 h-full w-full" />

      {/* 1. Top Floating HUD blended into background (z-30) */}
      <header className="relative z-30 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-b from-[#160B0E]/45 via-[#160B0E]/15 to-transparent px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-2.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)] sm:gap-3.5">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label={t("Quay lại")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#FAF5F0] outline-none ring-0 hover:bg-white/10 focus:outline-none focus-visible:outline-none focus-visible:ring-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <span className="rounded-full bg-[#9F1239] px-3.5 py-1 text-xs font-extrabold text-white shadow-xs">
            {phase === "tower"
              ? `${t("Tầng")} ${Math.min(TOWER_FLOORS, floorIdx + 1)}/${TOWER_FLOORS}`
              : t("Đỉnh Tháp · Boss")}
          </span>
          <div className="flex items-center gap-1" aria-label={t("Mạng còn")}>
            {Array.from({ length: MAX_HEARTS }).map((_, i) => (
              <Heart
                key={i}
                className={`h-4 w-4 ${i < hearts ? "fill-rose-500 text-rose-500" : "text-white/20"}`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)] sm:gap-3">
          {streak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-extrabold text-amber-300">
              <Flame className="h-3.5 w-3.5" /> {streak}
            </span>
          )}
          <span className="text-xs font-extrabold tabular-nums text-[#FAF5F0] sm:text-sm">
            {score} {t("điểm")}
          </span>
          <button
            type="button"
            onClick={() => (phase === "tower" ? enterBossPhase() : resetFullRun())}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-amber-400 px-3 text-xs font-extrabold text-[#2F2018] shadow-xs hover:bg-amber-300"
          >
            <Swords className="h-3.5 w-3.5" />
            <span>{phase === "tower" ? t("Đấu Boss") : t("Về Tầng 1")}</span>
          </button>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={t("Bật/tắt âm thanh")}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#FAF5F0] outline-none ring-0 hover:bg-white/10 focus:outline-none focus-visible:outline-none focus-visible:ring-0"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          )}
        </div>
      </header>

      {/* Tower Progress OR Boss HP Bars with Delayed White Ghost Bar */}
      <div className="relative z-20 mx-auto mt-1 w-full max-w-3xl px-4">
        {phase === "tower" ? (
          <div className="flex items-center gap-3 rounded-full border border-amber-300/20 bg-black/40 px-4 py-1.5 text-xs font-bold text-[#FAF5F0] backdrop-blur-sm">
            <span>{t("Tiến độ tháp")}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#9F1239] to-[#F59E0B] transition-all duration-300"
                style={{ width: `${towerProgressPct}%` }}
              />
            </div>
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Crown className="h-3.5 w-3.5" /> {t("Boss Đỉnh Tháp")}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-amber-300/25 bg-black/45 p-2.5 backdrop-blur-md">
            {/* Hero HP */}
            <div>
              <div className="flex items-center justify-between text-xs font-extrabold text-emerald-300">
                <span>{t("Học Sĩ StudyForward")}</span>
                <span className="tabular-nums">{heroHp}/{HERO_MAX_HP}</span>
              </div>
              <div className="relative mt-1 h-2.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-white/80 transition-all duration-700 ease-out"
                  style={{ width: `${(heroHp / HERO_MAX_HP) * 100}%` }}
                />
                <div
                  className="relative h-full rounded-full bg-emerald-500 transition-all duration-200"
                  style={{ width: `${(heroHp / HERO_MAX_HP) * 100}%` }}
                />
              </div>
            </div>
            {/* Boss HP (drains right-to-left) */}
            <div>
              <div className="flex items-center justify-between text-xs font-extrabold text-amber-300">
                <span className="tabular-nums">{bossHp}/{BOSS_MAX_HP}</span>
                <span>{t("Yêu Quái Hắc Mặc")}</span>
              </div>
              <div className="relative mt-1 flex h-2.5 justify-end overflow-hidden rounded-full bg-white/15">
                <div
                  className="absolute inset-y-0 right-0 rounded-full bg-white/80 transition-all duration-700 ease-out"
                  style={{ width: `${(bossHp / BOSS_MAX_HP) * 100}%` }}
                />
                <div
                  className="relative h-full rounded-full bg-gradient-to-l from-[#9F1239] to-[#F59E0B] transition-all duration-200"
                  style={{ width: `${(bossHp / BOSS_MAX_HP) * 100}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Boss Entrance Banner */}
      {bossBanner && (
        <div className="pointer-events-none fixed inset-x-0 top-28 z-40 flex justify-center px-4">
          <div className="rounded-2xl border-2 border-amber-300 bg-[#580C20]/95 px-6 py-3 text-center text-sm font-black tracking-wide text-amber-200 shadow-2xl backdrop-blur-md sm:text-base">
            {t("ĐỈNH THÁP ĐÃ MỞ · ⚔️ YÊU QUÁI HẮC MẶC XUẤT HIỆN!")}
          </div>
        </div>
      )}

      {/* Boss Arena Duel Characters standing firmly on stone courtyard */}
      <div className="pointer-events-none relative z-10 mx-auto flex w-full max-w-4xl flex-1 items-end justify-between px-4 pb-2 sm:px-10">
        {phase === "boss" && (
          <>
            {/* Hero + 3D Emerald-Gold Magic Circle */}
            <div
              ref={heroSpriteRef}
              className={`relative flex flex-col items-center transition-transform duration-200 ${
                heroLunge ? "translate-x-20 scale-105" : ""
              }`}
            >
              {damagePopup?.side === "hero" && (
                <span className="mb-1 animate-bounce text-xl font-black text-rose-400 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                  {damagePopup.text}
                </span>
              )}

              {/* 3D Rotating Magic Circle under Hero */}
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  bottom: "-8px",
                  left: "50%",
                  width: "210px",
                  height: "210px",
                  marginLeft: "-105px",
                  transform: "perspective(500px) rotateX(72deg)",
                  pointerEvents: "none",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "9999px",
                    border: "2.5px solid rgba(52, 211, 153, 0.85)",
                    boxShadow: "0 0 18px rgba(52, 211, 153, 0.5), inset 0 0 14px rgba(52, 211, 153, 0.35)",
                    animation: "spinCW 9s linear infinite",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    inset: "22px",
                    borderRadius: "9999px",
                    border: "2px dashed rgba(251, 191, 36, 0.85)",
                    animation: "spinCCW 6s linear infinite",
                  }}
                />
              </div>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/tower-boss/hero.webp"
                alt="Học Sĩ StudyForward"
                className="relative z-10 h-44 w-44 object-contain sm:h-56 sm:w-56"
                style={
                  heroHitFlash
                    ? { filter: "brightness(3.2) drop-shadow(0 0 24px #ffffff)" }
                    : { animation: "heroBreath 2.8s ease-in-out infinite" }
                }
              />
            </div>

            {/* Boss + 3D Crimson-Orange Magic Circle */}
            <div
              ref={bossSpriteRef}
              className={`relative flex flex-col items-center transition-transform duration-200 ${
                bossLunge ? "-translate-x-20 scale-105" : ""
              }`}
            >
              {damagePopup?.side === "boss" && (
                <span className="mb-1 animate-bounce text-xl font-black text-[#FDE047] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:text-2xl">
                  {damagePopup.text}
                </span>
              )}

              {/* 3D Rotating Magic Circle under Boss */}
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  bottom: "-8px",
                  left: "50%",
                  width: "210px",
                  height: "210px",
                  marginLeft: "-105px",
                  transform: "perspective(500px) rotateX(72deg)",
                  pointerEvents: "none",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "9999px",
                    border: "2.5px solid rgba(244, 63, 94, 0.85)",
                    boxShadow: "0 0 20px rgba(244, 63, 94, 0.55), inset 0 0 14px rgba(244, 63, 94, 0.35)",
                    animation: "spinCCW 8s linear infinite",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    inset: "22px",
                    borderRadius: "9999px",
                    border: "2px dashed rgba(251, 146, 60, 0.85)",
                    animation: "spinCW 5s linear infinite",
                  }}
                />
              </div>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/tower-boss/boss.webp"
                alt="Yêu Quái Hắc Mặc"
                className="relative z-10 h-48 w-48 object-contain sm:h-60 sm:w-60"
                style={
                  bossHitFlash
                    ? { filter: "brightness(3.2) drop-shadow(0 0 28px #ffffff)" }
                    : { animation: "bossBreath 3.1s ease-in-out infinite" }
                }
              />
            </div>
          </>
        )}
      </div>

      {/* 3. Compact Cream Scroll Question Card (max-w-[660px], 4 brass rivets) */}
      {question && (
        <div className="relative z-20 mx-auto mb-3 w-[calc(100%-1.5rem)] max-w-[660px] rounded-[22px] border-2 border-[#c9a675] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] p-3.5 shadow-[0_18px_40px_rgba(18,8,10,0.45)] sm:mb-4 sm:p-4">
          {/* 4 Corner Brass Rivets */}
          {["left-2.5 top-2.5", "right-2.5 top-2.5", "left-2.5 bottom-2.5", "right-2.5 bottom-2.5"].map((pos) => (
            <span
              key={pos}
              aria-hidden="true"
              className={`pointer-events-none absolute ${pos} h-2 w-2 rounded-full bg-[#D97706]/70 shadow-inner`}
            />
          ))}

          <div className="text-center">
            <span className="inline-block rounded-full border border-[#D97706]/40 bg-amber-100/80 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#9F1239]">
              {phase === "tower"
                ? t("THỬ THÁCH {n} · CHỌN NGHĨA ĐÚNG", { n: floorIdx + 1 })
                : t("ĐÒN TẤN CÔNG {n} · CHỌN NGHĨA ĐỂ XUẤT CHIÊU", { n: bossTurn + 1 })}
            </span>

            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2.5">
              <h2 className="font-serif text-2xl font-extrabold text-[#24191C] sm:text-3xl">
                {question.headword}
              </h2>
              <button
                type="button"
                onClick={() => speakWord(question.item.word)}
                aria-label={t("Nghe phát âm")}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#9F1239] text-white hover:bg-[#7A1B2E]"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
              {question.ipa && (
                <span className="font-mono text-xs font-semibold text-[#6E5659]">
                  {question.ipa}
                </span>
              )}
            </div>
          </div>

          {/* 2x2 Answer Grid */}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {question.options.map((opt, idx) => {
              const chosen = selectedOpt === opt;
              const isRight = opt === question.correct;
              const showFeedback = selectedOpt !== null;

              let btnClass =
                "border-[#d4b892] bg-white text-[#24191C] hover:border-[#9F1239] shadow-[0_3px_0_#c9a675]";
              if (showFeedback) {
                if (isRight) {
                  btnClass = "border-emerald-600 bg-emerald-50 text-emerald-950";
                } else if (chosen && !isRight) {
                  btnClass = "border-rose-700 bg-rose-50 text-rose-950";
                } else {
                  btnClass = "border-[#e5d5c5] bg-white/60 text-[#8C7F80]";
                }
              }

              return (
                <button
                  key={`${opt}-${idx}`}
                  type="button"
                  disabled={showFeedback}
                  onClick={() => handleSelectOption(opt, idx)}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm font-bold transition-all active:translate-y-0.5 disabled:cursor-default ${btnClass}`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F3E6D8] font-mono text-xs font-extrabold text-[#7A1B2E]">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{opt}</span>
                  {phase === "boss" && (
                    <span className="shrink-0 rounded-md bg-[#9F1239]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#9F1239]">
                      {t(BOSS_SKILLS[idx % BOSS_SKILLS.length])}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* End Summary Modal */}
      {outcome && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#c9a675] bg-[#FAF5F0] shadow-2xl">
            <div className="border-b border-[#E6D6C8] bg-gradient-to-br from-[#F3EAE3] via-[#FAF5F0] to-amber-50/70 px-6 py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-white shadow-md">
                <Trophy className="h-7 w-7 text-[#FDE68A]" />
              </div>
              <h2 className="mt-3 text-2xl font-extrabold text-[#24191C]">
                {outcome === "won" ? t("Chiến thắng Yêu Quái Hắc Mặc!") : t("Hết lực chiến!")}
              </h2>
            </div>

            <div className="space-y-4 p-6">
              <dl className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                  <dt className="text-[10px] font-bold uppercase text-[#6E5659]">{t("Điểm")}</dt>
                  <dd className="mt-0.5 text-lg font-black tabular-nums text-[#8C2332]">{score}</dd>
                </div>
                <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                  <dt className="text-[10px] font-bold uppercase text-[#6E5659]">{t("Chuỗi cao nhất")}</dt>
                  <dd className="mt-0.5 text-lg font-black tabular-nums text-[#D97706]">{maxStreak}x</dd>
                </div>
                <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                  <dt className="text-[10px] font-bold uppercase text-[#6E5659]">{t("Tổng sát thương")}</dt>
                  <dd className="mt-0.5 text-lg font-black tabular-nums text-emerald-700">{totalDamage}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={resetFullRun}
                  className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#c9a675] bg-white px-4 text-sm font-bold text-[#24191C] hover:bg-[#F3EAE3]"
                >
                  <RotateCcw className="h-4 w-4" /> {t("Chiến lại từ đầu")}
                </button>
                <button
                  type="button"
                  onClick={retryBossOnly}
                  className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#9F1239] px-4 text-sm font-bold text-white hover:bg-[#7A1B2E]"
                >
                  <Swords className="h-4 w-4" /> {t("Đấu Boss lại")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
