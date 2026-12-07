"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { SpacedWordItem, analyzeWordStructure, recordWordProgressToDb } from "@/lib/spacedRepetition";
import { playEffectSound } from "./shared";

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
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onSpeech: (word: string) => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onGameComplete?: () => void;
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
    const shuffledPool = [...wordPool].sort(() => Math.random() - 0.5);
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

      const shuffledDistractors = distractors.sort(() => Math.random() - 0.5).slice(0, 3);
      const allOptions = [correctOpt, ...shuffledDistractors].sort(() => Math.random() - 0.5);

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
      if (onWordAnswered) {
        onWordAnswered(currentQ.wordItem, false);
      } else {
        recordWordProgressToDb({
          word: currentQ.wordItem.word,
          meaning: currentQ.wordItem.meaning,
          example: currentQ.wordItem.example,
          listName: currentQ.wordItem.topic,
          isCorrect: false,
        });
      }
    }

    nextTimerRef.current = setTimeout(() => {
      advanceToNext();
    }, 3200);
  }, [selectedOption, isFinished, currentQ, soundEnabled, advanceToNext]);

  // 10s Timer per question
  useEffect(() => {
    if (isFinished || selectedOption !== null || !currentQ) return;

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timer);
          handleTimeout();
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isFinished, selectedOption, currentQ, handleTimeout]);

  const handleSelectOption = (opt: SpeedQuizOption) => {
    if (selectedOption !== null || isFinished || !currentQ) return;

    if (opt.englishWord) {
      onSpeech(opt.englishWord);
    }
    setSelectedOption(opt.text);
    const isCorrect = opt.text === currentQ.correctAnswer;

    // Record quiz answer directly to DB & Leitner
    if (currentQ?.wordItem) {
      if (onWordAnswered) {
        onWordAnswered(currentQ.wordItem, isCorrect);
      } else {
        recordWordProgressToDb({
          word: currentQ.wordItem.word,
          meaning: currentQ.wordItem.meaning,
          example: currentQ.wordItem.example,
          listName: currentQ.wordItem.topic,
          isCorrect,
        });
      }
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

  if (isFinished) {
    const accuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
    return (
      <div
        className="w-full max-w-2xl mx-auto p-8 rounded-3xl border text-center space-y-6 animate-fade-up shadow-xl"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        <div className="w-20 h-20 rounded-3xl bg-amber-500/15 text-amber-500 flex items-center justify-center text-4xl mx-auto animate-bounce shadow-inner">
          {accuracy >= 80 ? "🏆" : accuracy >= 50 ? "🎖️" : "🌱"}
        </div>

        <div className="space-y-1">
          <h3 className="text-2xl font-black" style={{ color: "var(--text-primary)" }}>
            {accuracy >= 80 ? "Chiến Thần Tốc Độ!" : accuracy >= 50 ? "Kết Quả Rất Tốt!" : "Cố Lên, Luyện Thêm Nhé!"}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Bạn đã hoàn thành phiên trắc nghiệm 10s tốc độ.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl border bg-[var(--bg-subtle)]" style={{ borderColor: "var(--border)" }}>
          <div>
            <div className="text-[11px] font-bold text-[var(--text-muted)]">Tổng điểm</div>
            <div className="text-xl font-black text-amber-500">{score}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold text-[var(--text-muted)]">Độ chính xác</div>
            <div className="text-xl font-black text-emerald-500">
              {correctCount}/{questions.length} ({accuracy}%)
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold text-[var(--text-muted)]">Max Combo</div>
            <div className="text-xl font-black text-rose-500">🔥 x{maxStreak}</div>
          </div>
        </div>

        {wrongQuestions.length > 0 && (
          <div className="text-left space-y-2 pt-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Từ vựng cần ôn lại ({wrongQuestions.length}):
            </h4>
            <div className="max-h-48 overflow-y-auto space-y-1.5 p-2 rounded-xl border bg-[var(--bg-subtle)]" style={{ borderColor: "var(--border)" }}>
              {wrongQuestions.map((q, idx) => (
                <div key={idx} className="text-xs flex items-center justify-between p-2 rounded-lg hover:bg-[var(--bg-card)] transition-colors">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSpeech(q.wordItem.word)}
                      className="text-xs opacity-75 hover:opacity-100"
                    >
                      🔊
                    </button>
                    <span className="font-extrabold text-blue-600 dark:text-blue-400">
                      {analyzeWordStructure(q.wordItem.word).headword}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium" style={{ color: "var(--text-secondary)" }}>
                    {q.correctAnswer}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
          <button
            type="button"
            onClick={initQuiz}
            className="w-full sm:w-auto btn-primary px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md hover:scale-102 active:scale-98 transition-transform cursor-pointer"
          >
            🔄 Chơi lại lượt mới
          </button>
        </div>
      </div>
    );
  }

  const analysis = analyzeWordStructure(currentQ.wordItem.word);

  return (
    <div className="w-full space-y-5 animate-fade-up">
      {/* Top Header stats & question count selector */}
      <div
        className="p-3.5 sm:p-4 rounded-2xl border shadow-xs flex flex-wrap items-center justify-between gap-3"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
          <span className="text-xs font-bold text-[var(--text-muted)]">
            Câu {qIndex + 1}/{questions.length}
          </span>
          <span className="text-xs font-bold text-amber-500">⭐ {score} pts</span>
          {streak > 1 && <span className="text-xs font-extrabold text-rose-500 animate-pulse">🔥 x{streak}</span>}
          
          <div className="flex items-center gap-1 pl-2 border-l" style={{ borderColor: "var(--border)" }}>
            <span className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Số câu:</span>
            {[10, 20, "all" as const].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setQuestionLimit(cnt)}
                className={`px-2 py-0.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  questionLimit === cnt
                    ? "bg-purple-600 text-white shadow-2xs"
                    : "border hover:bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                }`}
                style={{ borderColor: questionLimit === cnt ? "transparent" : "var(--border)" }}
              >
                {cnt === "all" ? `Tất cả (${wordPool.length})` : `${cnt} câu`}
              </button>
            ))}
          </div>
        </div>

        {/* 10s Timer Pill */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold" style={{ color: timeLeft <= 3 ? "#ef4444" : "var(--text-primary)" }}>
            ⏱️ {timeLeft}s
          </span>
          <div className="w-28 h-2.5 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-800">
            <div
              className={`h-full transition-all duration-1000 ${
                timeLeft <= 3 ? "bg-rose-500" : timeLeft <= 6 ? "bg-amber-500" : "bg-emerald-500"
              }`}
              style={{ width: `${(timeLeft / 10) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Target Word Card */}
      <div
        className="p-8 sm:p-12 rounded-3xl border text-center space-y-4 relative shadow-md min-h-[220px] sm:min-h-[260px] flex flex-col justify-center items-center"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        <button
          type="button"
          onClick={() => onSpeech(currentQ.wordItem.word)}
          className="absolute top-5 right-5 w-10 h-10 rounded-full bg-blue-500/10 text-blue-600 flex items-center justify-center text-base hover:scale-110 transition-transform shadow-xs"
          title="Nghe phát âm"
        >
          🔊
        </button>

        <span className="text-xs uppercase tracking-widest font-extrabold opacity-40 block">
          Chọn nghĩa đúng của từ
        </span>

        <h3 className="text-4xl sm:text-5xl font-black tracking-tight" style={{ color: "var(--brand)" }}>
          {analysis.headword}
        </h3>

        {analysis.posTags.length > 0 && (
          <div className="flex justify-center gap-2 flex-wrap">
            {analysis.posTags.map((tag, idx) => (
              <span key={idx} className="px-3 py-1 rounded-lg text-xs font-mono font-bold uppercase bg-blue-500/15 text-blue-600 dark:text-blue-400">
                {tag}
              </span>
            ))}
          </div>
        )}

        {analysis.collocation && (
          <p className="text-sm font-semibold text-purple-500">{analysis.collocation}</p>
        )}
      </div>

      {/* 4 Choices */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        {currentQ.options.map((opt, idx) => {
          const isChosen = selectedOption === opt.text;
          const isCorrect = opt.text === currentQ.correctAnswer;
          const showAnswer = selectedOption !== null;

          let btnClass = "border hover:border-blue-500/50 hover:bg-[var(--bg-muted)]";
          let styleBg = "var(--bg-card)";
          let styleBorder = "var(--border)";

          if (showAnswer) {
            if (isCorrect) {
              btnClass = "bg-emerald-500 text-white border-emerald-600 shadow-md ring-2 ring-emerald-400/40 font-black scale-101";
              styleBg = "";
              styleBorder = "";
            } else if (isChosen) {
              btnClass = "bg-rose-500 text-white border-rose-600 shadow-md font-bold scale-99";
              styleBg = "";
              styleBorder = "";
            } else {
              btnClass = "opacity-40 border";
            }
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={showAnswer}
              onClick={() => handleSelectOption(opt)}
              className={`p-4 sm:p-5 rounded-2xl text-left transition-all text-sm sm:text-base font-bold flex items-center justify-between gap-3.5 cursor-pointer shadow-2xs ${btnClass}`}
              style={{ background: styleBg || undefined, borderColor: styleBorder || undefined }}
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <span className="w-8 h-8 rounded-xl bg-black/10 dark:bg-white/10 flex items-center justify-center text-xs sm:text-sm font-black font-mono shrink-0">
                  {String.fromCharCode(65 + idx)}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="line-clamp-2 leading-snug">{opt.text}</span>
                  {showAnswer && opt.englishWord && opt.englishWord.toLowerCase() !== opt.text.toLowerCase() && (
                    <span className="block text-xs opacity-90 font-mono mt-0.5 font-normal">
                      🇬🇧 {opt.englishWord}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (opt.englishWord) onSpeech(opt.englishWord);
                  }}
                  className="w-7 h-7 rounded-full bg-blue-500/15 hover:bg-blue-500/30 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs cursor-pointer hover:scale-110 active:scale-95 transition-transform"
                  title={`Nghe phát âm: ${opt.englishWord}`}
                >
                  🔊
                </button>
                {showAnswer && isCorrect && <span className="text-lg">✓</span>}
                {showAnswer && isChosen && !isCorrect && <span className="text-lg">✕</span>}
              </div>
            </button>
          );
        })}
      </div>

      {/* Wrong Feedback: Show Correct Answer Callout */}
      {selectedOption !== null && selectedOption !== currentQ.correctAnswer && (
        <div className="p-4 sm:p-5 rounded-2xl bg-rose-500/10 border-2 border-rose-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 animate-fade-up">
          <div className="space-y-1">
            <div className="text-xs sm:text-sm font-extrabold text-rose-600 dark:text-rose-400 flex items-center gap-2 flex-wrap">
              <span>{selectedOption === "__TIMEOUT__" ? "⏱️ Hết thời gian 10s!" : "❌ Chưa chính xác!"}</span>
              <span>Đáp án đúng:</span>
              <span className="text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 rounded-xl font-black text-sm sm:text-base">
                {currentQ.correctAnswer}
              </span>
            </div>
            {currentQ.wordItem.example && (
              <p className="text-xs text-[var(--text-secondary)] italic">
                Ví dụ: &ldquo;{currentQ.wordItem.example}&rdquo;
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={advanceToNext}
            className="btn-primary px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm shrink-0 self-end sm:self-auto cursor-pointer shadow-md hover:scale-105 active:scale-95 transition-transform"
          >
            Câu tiếp theo ➔
          </button>
        </div>
      )}
    </div>
  );
}
