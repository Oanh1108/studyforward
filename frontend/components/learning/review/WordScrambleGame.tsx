"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Eye, Lightbulb, RotateCcw, SkipForward, Trash2, Volume2, X } from "lucide-react";
import { shuffle } from "@/lib/shuffle";
import { SpacedWordItem, analyzeWordStructure } from "@/lib/spacedRepetition";
import { eligible, hideAnswer, scrambleGain, wordAndSynonyms } from "@/lib/vocabulary/games";
import { Key, focusRing, primaryButton, quietButton } from "../dictation/PracticeParts";
import { playEffectSound } from "./shared";
import { GameSummary } from "./GameSummary";

// ==========================================
// GAME 3: WORD SCRAMBLE (XẾP CHỮ ĐOÁN TỪ)
// ==========================================

/** How the first try at a word went. "helped": right, but with a hint. */
type Outcome = "right" | "helped" | "missed" | "skipped";
type Status = "playing" | "right" | "wrong" | "revealed";

const card = "rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-sm md:p-7";
const textButton = `inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:hover:bg-transparent ${focusRing}`;

export function WordScrambleGame({
  wordPool,
  soundEnabled,
  onSpeech,
  onBackToSetup,
  onWordAnswered,
  onGameComplete,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onSpeech: (word: string) => void;
  gameInfo?: { gameName: string; folderName: string; totalWords: number };
  onBackToSetup?: () => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onGameComplete?: () => void;
}) {
  const words = useMemo(() => shuffle(eligible("scramble", wordPool)), [wordPool]);
  const [queue, setQueue] = useState(words);
  const [position, setPosition] = useState(0);
  const [attempt, setAttempt] = useState(0);
  // Only the first try at each word counts: seeing the answer and spelling it again earns nothing.
  const [outcomes, setOutcomes] = useState<Record<number, Outcome>>({});
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);

  const item = queue[position];

  const settle = (outcome: Outcome, hints: number) => {
    if (outcomes[position] !== undefined) return 0;
    setOutcomes((all) => ({ ...all, [position]: outcome }));
    const kept = outcome === "right" || outcome === "helped";
    const run = kept ? streak + 1 : 0;
    const gain = kept ? scrambleGain(run, hints) : 0;
    setStreak(run);
    setScore((s) => s + gain);
    return gain;
  };

  const next = () => {
    setAttempt(0);
    if (position + 1 < queue.length) setPosition(position + 1);
    else {
      setFinished(true);
      onGameComplete?.();
    }
  };

  const restart = (list: SpacedWordItem[]) => {
    setQueue(shuffle(list));
    setPosition(0);
    setAttempt(0);
    setOutcomes({});
    setScore(0);
    setStreak(0);
    setFinished(false);
  };

  if (!item) {
    return <p className="p-8 text-center text-[var(--text-muted)]">Không đủ từ vựng phù hợp cho trò xếp chữ (cần từ đơn 3–15 chữ cái).</p>;
  }

  if (finished) {
    const right = queue.filter((_, i) => outcomes[i] === "right").length;
    const helped = queue.filter((_, i) => outcomes[i] === "helped").length;
    const weak = queue.filter((_, i) => outcomes[i] !== "right");
    return (
      <GameSummary
        right={right}
        total={queue.length}
        stats={[
          { name: "Tự xếp đúng", value: `${right}/${queue.length}` },
          { name: "Đúng nhờ gợi ý", value: helped },
          { name: "Điểm", value: score },
        ]}
        weak={weak}
        onSpeech={onSpeech}
        onReplay={() => restart(weak.length ? weak : words)}
        onBack={onBackToSetup}
      />
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl animate-fade-up space-y-3">
      <div className="flex items-center gap-3 px-1 text-sm">
        <span className="font-bold tabular-nums text-[var(--text-primary)]">Từ {position + 1} / {queue.length}</span>
        <div role="progressbar" aria-label="Tiến độ lượt chơi" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={position + 1} className="h-1.5 w-32 overflow-hidden rounded-full bg-[var(--bg-muted)]">
          <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${((position + 1) / queue.length) * 100}%` }} />
        </div>
        <span className="ml-auto text-[var(--text-secondary)]">Điểm <strong className="tabular-nums text-[var(--text-primary)]">{score}</strong></span>
        {streak > 1 && <span className="rounded-full bg-[var(--brand-light)] px-2.5 py-0.5 text-xs font-bold text-[var(--brand-text)]">Chuỗi ×{streak}</span>}
      </div>
      <Round
        key={`${position}-${attempt}`}
        item={item}
        soundEnabled={soundEnabled}
        onSpeech={onSpeech}
        onAnswered={(correct) => onWordAnswered?.(item, correct)}
        onSettle={settle}
        onRetry={() => setAttempt((a) => a + 1)}
        onSkip={() => {
          settle("skipped", 0);
          next();
        }}
        onNext={next}
        last={position + 1 === queue.length}
      />
    </div>
  );
}

/** One word, from shuffled letters to its result. Remounted for every word and every retry. */
function Round({
  item,
  soundEnabled,
  onSpeech,
  onAnswered,
  onSettle,
  onRetry,
  onSkip,
  onNext,
  last,
}: {
  item: SpacedWordItem;
  soundEnabled: boolean;
  onSpeech: (word: string) => void;
  onAnswered: (correct: boolean) => void;
  /** Counts the try towards the score and returns the points it earned. */
  onSettle: (outcome: Outcome, hints: number) => number;
  onRetry: () => void;
  onSkip: () => void;
  onNext: () => void;
  last: boolean;
}) {
  const answer = wordAndSynonyms(item).head.toUpperCase();
  const [tiles] = useState(() => {
    const letters = answer.split("").map((char, id) => ({ id, char }));
    let mixed = shuffle(letters);
    // a "scramble" that still reads as the word gives the answer away
    for (let i = 0; i < 10 && mixed.map((l) => l.char).join("") === answer; i++) mixed = shuffle(letters);
    return mixed;
  });
  const [picked, setPicked] = useState<number[]>([]);
  const [hints, setHints] = useState(0);
  const [status, setStatus] = useState<Status>("playing");
  const [gain, setGain] = useState(0);

  const charOf = (id: number) => tiles.find((t) => t.id === id)!.char;
  const playing = status === "playing";
  const tags = analyzeWordStructure(item.word).posTags;
  const meaning = hideAnswer(item.meaning, answer);
  const example = item.example ? hideAnswer(item.example, answer) : "";

  const finish = (result: Status, usedHints: number) => {
    const correct = result === "right";
    const remembered = correct && usedHints === 0;
    setStatus(result);
    setGain(onSettle(correct ? (usedHints ? "helped" : "right") : "missed", usedHints));
    onAnswered(remembered);
    playEffectSound(correct ? "correct" : result === "wrong" ? "wrong" : "flip", soundEnabled);
    onSpeech(item.word);
  };

  const place = (ids: number[], usedHints: number) => {
    setPicked(ids);
    if (ids.length === answer.length) finish(ids.map(charOf).join("") === answer ? "right" : "wrong", usedHints);
    else playEffectSound("click", soundEnabled);
  };
  const choose = (id: number) => {
    if (playing && !picked.includes(id)) place([...picked, id], hints);
  };
  const remove = (at: number) => {
    if (!playing) return;
    setPicked(picked.filter((_, i) => i !== at));
    playEffectSound("click", soundEnabled);
  };
  const hint = () => {
    if (!playing) return;
    // letters placed after a mistake are taken back, then the next right one goes in
    let good = 0;
    while (good < picked.length && charOf(picked[good]) === answer[good]) good++;
    const kept = picked.slice(0, good);
    const tile = tiles.find((t) => !kept.includes(t.id) && t.char === answer[good]);
    if (!tile) return;
    setHints(hints + 1);
    place([...kept, tile.id], hints + 1);
  };

  useEffect(() => {
    if (!playing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest("input, textarea, select")) return;
      if (e.key === "Backspace" && picked.length) {
        e.preventDefault();
        remove(picked.length - 1);
        return;
      }
      const tile = tiles.find((t) => !picked.includes(t.id) && t.char === e.key.toUpperCase());
      if (tile) {
        e.preventDefault();
        choose(tile.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const size = answer.length <= 9 ? "h-12 w-12 text-lg max-sm:h-9 max-sm:w-9 max-sm:text-base" : "h-10 w-10 text-base max-sm:h-8 max-sm:w-8 max-sm:text-sm";
  const slotColour = status === "right" || status === "revealed" ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : status === "wrong" ? "border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300" : "border-[var(--brand)]/30 bg-[var(--brand-light)] text-[var(--brand-text)]";

  return (
    <section aria-label="Xếp chữ" className={`${card} space-y-5 text-center`}>
      <div>
        <p className="text-xl font-bold text-[var(--text-primary)]">
          {meaning || "Đoán từ theo câu ví dụ"}
          {tags.length > 0 && <span className="ml-2 text-sm font-medium text-[var(--text-muted)]">({tags.join(", ")})</span>}
        </p>
        {playing && example && <p data-testid="clue-example" className="mt-1.5 text-[var(--text-secondary)]">{example}</p>}
      </div>

      <div role="group" aria-label={`Ô ghép, ${picked.length} trên ${answer.length} chữ`} className="flex flex-wrap justify-center gap-1.5">
        {answer.split("").map((letter, i) => {
          const shown = status === "revealed" ? letter : picked[i] === undefined ? "" : charOf(picked[i]);
          return (
            <button
              key={i}
              type="button"
              disabled={!playing || !shown}
              onClick={() => remove(i)}
              aria-label={shown ? `Gỡ chữ ${shown}` : `Ô trống ${i + 1}`}
              className={`${size} rounded-xl border-2 font-bold ${focusRing} ${shown ? slotColour : "border-dashed border-[var(--border)]"}`}
            >
              {shown}
            </button>
          );
        })}
      </div>

      {playing ? (
        <>
          <div role="group" aria-label="Chữ cái" className="flex flex-wrap justify-center gap-1.5">
            {tiles.map((t) => (
              <button
                key={t.id}
                type="button"
                disabled={picked.includes(t.id)}
                onClick={() => choose(t.id)}
                className={`${size} rounded-xl border border-b-[3px] border-[var(--border)] bg-[var(--bg-card)] font-bold text-[var(--text-primary)] transition hover:border-[var(--brand)] disabled:opacity-20 disabled:hover:border-[var(--border)] ${focusRing}`}
              >
                {t.char}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1">
            <button type="button" onClick={hint} className={textButton}><Lightbulb className="h-4 w-4" aria-hidden="true" /> Gợi ý (-20 điểm)</button>
            <button type="button" onClick={() => setPicked([])} disabled={!picked.length} className={textButton}><Trash2 className="h-4 w-4" aria-hidden="true" /> Xóa</button>
            <button type="button" onClick={onSkip} className={textButton}><SkipForward className="h-4 w-4" aria-hidden="true" /> Bỏ qua</button>
            <button type="button" onClick={() => finish("revealed", hints)} className={textButton}><Eye className="h-4 w-4" aria-hidden="true" /> Xem đáp án</button>
          </div>
          <p className="text-xs text-[var(--text-muted)] max-sm:hidden">Gõ thẳng bằng bàn phím cũng được, <Key>Backspace</Key> để xóa chữ cuối.</p>
        </>
      ) : (
        <div role="status" className="space-y-3 border-t border-[var(--border)] pt-4">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${status === "right" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : status === "wrong" ? "bg-rose-500/10 text-rose-700 dark:text-rose-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>
              {status === "right" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : status === "wrong" ? <X className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
              {status === "right" ? "Chính xác" : status === "wrong" ? "Chưa đúng" : "Đáp án"}
            </span>
            <strong className="text-2xl text-[var(--text-primary)]">{item.word}</strong>
            <button type="button" onClick={() => onSpeech(item.word)} className={textButton}><Volume2 className="h-4 w-4" aria-hidden="true" /> Nghe</button>
            {gain > 0 && <span className="text-sm font-bold text-[var(--brand-text)]">+{gain} điểm</span>}
          </div>
          <p className="text-sm text-[var(--text-secondary)]">{item.meaning}</p>
          {item.example && <p className="text-sm italic text-[var(--text-secondary)]">{item.example}</p>}
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {status !== "right" && (
              <button type="button" onClick={onRetry} className={quietButton}><RotateCcw className="h-4 w-4" aria-hidden="true" /> Làm lại</button>
            )}
            <button type="button" autoFocus onClick={onNext} className={primaryButton}>
              {last ? "Xem kết quả" : "Tiếp tục"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
