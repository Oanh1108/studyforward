"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { shuffle } from "@/lib/shuffle";
import { SpacedWordItem, analyzeWordStructure, recordWordProgressToDb } from "@/lib/spacedRepetition";
import { playEffectSound } from "./shared";

// ==========================================
// GAME 3: WORD SCRAMBLE (XẾP CHỮ ĐOÁN TỪ)
// ==========================================
export function WordScrambleGame({
  wordPool,
  soundEnabled,
  onSpeech,
  gameInfo,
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
  const [index, setIndex] = useState(0);
  const [scrambledLetters, setScrambledLetters] = useState<{ id: string; char: string }[]>([]);
  const [userLetters, setUserLetters] = useState<{ id: string; char: string }[]>([]);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isWrong, setIsWrong] = useState(false);
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);

  // Filter pool to valid single words (3-15 chars, only a-z)
  const validWords = useMemo(() => {
    return shuffle(wordPool
      .filter((w) => {
        const head = analyzeWordStructure(w.word).headword.toLowerCase().trim();
        return head.length >= 3 && head.length <= 15 && /^[a-z]+$/.test(head);
      }));
  }, [wordPool]);

  const currentItem = validWords[index];
  const targetWord = currentItem ? analyzeWordStructure(currentItem.word).headword.toUpperCase() : "";

  const initWord = useCallback(() => {
    if (!targetWord) return;
    const chars = targetWord.split("").map((c, i) => ({ id: `${c}-${i}-${Date.now()}`, char: c }));
    // Shuffle
    const shuffled = [...chars].sort(() => Math.random() - 0.5);
    setScrambledLetters(shuffled);
    setUserLetters([]);
    setIsSuccess(false);
    setIsWrong(false);
    setIsAnswerRevealed(false);
  }, [targetWord]);

  useEffect(() => {
    initWord();
  }, [initWord]);

  // Click letter to place into answer
  const handleSelectLetter = (item: { id: string; char: string }) => {
    if (isSuccess || isAnswerRevealed) return;
    playEffectSound("click", soundEnabled);
    setIsWrong(false);
    setScrambledLetters((prev) => prev.filter((l) => l.id !== item.id));
    const nextUser = [...userLetters, item];
    setUserLetters(nextUser);

    // Check if full word formed
    if (nextUser.length === targetWord.length) {
      const spelled = nextUser.map((l) => l.char).join("");
      if (spelled === targetWord) {
        setIsSuccess(true);
        setIsWrong(false);
        playEffectSound("correct", soundEnabled);
        if (currentItem) {
          onSpeech(currentItem.word);
          // Save correct scramble to DB & Leitner
          if (onWordAnswered) {
            onWordAnswered(currentItem, true);
          } else {
            recordWordProgressToDb({
              word: currentItem.word,
              meaning: currentItem.meaning,
              example: currentItem.example,
              listName: currentItem.topic,
              isCorrect: true,
            });
          }
        }
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setScore((s) => s + 100 * nextStreak);
      } else {
        setIsWrong(true);
        playEffectSound("wrong", soundEnabled);
        if (currentItem) {
          onSpeech(currentItem.word);
          // Save wrong scramble to DB & Leitner
          if (onWordAnswered) {
            onWordAnswered(currentItem, false);
          } else {
            recordWordProgressToDb({
              word: currentItem.word,
              meaning: currentItem.meaning,
              example: currentItem.example,
              listName: currentItem.topic,
              isCorrect: false,
            });
          }
        }
        setStreak(0);
      }
    }
  };

  // Click letter in answer to return back
  const handleReturnLetter = (item: { id: string; char: string }) => {
    if (isSuccess || isAnswerRevealed) return;
    playEffectSound("click", soundEnabled);
    setIsWrong(false);
    setUserLetters((prev) => prev.filter((l) => l.id !== item.id));
    setScrambledLetters((prev) => [...prev, item]);
  };

  // Give 1 hint letter
  const handleHint = () => {
    if (isSuccess || isAnswerRevealed || userLetters.length >= targetWord.length) return;
    const nextCharIndex = userLetters.length;
    const expectedChar = targetWord[nextCharIndex];

    const availableIndex = scrambledLetters.findIndex((l) => l.char === expectedChar);
    if (availableIndex !== -1) {
      const item = scrambledLetters[availableIndex];
      handleSelectLetter(item);
    }
  };

  // Xem đáp án khi sai hoặc bí từ
  const handleRevealAnswer = () => {
    if (isSuccess) return;
    setIsAnswerRevealed(true);
    setIsWrong(false);
    playEffectSound("flip", soundEnabled);
    if (currentItem) {
      onSpeech(currentItem.word);
      // Save revealed answer (marked needs review) to DB & Leitner
      if (onWordAnswered) {
        onWordAnswered(currentItem, false);
      } else {
        recordWordProgressToDb({
          word: currentItem.word,
          meaning: currentItem.meaning,
          example: currentItem.example,
          listName: currentItem.topic,
          isCorrect: false,
        });
      }
    }
  };

  // Thử xếp lại từ hiện tại
  const handleRetryCurrentWord = () => {
    setIsAnswerRevealed(false);
    setIsWrong(false);
    initWord();
  };

  const nextWord = () => {
    setIsAnswerRevealed(false);
    setIsWrong(false);
    if (index + 1 < validWords.length) {
      setIndex((i) => i + 1);
    } else {
      setIndex(0);
      onGameComplete?.();
    }
  };

  if (!currentItem) {
    return (
      <div className="p-8 text-center" style={{ color: "var(--text-muted)" }}>
        Không đủ từ vựng phù hợp cho trò chơi xếp chữ (cần các từ từ 3-15 ký tự).
      </div>
    );
  }

  const analysis = analyzeWordStructure(currentItem.word);

  // Xóa toàn bộ chữ đã xếp để chọn lại từ đầu
  const handleClearUserLetters = () => {
    if (isSuccess || isAnswerRevealed || userLetters.length === 0) return;
    playEffectSound("click", soundEnabled);
    setIsWrong(false);
    setScrambledLetters((prev) => [...prev, ...userLetters]);
    setUserLetters([]);
  };

  // Kích thước ô chữ đồng bộ 100% hình vuông bo góc cho cả ô ghép (trên) và phím bấm (dưới)
  // Không dùng useMemo: nằm sau các return sớm nên sẽ làm đổi thứ tự hook giữa các lần render.
  const tileSizeClass = (() => {
    const len = targetWord.length;
    if (len <= 6) return "w-12 h-12 sm:w-14 sm:h-14 text-xl sm:text-2xl rounded-2xl";
    if (len <= 8) return "w-10 h-10 sm:w-11 sm:h-11 text-base sm:text-lg rounded-xl sm:rounded-2xl";
    if (len <= 11) return "w-9 h-9 sm:w-10 sm:h-10 text-sm sm:text-base rounded-xl";
    return "w-8 h-8 sm:w-9 sm:h-9 text-xs sm:text-sm rounded-xl";
  })();

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-4 sm:gap-6 items-stretch animate-fade-up">
      {/* =========================================
          CỘT 1 (BÊN TRÁI): TOÀN BỘ KHU VỰC LÀM BÀI
          ========================================= */}
      <div className="space-y-3.5 flex flex-col justify-between h-full">
        {/* Thanh Thông Tin Game & Đổi Thiết Lập (Nằm bên trái để cột kết quả lên đều) */}
        {gameInfo && onBackToSetup && (
          <div
            className="p-3 sm:p-3.5 rounded-2xl border shadow-xs flex flex-wrap items-center justify-between gap-2.5"
            style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
          >
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold flex-wrap">
              <span className="px-2.5 py-1 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400">
                {gameInfo.gameName}
              </span>
              <span className="text-[var(--text-muted)]">•</span>
              <span style={{ color: "var(--text-primary)" }}>
                📁 {gameInfo.folderName}
              </span>
              <span className="text-[var(--text-muted)]">•</span>
              <span className="text-purple-600 dark:text-purple-400 font-black">
                {gameInfo.totalWords} từ
              </span>
            </div>

            <button
              type="button"
              onClick={onBackToSetup}
              className="px-3 py-1.5 rounded-xl border text-xs font-bold hover:bg-[var(--bg-muted)] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
              style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
              title="Quay về màn hình chọn thư mục và cài đặt"
            >
              <span>⚙️</span>
              <span className="hidden sm:inline">Đổi thiết lập / Chọn lại</span>
            </button>
          </div>
        )}

        {/* Thanh Điều Hướng & Trạng Thái Câu Hỏi */}
        <div
          className="p-3 sm:p-3.5 rounded-2xl border shadow-xs flex items-center justify-between gap-2"
          style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsAnswerRevealed(false);
                setIsWrong(false);
                setIndex((i) => Math.max(0, i - 1));
              }}
              disabled={index <= 0}
              className="w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-bold hover:bg-[var(--bg-muted)] transition-all cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
              style={{ borderColor: "var(--border)" }}
              title="Từ trước"
            >
              ◀
            </button>

            <span className="text-xs font-bold text-[var(--text-muted)]">
              Từ {index + 1}/{validWords.length}
            </span>

            <button
              type="button"
              onClick={() => {
                setIsAnswerRevealed(false);
                setIsWrong(false);
                setIndex((i) => Math.min(validWords.length - 1, i + 1));
              }}
              disabled={index >= validWords.length - 1}
              className="w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-bold hover:bg-[var(--bg-muted)] transition-all cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
              style={{ borderColor: "var(--border)" }}
              title="Từ tiếp theo"
            >
              ▶
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-500">⭐ {score} pts</span>
            {streak > 1 && <span className="text-xs font-extrabold text-rose-500 animate-pulse">🔥 x{streak}</span>}
          </div>
        </div>
          {/* Nghĩa tiếng Việt & Gợi ý từ loại */}
          <div
            className="p-5 sm:p-6 rounded-3xl border text-center space-y-2.5 shadow-sm"
            style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
          >
            <div className="flex items-center justify-center gap-2">
              <span className="text-[10px] sm:text-[11px] uppercase tracking-wider font-extrabold text-purple-600 dark:text-purple-400">
                Nghĩa tiếng Việt
              </span>
              {analysis.posTags.length > 0 && (
                <div className="flex items-center gap-1">
                  {analysis.posTags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-purple-500/15 text-purple-600 dark:text-purple-400"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <h3 className="text-2xl sm:text-3xl font-black" style={{ color: "var(--text-primary)" }}>
              {currentItem.meaning || "Không có nghĩa"}
            </h3>

            {currentItem.example && (
              <p className="text-xs sm:text-sm italic opacity-75 max-w-md mx-auto line-clamp-2">
                &ldquo;{currentItem.example}&rdquo;
              </p>
            )}
          </div>

          {/* Ô Ghép Chữ & Bảng Phím Chữ Cái */}
          <div
            className="p-5 sm:p-6 rounded-3xl border shadow-sm space-y-4 flex-1 flex flex-col justify-between"
            style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
          >
            {/* Header ô ghép */}
            <div className="flex items-center justify-between text-xs px-1">
              <span className="font-bold text-[var(--text-muted)]">
                Ô ghép chữ ({userLetters.length}/{targetWord.length} chữ cái):
              </span>
              {userLetters.length > 0 && !isSuccess && !isAnswerRevealed && (
                <button
                  type="button"
                  onClick={handleClearUserLetters}
                  className="text-xs font-bold text-rose-500 hover:text-rose-600 hover:underline cursor-pointer transition-colors"
                >
                  ✕ Xóa tất cả
                </button>
              )}
            </div>

            {/* Answer Slots */}
            <div
              className="flex flex-nowrap justify-center gap-1.5 sm:gap-2 p-3 sm:p-4 rounded-2xl border transition-colors bg-[var(--bg-subtle)] min-h-[70px] items-center overflow-x-auto"
              style={{
                borderColor: isWrong ? "#ef4444" : isAnswerRevealed ? "#10b981" : isSuccess ? "#10b981" : "var(--border)",
              }}
            >
              {Array.from({ length: targetWord.length }).map((_, i) => {
                const letter = isAnswerRevealed
                  ? { id: `revealed-${i}`, char: targetWord[i] }
                  : userLetters[i];

                return (
                  <button
                    key={i}
                    type="button"
                    disabled={isAnswerRevealed || isSuccess}
                    onClick={() => letter && !isAnswerRevealed && handleReturnLetter(letter)}
                    className={`${tileSizeClass} shrink-0 border-2 font-mono font-black flex items-center justify-center transition-all cursor-pointer shadow-xs ${
                      letter
                        ? isSuccess || isAnswerRevealed
                          ? "bg-emerald-500 text-white border-emerald-600 ring-2 ring-emerald-400/40"
                          : isWrong
                          ? "bg-rose-500 text-white border-rose-600 animate-shake"
                          : "bg-blue-600 text-white border-blue-500 hover:scale-105"
                        : "border-dashed border-gray-300 dark:border-gray-700 bg-transparent text-transparent"
                    }`}
                    title={letter && !isAnswerRevealed ? "Bấm vào ô này để gỡ chữ" : undefined}
                  >
                    {letter?.char || "·"}
                  </button>
                );
              })}
            </div>

            {/* Scrambled Letter Palette (Bàn phím chọn chữ cái) */}
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-bold text-center text-[var(--text-muted)]">
                {!isSuccess && !isAnswerRevealed ? "Bấm chọn các chữ cái bên dưới:" : "Đã hoàn thành từ này"}
              </div>

              <div className="flex flex-nowrap justify-center gap-1.5 sm:gap-2 min-h-[52px] items-center overflow-x-auto py-1">
                {!isSuccess && !isAnswerRevealed ? (
                  scrambledLetters.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectLetter(item)}
                      className={`${tileSizeClass} shrink-0 border-2 font-mono font-black flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-xs cursor-pointer hover:border-blue-500 hover:bg-blue-500/10`}
                      style={{
                        background: "var(--bg-subtle)",
                        borderColor: "var(--border)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {item.char}
                    </button>
                  ))
                ) : (
                  <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <span>✨</span>
                    <span>Bạn đã mở khóa từ vựng thành công! Xem chi tiết ở cột bên phải.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* =========================================
            CỘT 2 (BÊN PHẢI): HIỂN THỊ KẾT QUẢ & TRỢ GIÚP
            ========================================= */}
        <div className="h-full flex flex-col">
          {/* TRƯỜNG HỢP 1: LÀM ĐÚNG (SUCCESS) */}
          {isSuccess && (
            <div
              className="p-6 sm:p-8 rounded-3xl bg-emerald-500/10 border-2 border-emerald-500/35 text-center space-y-5 h-full flex flex-col justify-between shadow-sm animate-fade-up"
            >
              <div className="space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-black uppercase tracking-wider">
                  🎉 Xuất sắc! Chính xác
                </div>

                <div className="space-y-1">
                  <div className="text-3xl sm:text-4xl font-black font-mono tracking-widest text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-2.5">
                    <span>{targetWord}</span>
                    <button
                      type="button"
                      onClick={() => currentItem && onSpeech(currentItem.word)}
                      className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-600 flex items-center justify-center text-sm hover:scale-110 transition-transform cursor-pointer"
                      title="Nghe phát âm chuẩn"
                    >
                      🔊
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-emerald-500/20 text-left space-y-2 text-xs sm:text-sm">
                  <div>
                    <span className="font-extrabold text-[var(--text-primary)]">{currentItem.word}:</span>{" "}
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{currentItem.meaning}</span>
                  </div>
                  {currentItem.example && (
                    <p className="italic opacity-80 text-xs text-[var(--text-secondary)]">
                      &ldquo;{currentItem.example}&rdquo;
                    </p>
                  )}
                </div>

                <div className="inline-block px-3 py-1 rounded-xl bg-amber-500/15 text-amber-600 font-bold text-xs">
                  ⭐ +{100 * streak} điểm (Chuỗi: x{streak})
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={nextWord}
                  className="w-full btn-primary py-3.5 rounded-2xl font-bold text-sm shadow-md hover:scale-102 transition-transform cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Tiếp tục</span>
                  <span>➔</span>
                </button>
              </div>
            </div>
          )}

          {/* TRƯỜNG HỢP 2: ĐANG XEM ĐÁP ÁN (ANSWER REVEALED) */}
          {isAnswerRevealed && !isSuccess && (
            <div
              className="p-6 sm:p-8 rounded-3xl bg-amber-500/10 border-2 border-amber-500/35 text-center space-y-5 h-full flex flex-col justify-between shadow-sm animate-fade-up"
            >
              <div className="space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400 text-xs font-black uppercase tracking-wider">
                  📖 Đáp án chi tiết
                </div>

                <div className="space-y-1">
                  <div className="text-3xl sm:text-4xl font-black font-mono tracking-widest text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-2.5">
                    <span>{targetWord}</span>
                    <button
                      type="button"
                      onClick={() => currentItem && onSpeech(currentItem.word)}
                      className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 flex items-center justify-center text-sm hover:scale-110 transition-transform cursor-pointer"
                      title="Nghe phát âm chuẩn"
                    >
                      🔊
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-amber-500/20 text-left space-y-2 text-xs sm:text-sm">
                  <div>
                    <span className="font-extrabold text-[var(--text-primary)]">{currentItem.word}:</span>{" "}
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{currentItem.meaning}</span>
                  </div>
                  {currentItem.example && (
                    <p className="italic opacity-80 text-xs text-[var(--text-secondary)]">
                      &ldquo;{currentItem.example}&rdquo;
                    </p>
                  )}
                </div>

                <p className="text-xs text-[var(--text-muted)]">
                  Bạn có thể bấm &quot;Làm lại&quot; để xếp lại từ này hoặc bấm &quot;Tiếp tục&quot; để qua từ mới.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleRetryCurrentWord}
                  className="w-full py-3 rounded-2xl border hover:bg-[var(--bg-muted)] text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-xs"
                  style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
                >
                  🔄 Làm lại
                </button>
                <button
                  type="button"
                  onClick={nextWord}
                  className="w-full btn-primary py-3 rounded-2xl font-bold text-xs sm:text-sm shadow-md hover:scale-102 transition-transform cursor-pointer"
                >
                  Tiếp tục ➔
                </button>
              </div>
            </div>
          )}

          {/* TRƯỜNG HỢP 3: XẾP SAI (WRONG) - HIỂN THỊ XEM KẾT QUẢ, NÚT LÀM LẠI & TIẾP TỤC */}
          {isWrong && !isSuccess && !isAnswerRevealed && (
            <div
              className="p-6 sm:p-8 rounded-3xl bg-rose-500/10 border-2 border-rose-500/35 text-center space-y-5 h-full flex flex-col justify-between shadow-sm animate-fade-up"
            >
              <div className="space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-black uppercase tracking-wider">
                  ❌ Chưa chính xác
                </div>

                <div className="space-y-1">
                  <div className="text-xs uppercase font-bold tracking-wider text-rose-500">
                    Đáp án đúng là:
                  </div>
                  <div className="text-3xl sm:text-4xl font-black font-mono tracking-widest text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-2.5">
                    <span>{targetWord}</span>
                    <button
                      type="button"
                      onClick={() => currentItem && onSpeech(currentItem.word)}
                      className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 flex items-center justify-center text-sm hover:scale-110 transition-transform cursor-pointer"
                      title="Nghe lại phát âm chuẩn"
                    >
                      🔊
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-rose-500/20 text-left space-y-2 text-xs sm:text-sm">
                  <div>
                    <span className="font-extrabold text-[var(--text-primary)]">{currentItem.word}:</span>{" "}
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{currentItem.meaning}</span>
                  </div>
                  {currentItem.example && (
                    <p className="italic opacity-80 text-xs text-[var(--text-secondary)]">
                      &ldquo;{currentItem.example}&rdquo;
                    </p>
                  )}
                </div>

                <p className="text-xs text-[var(--text-muted)]">
                  Bạn có thể bấm &quot;Làm lại&quot; để xếp lại từ này hoặc bấm &quot;Tiếp tục&quot; để sang từ mới.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleRetryCurrentWord}
                  className="w-full py-3 rounded-2xl border hover:bg-[var(--bg-muted)] text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-xs"
                  style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
                >
                  🔄 Làm lại
                </button>
                <button
                  type="button"
                  onClick={nextWord}
                  className="w-full btn-primary py-3 rounded-2xl font-bold text-xs sm:text-sm shadow-md hover:scale-102 transition-transform cursor-pointer"
                >
                  Tiếp tục ➔
                </button>
              </div>
            </div>
          )}

          {/* TRƯỜNG HỢP 4: ĐANG LÀM BÀI BÌNH THƯỜNG (IN-PROGRESS) */}
          {!isSuccess && !isAnswerRevealed && !isWrong && (
            <div
              className="p-6 sm:p-8 rounded-3xl border text-center space-y-5 h-full flex flex-col justify-between shadow-sm"
              style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
            >
              <div className="space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-black uppercase tracking-wider">
                  🎯 Bảng kết quả & Trợ giúp
                </div>

                <div className="space-y-1">
                  <div className="text-base sm:text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                    Đã ghép: {userLetters.length} / {targetWord.length} chữ cái
                  </div>
                </div>

                <div className="text-left p-4 rounded-2xl bg-[var(--bg-subtle)] space-y-2 text-xs text-[var(--text-secondary)]">
                  <div className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                    <span>📌</span>
                    <span>Quy tắc làm bài:</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1.5 opacity-85">
                    <li>Nhấp vào chữ cái ở cột bên trái để điền vào ô trống.</li>
                    <li>Nhấp trực tiếp vào ô chữ đã điền nếu muốn gỡ bỏ.</li>
                    <li>Khi ghép đủ tất cả ký tự, kết quả đúng/sai sẽ hiện ngay tại khung này!</li>
                  </ul>
                </div>
              </div>

              {/* Các nút hỗ trợ */}
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleHint}
                  disabled={userLetters.length >= targetWord.length}
                  className="py-3 px-3 rounded-2xl border text-xs sm:text-sm font-bold hover:bg-[var(--bg-muted)] transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 shadow-xs"
                  style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
                  title="Mở 1 chữ cái gợi ý (-20pts)"
                >
                  <span>💡</span>
                  <span>Gợi ý (-20pts)</span>
                </button>

                <button
                  type="button"
                  onClick={handleRevealAnswer}
                  className="py-3 px-3 rounded-2xl border text-xs sm:text-sm font-bold hover:bg-[var(--bg-muted)] transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
                  title="Xem đáp án của từ này"
                >
                  <span>👁️</span>
                  <span>Xem đáp án</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
  );
}
