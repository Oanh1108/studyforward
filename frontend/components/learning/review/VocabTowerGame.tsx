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

interface QuestionItem {
  item: SpacedWordItem;
  headword: string;
  ipa: string;
  correct: string;
  options: string[];
}

const TOWER_FLOORS = 8;
const MAX_HEARTS = 3;
const BOSS_MAX_HP = 1000;
const HERO_MAX_HP = 100;
const BOSS_SKILLS = ["Trảm", "Hỏa Bút", "Quang Ấn", "Phong Ấn"] as const;

function playTowerAudio(kind: "right" | "slash" | "wrong" | "victory") {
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
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (kind === "wrong") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(95, now + 0.18);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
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
  const [heroAttack, setHeroAttack] = useState(false);
  const [bossAttack, setBossAttack] = useState(false);
  const [bossHitFlash, setBossHitFlash] = useState(false);
  const [heroRedFlash, setHeroRedFlash] = useState(false);
  const [showSlashArc, setShowSlashArc] = useState(false);
  const [screenShake, setScreenShake] = useState(false);
  const [damagePopup, setDamagePopup] = useState<{
    side: "boss" | "hero";
    text: string;
    crit?: boolean;
  } | null>(null);

  const [outcome, setOutcome] = useState<"won" | "lost" | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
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
  }, [wordPool]);

  const retryBossOnly = useCallback(() => {
    setOutcome(null);
    setHearts(MAX_HEARTS);
    setBossTurn(0);
    enterBossPhase();
  }, [enterBossPhase]);

  // Ambient Canvas Particles: gold dust in tower, blossom petals + sparks in boss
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

    const particles = Array.from({ length: 34 }, (_, i) => ({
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
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const isBoss = phaseRef.current === "boss";
      for (const p of particles) {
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
          ctx.fillStyle = "rgba(253, 164, 175, 0.72)";
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.5, p.r * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = isBoss ? "rgba(252, 211, 77, 0.65)" : "rgba(253, 224, 71, 0.48)";
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const handleSelectOption = useCallback(
    (opt: string) => {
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
          window.setTimeout(() => setScreenShake(false), 320);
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

          setHeroAttack(true);
          setShowSlashArc(true);
          setBossHitFlash(true);
          setScreenShake(true);
          setDamagePopup({
            side: "boss",
            text: isCrit ? `${t("CHÍ MẠNG!")} -${dmg}` : `-${dmg}`,
            crit: isCrit,
          });

          window.setTimeout(() => {
            setHeroAttack(false);
            setShowSlashArc(false);
            setBossHitFlash(false);
            setScreenShake(false);
          }, 420);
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
          }, 700);
        } else {
          if (soundEnabled) playTowerAudio("wrong");
          setStreak(0);
          setBossAttack(true);
          setHeroRedFlash(true);
          setScreenShake(true);
          setDamagePopup({ side: "hero", text: "-34" });

          window.setTimeout(() => {
            setBossAttack(false);
            setHeroRedFlash(false);
            setScreenShake(false);
          }, 420);
          window.setTimeout(() => setDamagePopup(null), 900);

          const nextHeroHp = Math.max(0, heroHp - 34);
          setHeroHp(nextHeroHp);
          window.setTimeout(() => {
            setSelectedOpt(null);
            if (nextHeroHp <= 0) {
              setOutcome("lost");
            } else {
              setBossTurn((bt) => bt + 1);
            }
          }, 820);
        }
      }
    },
    [
      question,
      selectedOpt,
      outcome,
      phase,
      onWordAnswered,
      soundEnabled,
      streak,
      floorIdx,
      enterBossPhase,
      hearts,
      t,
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
        const opt = question.options[Number(e.key) - 1];
        if (opt) {
          e.preventDefault();
          handleSelectOption(opt);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [question, selectedOpt, outcome, handleSelectOption]);

  const towerProgressPct = Math.min(100, ((floorIdx + (phase === "boss" ? 1 : 0)) / TOWER_FLOORS) * 100);

  return (
    <div className={`relative flex h-dvh w-screen flex-col justify-between overflow-hidden bg-[#1D0B0F] ${screenShake ? "translate-x-1" : ""} transition-transform duration-75`}>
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
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-black/65" />
        {heroRedFlash && <div className="absolute inset-0 bg-rose-600/25" />}
      </div>

      {/* Particle Canvas (z-5) */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-[5] h-full w-full" />

      {/* 1. Top Frosted-Glass HUD (z-20) */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-amber-300/20 bg-[#231215]/75 px-4 py-2.5 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label={t("Quay lại")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/25 text-[#FAF5F0] hover:bg-black/45"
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

        <div className="flex items-center gap-2 sm:gap-3">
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
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/25 text-[#FAF5F0] hover:bg-black/45"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          )}
        </div>
      </header>

      {/* Tower Progress OR Boss HP Bars */}
      <div className="relative z-20 mx-auto mt-2 w-full max-w-3xl px-4">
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
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-amber-300/25 bg-black/45 p-3 backdrop-blur-md">
            {/* Hero HP */}
            <div>
              <div className="flex items-center justify-between text-xs font-extrabold text-emerald-300">
                <span>{t("Học Sĩ StudyForward")}</span>
                <span className="tabular-nums">{heroHp}/{HERO_MAX_HP}</span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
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
              <div className="mt-1 flex h-2.5 justify-end overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#9F1239] to-[#F59E0B] transition-all duration-300"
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

      {/* Boss Arena Duel Characters (only in Boss phase) */}
      <div className="pointer-events-none relative z-10 mx-auto flex w-full max-w-3xl flex-1 items-end justify-between px-6 pb-2">
        {phase === "boss" && (
          <>
            {/* Hero */}
            <div className="relative flex flex-col items-center">
              {damagePopup?.side === "hero" && (
                <span className="mb-1 animate-bounce text-xl font-black text-rose-400 drop-shadow">
                  {damagePopup.text}
                </span>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/tower-boss/hero.webp"
                alt="Học Sĩ StudyForward"
                className={`h-28 w-28 object-contain drop-shadow-xl transition-transform duration-200 sm:h-36 sm:w-36 ${
                  heroAttack ? "translate-x-16 scale-110" : "animate-pulse"
                }`}
                style={{ animationDuration: heroAttack ? "0.2s" : "3s" }}
              />
              <span className="-mt-2 h-2.5 w-20 rounded-full bg-black/45 blur-[2px]" />
            </div>

            {/* SVG Spirit-Sword Slash Arc */}
            {showSlashArc && (
              <svg viewBox="0 0 120 120" className="mb-10 h-28 w-28 animate-ping">
                <path
                  d="M15 95 Q65 25 108 15"
                  fill="none"
                  stroke="#FDE047"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M25 105 Q70 40 112 28"
                  fill="none"
                  stroke="#67E8F9"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            )}

            {/* Boss */}
            <div className="relative flex flex-col items-center">
              {damagePopup?.side === "boss" && (
                <span
                  className={`mb-1 animate-bounce font-black drop-shadow ${
                    damagePopup.crit ? "text-xl text-[#FDE047] sm:text-2xl" : "text-lg text-white"
                  }`}
                >
                  {damagePopup.text}
                </span>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/tower-boss/boss.webp"
                alt="Yêu Quái Hắc Mặc"
                className={`h-32 w-32 object-contain drop-shadow-2xl transition-all duration-200 sm:h-40 sm:w-40 ${
                  bossAttack
                    ? "-translate-x-16 scale-110"
                    : bossHitFlash
                      ? "translate-x-4 brightness-150"
                      : "animate-pulse"
                }`}
                style={{ animationDuration: bossAttack ? "0.2s" : "3.4s" }}
              />
              <span className="-mt-2 h-3 w-24 rounded-full bg-black/50 blur-[2px]" />
            </div>
          </>
        )}
      </div>

      {/* 3. Cream Scroll Question Card (max-w-[720px], 4 brass rivets) */}
      {question && (
        <div className="relative z-20 mx-auto mb-3 w-[calc(100%-1.5rem)] max-w-[720px] rounded-[24px] border-2 border-[#c9a675] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] p-4 shadow-[0_18px_40px_rgba(18,8,10,0.45)] sm:mb-5 sm:p-5">
          {/* 4 Corner Brass Rivets */}
          {["left-3 top-3", "right-3 top-3", "left-3 bottom-3", "right-3 bottom-3"].map((pos) => (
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

            <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
              <h2 className="font-serif text-3xl font-extrabold text-[#24191C] sm:text-4xl">
                {question.headword}
              </h2>
              <button
                type="button"
                onClick={() => speakWord(question.item.word)}
                aria-label={t("Nghe phát âm")}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#9F1239] text-white hover:bg-[#7A1B2E]"
              >
                <Volume2 className="h-4 w-4" />
              </button>
              {question.ipa && (
                <span className="font-mono text-xs font-semibold text-[#6E5659]">
                  {question.ipa}
                </span>
              )}
            </div>
          </div>

          {/* 2x2 Answer Grid */}
          <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                  onClick={() => handleSelectOption(opt)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm font-bold transition-all active:translate-y-0.5 disabled:cursor-default ${btnClass}`}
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
                  <RotateCcw className="h-4 w-4" /> {t("Leo lại từ đầu")}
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
