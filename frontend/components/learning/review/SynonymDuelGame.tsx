"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Flame, Heart, RotateCcw, Swords, Trophy, Volume2, VolumeX } from "lucide-react";
import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { shuffle } from "@/lib/shuffle";
import { useT } from "@/lib/i18n/useT";
import { buildPlayableSynonymPairs, type RichSynonymPair } from "@/lib/vocabulary/synonymBank";
import { playEffectSound } from "./shared";

interface DuelRound {
  pair: RichSynonymPair;
  promptWord: string;
  correctSynonym: string;
  options: string[];
}

interface DuelSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

const MAX_HEARTS = 3;
const TOTAL_ROUNDS = 10;

function highlightWordInSentence(sentence: string, target: string) {
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = sentence.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, idx) =>
    part.toLowerCase() === target.toLowerCase() ? (
      <mark key={idx} className="rounded bg-[#9F1239]/15 px-1.5 py-0.5 font-extrabold text-[#9F1239]">
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

export function SynonymDuelGame({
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
  const pairs = useMemo(() => buildPlayableSynonymPairs(wordPool, 14), [wordPool]);

  const [rounds, setRounds] = useState<DuelRound[]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [xp, setXp] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [finished, setFinished] = useState<"won" | "lost" | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetCardRef = useRef<HTMLDivElement | null>(null);
  const sparksRef = useRef<DuelSpark[]>([]);

  const startNewGame = useCallback(() => {
    const selected = pairs.slice(0, Math.min(TOTAL_ROUNDS, pairs.length));
    const built: DuelRound[] = selected.map((pair, idx) => {
      const swap = !pair.sentence && idx % 2 === 1;
      const promptWord = swap ? pair.w2 : pair.w1;
      const correctSynonym = swap ? pair.w1 : pair.w2;
      const distractors = shuffle(
        pairs
          .filter((p) => p.w1 !== pair.w1 && p.w2 !== pair.w2)
          .map((p) => (Math.random() < 0.5 ? p.w1 : p.w2)),
      )
        .filter((w) => w.toLowerCase() !== correctSynonym.toLowerCase() && w.toLowerCase() !== promptWord.toLowerCase())
        .slice(0, 3);
      return {
        pair,
        promptWord,
        correctSynonym,
        options: shuffle([correctSynonym, ...distractors]),
      };
    });
    setRounds(built);
    setRoundIdx(0);
    setSelectedOpt(null);
    setHearts(MAX_HEARTS);
    setXp(0);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setFinished(null);
  }, [pairs]);

  useEffect(() => {
    startNewGame();
  }, [startNewGame]);

  const currentRound = rounds[roundIdx] ?? null;

  // Canvas2D ambient sparks + clash burst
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

    let raf = 0;
    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      if (Math.random() < 0.25) {
        sparksRef.current.push({
          x: Math.random() * w,
          y: h + 8,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -(0.8 + Math.random() * 1.2),
          r: 1.5 + Math.random() * 2,
          alpha: 0.55,
          color: Math.random() < 0.5 ? "#FDE047" : "#FB923C",
        });
      }

      const next: DuelSpark[] = [];
      for (const s of sparksRef.current) {
        s.x += s.vx;
        s.y += s.vy;
        s.alpha -= 0.016;
        if (s.alpha > 0.02 && s.y > -20) {
          next.push(s);
          ctx.save();
          ctx.globalAlpha = s.alpha;
          ctx.fillStyle = s.color;
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      sparksRef.current = next;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const burstAtTarget = (colors: string[]) => {
    const el = targetCardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    for (let i = 0; i < 28; i++) {
      const a = (Math.PI * 2 * i) / 28 + Math.random() * 0.25;
      const spd = 2.5 + Math.random() * 5.5;
      sparksRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 3,
        alpha: 1,
        color: colors[i % colors.length],
      });
    }
  };

  const handleChoose = useCallback(
    (opt: string) => {
      if (!currentRound || selectedOpt !== null || finished) return;
      setSelectedOpt(opt);
      const isCorrect = opt.toLowerCase() === currentRound.correctSynonym.toLowerCase();
      const wordItem = currentRound.pair.itemId
        ? wordPool.find((w) => w.id === currentRound.pair.itemId)
        : undefined;
      if (wordItem) onWordAnswered?.(wordItem, isCorrect);

      if (isCorrect) {
        playEffectSound("correct", soundEnabled);
        burstAtTarget(["#34D399", "#FDE047", "#FFFFFF"]);
        onSpeech(currentRound.correctSynonym);
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));
        setCorrectCount((c) => c + 1);
        setXp((v) => v + 120 + nextCombo * 25);

        window.setTimeout(() => {
          setSelectedOpt(null);
          if (roundIdx + 1 >= rounds.length) {
            setFinished("won");
            onGameComplete?.();
          } else {
            setRoundIdx((r) => r + 1);
          }
        }, 900);
      } else {
        playEffectSound("wrong", soundEnabled);
        burstAtTarget(["#F43F5E", "#FB923C"]);
        setCombo(0);
        setShaking(true);
        window.setTimeout(() => setShaking(false), 320);
        const nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);

        window.setTimeout(() => {
          setSelectedOpt(null);
          if (nextHearts <= 0) {
            setFinished("lost");
          } else if (roundIdx + 1 >= rounds.length) {
            setFinished("won");
            onGameComplete?.();
          } else {
            setRoundIdx((r) => r + 1);
          }
        }, 1000);
      }
    },
    [
      combo,
      currentRound,
      finished,
      hearts,
      onGameComplete,
      onSpeech,
      onWordAnswered,
      roundIdx,
      rounds.length,
      selectedOpt,
      soundEnabled,
      wordPool,
    ],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!currentRound || selectedOpt !== null || finished) return;
      if (["1", "2", "3", "4"].includes(e.key)) {
        const opt = currentRound.options[Number(e.key) - 1];
        if (opt) {
          e.preventDefault();
          handleChoose(opt);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentRound, finished, handleChoose, selectedOpt]);

  return (
    <div
      className={`relative flex h-dvh w-screen flex-col justify-between overflow-hidden bg-[#1D0B0F] text-[#FFFDF9] select-none ${
        shaking ? "translate-x-1" : ""
      } transition-transform duration-75`}
    >
      <img
        src="/images/game-covers/synonymduel.jpg"
        alt=""
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-[#160B0E]/55 via-[#160B0E]/20 to-[#160B0E]/70" />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-[5] h-full w-full" />

      {/* Top Blended HUD */}
      <header className="relative z-20 flex items-center justify-between bg-gradient-to-b from-[#160B0E]/45 via-[#160B0E]/15 to-transparent px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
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
          <div className="flex items-center gap-1">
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
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 px-2.5 py-0.5 text-xs font-extrabold text-[#FDE047]">
              <Flame className="h-3.5 w-3.5" /> {combo}x
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
          <span className="font-mono text-xs font-bold text-amber-100 tabular-nums">
            {Math.min(roundIdx + 1, rounds.length)}/{rounds.length}
          </span>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={t("Âm thanh")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-amber-100 hover:bg-white/10"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-white/45" />}
            </button>
          )}
        </div>
      </header>

      {/* Center Target Card */}
      {currentRound && (
        <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4">
          <div
            ref={targetCardRef}
            className="w-full rounded-[26px] border-2 border-[#c9a675] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] p-6 text-center text-[#24191C] shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D97706]/40 bg-amber-100/80 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#9F1239]">
              <Swords className="h-3 w-3" /> {t("CHỌN LÁ BÀI ĐỒNG NGHĨA THAY THẾ")}
            </span>

            <div className="mt-3 flex items-center justify-center gap-2.5">
              <h2 className="font-serif text-3xl font-extrabold sm:text-4xl">{currentRound.promptWord}</h2>
              <button
                type="button"
                onClick={() => onSpeech(currentRound.promptWord)}
                aria-label={t("Nghe")}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#9F1239] text-white hover:bg-[#580C20]"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-1.5 text-sm font-bold text-[#7A5C58]">{currentRound.pair.meaning}</p>

            {currentRound.pair.sentence && (
              <p className="mt-4 rounded-2xl border border-[#E5D6C3] bg-white/80 px-4 py-3 text-sm font-medium text-[#2A1519] sm:text-base">
                “{highlightWordInSentence(currentRound.pair.sentence, currentRound.promptWord)}”
              </p>
            )}
          </div>
        </div>
      )}

      {/* 4 Card Clash Cards in Hand */}
      {currentRound && (
        <div className="relative z-20 mx-auto mb-5 w-full max-w-3xl px-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {currentRound.options.map((opt, idx) => {
              const isChosen = selectedOpt === opt;
              const isRight = opt.toLowerCase() === currentRound.correctSynonym.toLowerCase();
              const showFeedback = selectedOpt !== null;

              let cardCls =
                "border-[#D4B07F] bg-gradient-to-b from-[#FFFDF9] to-[#F5EBDF] text-[#2A1519] hover:-translate-y-1.5 hover:border-[#FDE047] shadow-[0_6px_0_#9E7E57,0_14px_28px_rgba(0,0,0,0.45)]";
              if (showFeedback) {
                if (isRight) {
                  cardCls =
                    "-translate-y-2 border-emerald-400 bg-gradient-to-b from-emerald-50 to-emerald-100 text-emerald-950 ring-4 ring-emerald-400/45 shadow-xl";
                } else if (isChosen && !isRight) {
                  cardCls =
                    "border-rose-500 bg-gradient-to-b from-rose-50 to-rose-100 text-rose-950 ring-4 ring-rose-500/40";
                } else {
                  cardCls = "border-[#D4B07F]/40 bg-white/50 text-stone-400 opacity-60";
                }
              }

              return (
                <button
                  key={`${opt}-${idx}`}
                  type="button"
                  disabled={showFeedback}
                  onClick={() => handleChoose(opt)}
                  className={`relative flex min-h-[92px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-3 text-center transition-all disabled:cursor-default ${cardCls}`}
                >
                  <span className="absolute left-2.5 top-2 font-mono text-[10px] font-extrabold text-[#9F1239]/70">
                    {idx + 1}
                  </span>
                  <span className="text-base font-extrabold tracking-wide sm:text-lg">{opt}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Summary Modal */}
      {finished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border-2 border-[#D4B07F] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] p-6 text-center text-[#2A1519] shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-[#FDE047] shadow-md">
              <Trophy className="h-7 w-7" />
            </div>
            <h2 className="mt-3 font-serif text-2xl font-extrabold">
              {finished === "won" ? t("Chiến thắng Đấu Trường!") : t("Hết tim rồi!")}
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#6E5659]">{t("Điểm")}</p>
                <p className="mt-0.5 text-lg font-black text-[#9F1239] tabular-nums">{xp}</p>
              </div>
              <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#6E5659]">{t("Combo")}</p>
                <p className="mt-0.5 text-lg font-black text-[#D97706] tabular-nums">{maxCombo}x</p>
              </div>
              <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#6E5659]">{t("Đúng")}</p>
                <p className="mt-0.5 text-lg font-black text-emerald-700 tabular-nums">{correctCount}</p>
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
