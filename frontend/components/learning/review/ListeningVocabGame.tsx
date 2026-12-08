"use client";

import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { getFarmStars, addFarmStars } from "@/lib/farmSystem";
import { SpacedWordItem, analyzeWordStructure } from "@/lib/spacedRepetition";
import { SHOW_FARM, playEffectSound } from "./shared";
import { ChevronLeft, ChevronRight, Flame, Lightbulb, Volume2 } from "lucide-react";
import { focusRing } from "../dictation/PracticeParts";
import { GameSummary } from "./GameSummary";
import { hideAnswer } from "@/lib/vocabulary/games";

// ==========================================
// GAME 4: LISTENING DICTATION (LUYỆN NGHE TỪ VỰNG)
// ==========================================
export function ListeningVocabGame({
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
  gameInfo?: {
    gameName: string;
    folderName: string;
    totalWords: number;
  };
  onBackToSetup?: () => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onGameComplete?: () => void;
}) {
  // The words of this round: all of them, or only the missed ones when replaying.
  const [queue, setQueue] = useState(wordPool);
  const [index, setIndex] = useState(0);
  // Only the first try at each word counts; "Làm lại" is for practice.
  const [results, setResults] = useState<Record<number, boolean>>({});
  const [bestStreak, setBestStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [userInput, setUserInput] = useState("");
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [streak, setStreak] = useState(0);
  const [speechSpeed, setSpeechSpeed] = useState<0.8 | 1.0>(1.0);
  const [showHint, setShowHint] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [farmStars, setFarmStars] = useState<number>(getFarmStars());

  useEffect(() => {
    const handleStarsUpdate = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === "number") setFarmStars(detail);
      else setFarmStars(getFarmStars());
    };
    window.addEventListener("farm-stars-updated", handleStarsUpdate);
    return () => window.removeEventListener("farm-stars-updated", handleStarsUpdate);
  }, []);

  const currentItem = queue[index];
  const targetStructure = currentItem ? analyzeWordStructure(currentItem.word) : null;
  const targetHeadword = targetStructure ? targetStructure.headword.trim() : "";

  const playWordAudio = (rawWord: string, rate: number = 1.0) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const clean = analyzeWordStructure(rawWord).cleanForSpeech;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "en-US";
    utterance.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const enVoice = voices.find(
      (v) => v.lang.startsWith("en-") && (v.name.includes("Google") || v.name.includes("Natural") || v.name.includes("Samantha"))
    ) || voices.find((v) => v.lang.startsWith("en"));
    if (enVoice) utterance.voice = enVoice;
    window.speechSynthesis.speak(utterance);
  };

  // Auto-play audio when switching word
  useEffect(() => {
    if (currentItem && !finished) {
      setUserInput("");
      setIsAnswerRevealed(false);
      setIsCorrect(null);
      setShowHint(false);
      const timer = setTimeout(() => {
        playWordAudio(currentItem.word, speechSpeed);
        inputRef.current?.focus();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [index, currentItem, finished]);

  const settle = (correct: boolean) => {
    if (index in results) return;
    setResults({ ...results, [index]: correct });
    const run = correct ? streak + 1 : 0;
    setStreak(run);
    setBestStreak(Math.max(bestStreak, run));
    if (correct) addFarmStars(100 * Math.min(run, 5));
  };

  const handleCheck = () => {
    if (!currentItem || isAnswerRevealed) return;
    if (!userInput.trim()) return;
    const userClean = userInput.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    const targetClean = targetHeadword.toLowerCase().replace(/[^a-z0-9]/g, "");

    const correct = userClean === targetClean;
    setIsCorrect(correct);
    setIsAnswerRevealed(true);

    playEffectSound(correct ? "correct" : "wrong", soundEnabled);
    settle(correct);

    // Persist to Database & Leitner
    onWordAnswered?.(currentItem, correct);
  };

  // Words stepped over with the arrows still have to be answered before the round ends.
  const unanswered = queue.findIndex((_, i) => !(i in results));
  const handleNext = () => {
    if (index < queue.length - 1) setIndex(index + 1);
    else if (unanswered >= 0) setIndex(unanswered);
    else {
      setFinished(true);
      onGameComplete?.();
    }
  };

  const restart = (list: SpacedWordItem[]) => {
    setQueue(list);
    setIndex(0);
    setResults({});
    setStreak(0);
    setBestStreak(0);
    setUserInput("");
    setIsAnswerRevealed(false);
    setIsCorrect(null);
    setFinished(false);
  };

  const handlePrev = () => {
    if (index > 0) {
      setIndex((i) => i - 1);
    }
  };

  // Keyboard shortcuts:
  // - Ctrl: Replay pronunciation audio
  // - Enter: Check answer (if typing) / Go to next word (if revealed)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (finished) return;
      // Replay audio on pressing Ctrl
      if (e.key === "Control") {
        if (currentItem) {
          playWordAudio(currentItem.word, speechSpeed);
        }
        return;
      }

      // Enter on a focused button is that button's own press; handling it here too would skip a word.
      if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !(e.target as HTMLElement | null)?.closest?.("button, a")) {
        if (isAnswerRevealed) {
          e.preventDefault();
          handleNext();
        } else if (userInput.trim()) {
          e.preventDefault();
          handleCheck();
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [isAnswerRevealed, userInput, index, queue.length, currentItem, speechSpeed, results, finished]);

  if (!currentItem) {
    return (
      <div className="p-8 text-center text-sm font-semibold">
        Không có từ vựng nào trong danh sách.
      </div>
    );
  }

  if (finished) {
    const right = queue.filter((_, i) => results[i]).length;
    const weak = queue.filter((_, i) => !results[i]);
    return (
      <GameSummary
        right={right}
        total={queue.length}
        stats={[
          { name: "Nghe và gõ đúng", value: `${right}/${queue.length}` },
          { name: "Chưa đúng", value: weak.length },
          { name: "Chuỗi dài nhất", value: bestStreak },
        ]}
        weak={weak}
        onSpeech={onSpeech}
        onReplay={() => restart(weak.length ? weak : wordPool)}
        onBack={onBackToSetup}
      />
    );
  }

  // Hint text: First letter + underscores
  const hintText = targetHeadword
    ? targetHeadword.split("").map((c, i) => (i === 0 ? c : "_")).join(" ")
    : "";

  const speeds = [0.8, 1.0] as const;
  const navButton = `flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:pointer-events-none disabled:opacity-30 cursor-pointer ${focusRing}`;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-sm sm:p-8 animate-fade-up">
      <div className="flex items-center gap-2">
        <button type="button" onClick={handlePrev} disabled={index <= 0} aria-label="Từ trước" className={navButton}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="flex h-10 min-w-0 items-center gap-3 rounded-xl bg-[var(--bg-subtle)] px-4">
          <span className="whitespace-nowrap text-sm font-bold tabular-nums text-[var(--text-primary)]">Từ {index + 1}/{queue.length}</span>
          <span aria-hidden="true" className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--bg-muted)]">
            <span className="block h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${((index + 1) / queue.length) * 100}%` }} />
          </span>
        </div>
        <button type="button" onClick={handleNext} disabled={index >= queue.length - 1} aria-label="Từ tiếp theo" className={navButton}>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="ml-auto flex items-center gap-2">
          {SHOW_FARM && (
            <Link href="/farm" className="rounded-full border border-emerald-500/30 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              ⭐ {farmStars.toLocaleString()} · Nông Trại
            </Link>
          )}
          {streak > 1 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 px-3 py-1.5 text-sm font-bold text-orange-700 dark:text-orange-300">
              <Flame className="h-4 w-4" aria-hidden="true" /> Chuỗi {streak}
            </span>
          )}
        </div>
      </div>

      {!isAnswerRevealed ? (
        <>
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => playWordAudio(currentItem.word, speechSpeed)}
                aria-label="Nghe lại phát âm"
                className={`flex h-24 w-24 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--text-inverse)] shadow-lg ring-8 ring-[var(--brand)]/15 transition-transform motion-safe:hover:scale-105 motion-safe:active:scale-95 cursor-pointer ${focusRing}`}
              >
                <Volume2 className="h-10 w-10" aria-hidden="true" />
              </button>
              <div role="group" aria-label="Tốc độ phát" className="flex rounded-xl bg-[var(--bg-subtle)] p-1">
                {speeds.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    aria-pressed={speechSpeed === rate}
                    onClick={() => {
                      setSpeechSpeed(rate);
                      playWordAudio(currentItem.word, rate);
                    }}
                    className={`min-h-9 rounded-lg px-3 text-sm font-bold cursor-pointer ${focusRing} ${speechSpeed === rate ? "bg-[var(--bg-card)] text-[var(--brand-text)] shadow-xs" : "text-[var(--text-secondary)]"}`}
                  >
                    {rate.toFixed(1)}x
                  </button>
                ))}
              </div>
            </div>
            <p className="text-sm text-[var(--text-muted)]">
              Nhấn <kbd className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs font-bold">Ctrl</kbd> để nghe lại
            </p>
          </div>

          <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Nghĩa tiếng Việt</p>
            <p className="mt-2 text-xl font-extrabold text-[var(--text-primary)]">{hideAnswer(currentItem.meaning, targetHeadword) || "Nghe và gõ lại từ"}</p>
            {targetStructure?.posTags && targetStructure.posTags.length > 0 && (
              <p className="mt-1 flex justify-center gap-1">
                {targetStructure.posTags.map((p) => (
                  <span key={p} className="rounded bg-[var(--brand-light)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[var(--brand-text)]">{p}</span>
                ))}
              </p>
            )}
            <button type="button" onClick={() => setShowHint(!showHint)} aria-expanded={showHint} className={`mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-[var(--brand-text)] cursor-pointer ${focusRing}`}>
              <Lightbulb className="h-4 w-4" aria-hidden="true" /> {showHint ? "Ẩn gợi ý" : "Gợi ý chữ cái"}
            </button>
            {showHint && <p className="font-mono text-base tracking-widest text-[var(--text-primary)]">{hintText} ({targetHeadword.length} chữ cái)</p>}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              ref={inputRef}
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              aria-label="Gõ lại từ tiếng Anh bạn nghe được"
              placeholder="Gõ từ tiếng Anh bạn nghe được..."
              autoComplete="off"
              spellCheck={false}
              className="min-h-14 min-w-0 flex-1 rounded-2xl border-2 border-[var(--border)] bg-[var(--bg-card)] px-5 text-lg font-bold text-[var(--text-primary)] placeholder:font-normal placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[var(--brand)]/15"
              autoFocus
            />
            <button type="button" onClick={handleCheck} disabled={!userInput.trim()} className={`min-h-14 rounded-2xl bg-[var(--brand)] px-6 text-base font-bold text-[var(--text-inverse)] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}>
              Kiểm tra <kbd className="ml-1 rounded bg-white/20 px-1.5 py-0.5 font-mono text-xs">Enter</kbd>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsAnswerRevealed(true);
              setIsCorrect(false);
              playEffectSound("wrong", soundEnabled);
              settle(false);
              onWordAnswered?.(currentItem, false);
            }}
            className={`mx-auto block min-h-9 rounded-lg px-3 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer ${focusRing}`}
          >
            Bỏ qua, xem đáp án
          </button>
        </>
      ) : (
        <div className="space-y-4 animate-fade-up">
          <div role="status" className={`rounded-2xl border-2 p-5 text-center ${isCorrect ? "border-emerald-500/40 bg-emerald-500/10" : "border-rose-500/40 bg-rose-500/10"}`}>
            <p className={`text-sm font-black uppercase tracking-wider ${isCorrect ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
              {isCorrect ? "Chính xác!" : "Chưa chính xác"}
            </p>
            <div className="mt-2 flex items-center justify-center gap-3">
              <span className="text-4xl font-black tracking-tight text-[var(--text-primary)]">{targetHeadword}</span>
              <button type="button" onClick={() => playWordAudio(currentItem.word, speechSpeed)} aria-label="Nghe lại" className={`flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-card)] text-[var(--brand-text)] cursor-pointer ${focusRing}`}>
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {targetStructure?.collocation && <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">Cụm đi kèm: {targetStructure.collocation}</p>}
            <p className="mt-1 text-base font-bold text-[var(--text-primary)]">{currentItem.meaning}</p>
          </div>
          {currentItem.example && (
            <div className="flex items-center gap-3 rounded-2xl bg-[var(--bg-subtle)] p-4">
              <p className="min-w-0 flex-1 text-sm italic text-[var(--text-secondary)]">&ldquo;{currentItem.example}&rdquo;</p>
              <button type="button" onClick={() => playWordAudio(currentItem.example!, 1.0)} aria-label="Nghe cả câu" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-card)] text-[var(--brand-text)] cursor-pointer ${focusRing}`}>
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setIsAnswerRevealed(false);
                setIsCorrect(null);
                setUserInput("");
                setTimeout(() => {
                  playWordAudio(currentItem.word, speechSpeed);
                  inputRef.current?.focus();
                }, 200);
              }}
              className={`min-h-14 rounded-2xl border-2 border-[var(--border)] text-base font-bold text-[var(--text-primary)] hover:border-[var(--brand)] cursor-pointer ${focusRing}`}
            >
              Làm lại
            </button>
            <button type="button" onClick={handleNext} className={`min-h-14 rounded-2xl bg-[var(--brand)] text-base font-bold text-[var(--text-inverse)] cursor-pointer ${focusRing}`}>
              {index === queue.length - 1 && unanswered < 0 ? "Xem kết quả" : "Từ tiếp theo"} <kbd className="ml-1 rounded bg-white/20 px-1.5 py-0.5 font-mono text-xs">Enter</kbd>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
