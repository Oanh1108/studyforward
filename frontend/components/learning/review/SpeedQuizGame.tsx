"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  RotateCcw,
  Star,
  Trophy,
  Volume2,
  XCircle,
} from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { SpacedWordItem, analyzeWordStructure } from "@/lib/spacedRepetition";
import { playEffectSound } from "./shared";
import { shuffle } from "@/lib/shuffle";

// ==========================================
// GAME 2: SPEED QUIZ (TRẮC NGHIỆM TỐC ĐỘ 10S)
// ==========================================
export interface SpeedQuizOption {
  text: string;
  englishWord: string;
}

export interface QuizQuestion {
  wordItem: SpacedWordItem;
  options: SpeedQuizOption[];
  correctAnswer: string;
}

export function SpeedQuizGame({
  wordPool,
  soundEnabled,
  onSpeech,
  onWordAnswered,
  onGameComplete,
  onBackToSetup,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onSpeech: (word: string) => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onGameComplete?: () => void;
  onBackToSetup?: () => void;
}) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongQuestions, setWrongQuestions] = useState<QuizQuestion[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [timeLeft, setTimeLeft] = useState(10);
  const [questionLimit, setQuestionLimit] = useState<number | "all">(10);

  const initQuiz = useCallback(() => {
    if (wordPool.length === 0) return;

    const count = questionLimit === "all" ? wordPool.length : Math.min(questionLimit, wordPool.length);

    // Shuffle pool to pick questions
    const shuffledPool = shuffle(wordPool);
    const chosenWords = shuffledPool.slice(0, count);

    const generated: QuizQuestion[] = chosenWords.map((target) => {
      const correct = target.meaning || target.word;
      const correctOpt: SpeedQuizOption = {
        text: correct,
        englishWord: target.word,
      };

      // Pick 3 distractors from rest of pool
      const distractors: SpeedQuizOption[] = wordPool
        .filter((w) => w.id !== target.id && (w.meaning || w.word) !== correct)
        .map((w) => ({
          text: w.meaning || w.word,
          englishWord: w.word,
        }));

      // two words with one meaning must not give two identical choices
      const different = [...new Map(distractors.map((d) => [d.text.toLowerCase(), d])).values()];
      const allOptions = shuffle([correctOpt, ...shuffle(different).slice(0, 3)]);

      return {
        wordItem: target,
        options: allOptions,
        correctAnswer: correct,
      };
    });

    setQuestions(generated);
    setQIndex(0);
    setSelectedOption(null);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setCorrectCount(0);
    setWrongQuestions([]);
    setIsFinished(false);
    setTimeLeft(10);
  }, [wordPool, questionLimit]);

  useEffect(() => {
    initQuiz();
  }, [initQuiz]);

  const currentQ = questions[qIndex];

  // Auto speech on new question
  useEffect(() => {
    if (currentQ?.wordItem?.word) {
      onSpeech(currentQ.wordItem.word);
    }
  }, [currentQ, onSpeech]);

  const nextTimerRef = useRef<NodeJS.Timeout | null>(null);

  const advanceToNext = useCallback(() => {
    if (nextTimerRef.current) {
      clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1);
      setSelectedOption(null);
      setTimeLeft(10);
    } else {
      setIsFinished(true);
      playEffectSound("victory", soundEnabled);
      onGameComplete?.();
    }
  }, [qIndex, questions.length, soundEnabled]);

  // Handle timeout
  const handleTimeout = useCallback(() => {
    if (selectedOption !== null || isFinished || !currentQ) return;
    playEffectSound("wrong", soundEnabled);
    setSelectedOption("__TIMEOUT__");
    setStreak(0);
    setWrongQuestions((prev) => [...prev, currentQ]);

    // Save timeout (wrong answer) to DB & Leitner
    if (currentQ?.wordItem) {
      onWordAnswered?.(currentQ.wordItem, false);
    }

    nextTimerRef.current = setTimeout(() => {
      advanceToNext();
    }, 3200);
  }, [selectedOption, isFinished, currentQ, soundEnabled, advanceToNext]);

  // 10s Timer per question
  useEffect(() => {
    if (isFinished || selectedOption !== null || !currentQ) return;
    if (timeLeft <= 0) {
      handleTimeout();
      return;
    }
    const timer = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [isFinished, selectedOption, currentQ, timeLeft, handleTimeout]);

  // Leaving the game must not let a pending "next question" fire later.
  useEffect(() => () => {
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
  }, []);

  const handleSelectOption = (opt: SpeedQuizOption) => {
    if (selectedOption !== null || isFinished || !currentQ) return;

    if (opt.englishWord) {
      onSpeech(opt.englishWord);
    }
    setSelectedOption(opt.text);
    const isCorrect = opt.text === currentQ.correctAnswer;

    // Record quiz answer directly to DB & Leitner
    if (currentQ?.wordItem) {
      onWordAnswered?.(currentQ.wordItem, isCorrect);
    }

    if (isCorrect) {
      playEffectSound("correct", soundEnabled);
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
      setCorrectCount((c) => c + 1);
      const points = 100 + timeLeft * 10 + nextStreak * 20;
      setScore((s) => s + points);

      nextTimerRef.current = setTimeout(() => {
        advanceToNext();
      }, 900);
    } else {
      playEffectSound("wrong", soundEnabled);
      setStreak(0);
      setWrongQuestions((prev) => [...prev, currentQ]);

      // Give user time to see the answer, or they can click Next immediately
      nextTimerRef.current = setTimeout(() => {
        advanceToNext();
      }, 3500);
    }
  };

  if (!currentQ && !isFinished) return null;

  const accuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const analysis = currentQ ? analyzeWordStructure(currentQ.wordItem.word) : null;
  const timerPct = Math.max(0, Math.min(100, (timeLeft / 10) * 100));

  return (
    <div className="mx-auto w-full max-w-4xl space-y-2.5 sm:space-y-3 animate-fade-up">
      {/* Unified Tactile Quiz HUD */}
      <div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-4 sm:py-1.5">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
            <span className="inline-flex items-center rounded-xl bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
              Câu {Math.min(qIndex + 1, questions.length)} / {questions.length}
            </span>

            <span className="inline-flex items-center gap-1 rounded-xl bg-amber-500/12 px-2.5 py-1 text-xs font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
              <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {score} pts
            </span>

            {streak > 1 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-rose-500/12 px-2.5 py-1 text-xs font-extrabold text-rose-600 dark:text-rose-400 animate-pulse">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" /> x{streak}
              </span>
            )}

            <div className="flex items-center gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-xs font-bold">
              <span className="px-1.5 text-[11px] text-[var(--text-muted)]">Số câu:</span>
              {([10, 20, "all"] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setQuestionLimit(cnt)}
                  className={`h-9 rounded-lg px-2 transition-all cursor-pointer ${
                    questionLimit === cnt
                      ? "bg-[var(--brand)] text-[var(--text-inverse)] shadow-2xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {cnt === "all" ? `Tất cả (${wordPool.length})` : `${cnt}`}
                </button>
              ))}
            </div>
          </div>

          {/* 10s Countdown Pill */}
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums ${
                timeLeft <= 3
                  ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 animate-pulse"
                  : timeLeft <= 6
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {timeLeft}s
            </span>
          </div>
        </div>

        {/* Full-bleed 10s Timer Strip */}
        <div className="h-1 w-full bg-[var(--bg-muted)]">
          <div
            className={`h-full transition-all duration-1000 ${
              timeLeft <= 3 ? "bg-rose-500" : timeLeft <= 6 ? "bg-amber-500" : "bg-emerald-500"
            }`}
            style={{ width: `${timerPct}%` }}
          />
        </div>
      </div>

      {currentQ && analysis && (
        <>
          {/* Target Word Card */}
          <div className="relative flex min-h-[120px] sm:min-h-[130px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 px-4 py-3 text-center text-white shadow-lg shadow-indigo-500/20 sm:px-8 sm:py-3.5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-violet-400/20 blur-2xl"
            />
            <button
              type="button"
              onClick={() => onSpeech(currentQ.wordItem.word)}
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white shadow-xs transition-all hover:scale-105 hover:bg-white/25 cursor-pointer"
              title="Nghe phát âm"
              aria-label="Nghe phát âm"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            </button>

            <span className="relative inline-flex items-center rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white/95">
              Chọn nghĩa đúng của từ
            </span>

            <h3 className="relative mt-1.5 text-2xl font-black tracking-tight text-white drop-shadow-xs sm:text-3xl">
              {analysis.headword}
            </h3>

            {analysis.posTags.length > 0 && (
              <div className="relative mt-1.5 flex flex-wrap justify-center gap-1.5">
                {analysis.posTags.map((tag, idx) => (
                  <span key={idx} className="rounded-lg bg-white/15 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-white">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {analysis.collocation && (
              <p className="relative mt-1 text-xs font-semibold text-indigo-100">{analysis.collocation}</p>
            )}
          </div>

          {/* 4 Tactile Choices */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
            {currentQ.options.map((opt, idx) => {
              const isChosen = selectedOption === opt.text;
              const isCorrect = opt.text === currentQ.correctAnswer;
              const showAnswer = selectedOption !== null;

              let btnClass =
                "border-[var(--border)] bg-[var(--bg-card)] shadow-[0_4px_0_0_var(--border)] hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-[0_5px_0_0_rgba(99,102,241,0.35)] active:translate-y-[2px] active:shadow-none";

              if (showAnswer) {
                if (isCorrect) {
                  btnClass =
                    "border-emerald-600 bg-emerald-500 text-white shadow-[0_4px_0_0_#059669] ring-4 ring-emerald-400/20 font-black";
                } else if (isChosen) {
                  btnClass =
                    "border-rose-600 bg-rose-500 text-white shadow-[0_4px_0_0_#e11d48] font-bold animate-shake";
                } else {
                  btnClass = "border-[var(--border)] bg-[var(--bg-card)] opacity-40";
                }
              }

              return (
                <div key={idx} className="relative grid">
                  <button
                    type="button"
                    disabled={showAnswer}
                    onClick={() => handleSelectOption(opt)}
                    className={`flex min-h-[56px] sm:min-h-[60px] items-center justify-between gap-2.5 rounded-2xl border-2 px-3 py-2 text-left text-xs font-bold transition-all duration-150 cursor-pointer sm:px-3.5 sm:py-2.5 sm:text-sm ${btnClass}`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-black sm:h-8 sm:w-8 ${
                          showAnswer && (isCorrect || isChosen)
                            ? "bg-white/20 text-white"
                            : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="line-clamp-2 leading-snug">{opt.text}</span>
                        {showAnswer && opt.englishWord && opt.englishWord.toLowerCase() !== opt.text.toLowerCase() && (
                          <span className="mt-0.5 block font-mono text-[11px] font-normal opacity-90">
                            {opt.englishWord}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="flex shrink-0 items-center gap-1.5 pr-9">
                      {showAnswer && isCorrect && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                      {showAnswer && isChosen && !isCorrect && <XCircle className="h-4 w-4" aria-hidden="true" />}
                    </span>
                  </button>
                  {showAnswer && opt.englishWord && (
                    <button
                      type="button"
                      onClick={() => onSpeech(opt.englishWord)}
                      className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--bg-card)]/90 text-[var(--brand-text)] shadow-xs transition-transform hover:scale-110 cursor-pointer"
                      title={`Nghe phát âm: ${opt.englishWord}`}
                      aria-label={`Nghe phát âm: ${opt.englishWord}`}
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Wrong Feedback Callout */}
          {selectedOption !== null && selectedOption !== currentQ.correctAnswer && (
            <div className="flex flex-col items-start justify-between gap-2.5 rounded-2xl border-2 border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 animate-fade-up sm:flex-row sm:items-center sm:px-4 sm:py-2.5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-rose-600 dark:text-rose-400 sm:text-sm">
                  <span>{selectedOption === "__TIMEOUT__" ? "Hết thời gian 10s!" : "Chưa chính xác!"}</span>
                  <span>Đáp án đúng:</span>
                  <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-black text-emerald-700 dark:text-emerald-300 sm:text-sm">
                    {currentQ.correctAnswer}
                  </span>
                </div>
                {currentQ.wordItem.example && (
                  <p className="text-[11px] italic text-[var(--text-secondary)] sm:text-xs">
                    Ví dụ: &ldquo;{currentQ.wordItem.example}&rdquo;
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={advanceToNext}
                className="btn-primary inline-flex min-h-9 shrink-0 items-center gap-1.5 self-end rounded-xl px-4 py-1.5 text-xs font-bold shadow-md transition-transform hover:scale-105 active:scale-95 sm:self-auto sm:text-sm cursor-pointer"
              >
                Câu tiếp theo <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </>
      )}

      {/* Finished Result Modal */}
      <ModalDialog isOpen={isFinished} onClose={initQuiz} maxWidth="max-w-lg">
        <div className="space-y-5 p-6 text-center sm:p-7">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
            <Trophy className="h-8 w-8" aria-hidden="true" />
          </div>

          <div className="space-y-1">
            <h3 className="text-2xl font-black text-[var(--text-primary)]">
              {accuracy >= 80 ? "Chiến Thần Tốc Độ!" : accuracy >= 50 ? "Kết Quả Rất Tốt!" : "Cố Lên, Luyện Thêm Nhé!"}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] sm:text-sm">
              Bạn đã hoàn thành phiên trắc nghiệm nhanh 10 giây.
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
              <dt className="text-[11px] font-bold text-[var(--text-muted)]">Tổng điểm</dt>
              <dd className="mt-1 font-mono text-lg font-black text-amber-500">{score}</dd>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
              <dt className="text-[11px] font-bold text-[var(--text-muted)]">Độ chính xác</dt>
              <dd className="mt-1 font-mono text-lg font-black text-emerald-500">
                {correctCount}/{questions.length} ({accuracy}%)
              </dd>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
              <dt className="text-[11px] font-bold text-[var(--text-muted)]">Max Combo</dt>
              <dd className="mt-1 font-mono text-lg font-black text-rose-500">x{maxStreak}</dd>
            </div>
          </dl>

          {wrongQuestions.length > 0 && (
            <div className="space-y-2 pt-1 text-left">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Từ vựng cần ôn lại ({wrongQuestions.length}):
              </h4>
              <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-2">
                {wrongQuestions.map((q, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 rounded-xl p-2 text-xs transition-colors hover:bg-[var(--bg-card)]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSpeech(q.wordItem.word)}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-card)] text-[var(--brand-text)] hover:scale-105 cursor-pointer"
                        aria-label={`Nghe phát âm ${q.wordItem.word}`}
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="font-extrabold text-[var(--brand-text)]">
                        {analyzeWordStructure(q.wordItem.word).headword}
                      </span>
                    </div>
                    <span className="font-medium text-[var(--text-secondary)]">
                      {q.correctAnswer}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-center">
            {onBackToSetup && (
              <button
                type="button"
                onClick={onBackToSetup}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-5 text-sm font-bold text-[var(--text-secondary)] transition-colors hover:border-[var(--brand)] hover:text-[var(--text-primary)] sm:w-auto cursor-pointer"
              >
                Chơi trò mới
              </button>
            )}
            <button
              type="button"
              onClick={initQuiz}
              className="btn-primary inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold shadow-md transition-transform hover:scale-[1.02] active:scale-[0.98] sm:w-auto cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Chơi lại lượt mới
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
