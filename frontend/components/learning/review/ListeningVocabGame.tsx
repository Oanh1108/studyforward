"use client";

import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { getFarmStars, addFarmStars } from "@/lib/farmSystem";
import { SpacedWordItem, analyzeWordStructure, recordWordProgressToDb } from "@/lib/spacedRepetition";
import { playEffectSound } from "./shared";

// ==========================================
// GAME 4: LISTENING DICTATION (LUYỆN NGHE TỪ VỰNG)
// ==========================================
export function ListeningVocabGame({
  wordPool,
  soundEnabled,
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

  const currentItem = wordPool[index];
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
    if (currentItem) {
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
  }, [index, currentItem]);

  const handleCheck = () => {
    if (!currentItem || isAnswerRevealed) return;
    if (!userInput.trim()) return;
    const userClean = userInput.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    const targetClean = targetHeadword.toLowerCase().replace(/[^a-z0-9]/g, "");

    const correct = userClean === targetClean;
    setIsCorrect(correct);
    setIsAnswerRevealed(true);

    if (correct) {
      playEffectSound("correct", soundEnabled);
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      const earned = 100 * Math.min(nextStreak, 5);
      addFarmStars(earned);
    } else {
      playEffectSound("wrong", soundEnabled);
      setStreak(0);
    }

    // Persist to Database & Leitner
    if (onWordAnswered) {
      onWordAnswered(currentItem, correct);
    } else {
      recordWordProgressToDb({
        word: currentItem.word,
        meaning: currentItem.meaning,
        example: currentItem.example,
        listName: currentItem.topic,
        isCorrect: correct,
      });
    }
  };

  const handleNext = () => {
    if (index < wordPool.length - 1) {
      setIndex((i) => i + 1);
    } else {
      setIndex(0);
      onGameComplete?.();
    }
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
      // Replay audio on pressing Ctrl
      if (e.key === "Control") {
        if (currentItem) {
          playWordAudio(currentItem.word, speechSpeed);
        }
        return;
      }

      if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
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
  }, [isAnswerRevealed, userInput, index, wordPool.length, currentItem, speechSpeed]);

  if (!currentItem) {
    return (
      <div className="p-8 text-center text-sm font-semibold">
        Không có từ vựng nào trong danh sách.
      </div>
    );
  }

  // Hint text: First letter + underscores
  const hintText = targetHeadword
    ? targetHeadword.split("").map((c, i) => (i === 0 ? c : "_")).join(" ")
    : "";

  return (
    <div className="w-full space-y-4 animate-fade-up">
      {/* Top Playing Toolbar */}
      <div
        className="p-3.5 sm:p-4 rounded-2xl border shadow-xs flex flex-wrap items-center justify-between gap-3"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-2.5 text-xs sm:text-sm font-extrabold flex-wrap">
          <span className="px-3 py-1 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
            🎧 Luyện Nghe Từ Vựng
          </span>
          <span className="text-[var(--text-muted)]">•</span>
          <span style={{ color: "var(--text-primary)" }}>
            📁 {gameInfo?.folderName || "Tất cả thư mục"}
          </span>
          <span className="text-[var(--text-muted)]">•</span>
          <span className="text-blue-600 dark:text-blue-400 font-black">
            {wordPool.length} từ
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/farm"
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500/15 via-green-500/15 to-amber-500/15 hover:from-emerald-500/25 hover:via-green-500/25 hover:to-amber-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-400 font-extrabold text-xs sm:text-sm flex items-center gap-2 transition-all cursor-pointer shadow-xs hover:scale-105 active:scale-95"
            title="Đến Nông Trại Tri Thức (Happy Farm)"
          >
            <span className="text-base animate-bounce">🌾</span>
            <span>⭐ {farmStars.toLocaleString()} sao</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-xs">
              🚜 Nông Trại
            </span>
          </Link>
        </div>

        {onBackToSetup && (
          <button
            type="button"
            onClick={onBackToSetup}
            className="px-3.5 py-1.5 rounded-xl border text-xs font-bold hover:bg-[var(--bg-muted)] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
            style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
            title="Quay về màn hình chọn thư mục và cài đặt"
          >
            <span>⚙️</span>
            <span>Đổi thiết lập / Chọn lại</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Left Column: Audio & Dictation Input */}
        <div className="flex flex-col gap-4">
          {/* Top Word Navigation Bar */}
          <div
            className="p-3.5 sm:p-4 rounded-2xl border shadow-xs flex items-center justify-between gap-3"
            style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                disabled={index <= 0}
                className="w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-bold hover:bg-[var(--bg-muted)] transition-all cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                style={{ borderColor: "var(--border)" }}
                title="Từ trước"
              >
                ◀
              </button>
              <span className="text-xs font-bold text-[var(--text-muted)]">
                Từ {index + 1}/{wordPool.length}
              </span>
              <button
                type="button"
                onClick={handleNext}
                disabled={index >= wordPool.length - 1}
                className="w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-bold hover:bg-[var(--bg-muted)] transition-all cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                style={{ borderColor: "var(--border)" }}
                title="Từ tiếp theo"
              >
                ▶
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Link
                href="/farm"
                className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-extrabold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs hover:scale-105"
                title="Bấm để đến Nông Trại Tri Thức"
              >
                <span>🌾</span>
                <span>⭐ {farmStars.toLocaleString()}</span>
                <span className="text-[10px] bg-gradient-to-r from-emerald-600 to-green-600 text-white px-2 py-0.5 rounded-full font-bold shadow-2xs">
                  🚜 Nông Trại
                </span>
              </Link>

              {streak > 1 && (
                <span className="text-xs font-extrabold text-rose-500 animate-pulse">
                  🔥 x{streak}
                </span>
              )}
            </div>
          </div>

          {/* Big Audio Listening Card */}
          <div
            className="p-6 sm:p-8 rounded-3xl border shadow-sm flex flex-col items-center justify-center text-center gap-4 relative overflow-hidden"
            style={{
              background: "linear-gradient(135deg, rgba(37, 99, 235, 0.07), rgba(124, 58, 237, 0.07))",
              borderColor: "var(--border)",
            }}
          >
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Lắng nghe phát âm từ vựng
            </div>

            <button
              type="button"
              onClick={() => playWordAudio(currentItem.word, speechSpeed)}
              className="w-20 h-20 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center text-3xl shadow-xl hover:scale-108 active:scale-95 transition-all cursor-pointer ring-4 ring-blue-500/20"
              title="Nghe lại phát âm (Phím tắt: Ctrl)"
            >
              🔊
            </button>
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600 dark:text-blue-400 opacity-80 -mt-1">
              <span>💡 Bấm</span>
              <kbd className="px-1.5 py-0.5 rounded-md font-mono text-[10px] bg-blue-500/15 border border-blue-500/30 font-bold">Ctrl</kbd>
              <span>để nghe lại</span>
            </div>

            {/* Speed Toggle */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[var(--text-muted)]">Tốc độ phát:</span>
              {[
                { rate: 0.8 as const, label: "0.8x Chậm" },
                { rate: 1.0 as const, label: "1.0x Chuẩn" },
              ].map((s) => (
                <button
                  key={s.rate}
                  type="button"
                  onClick={() => {
                    setSpeechSpeed(s.rate);
                    playWordAudio(currentItem.word, s.rate);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    speechSpeed === s.rate
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "border hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
                  }`}
                  style={{ borderColor: speechSpeed === s.rate ? "transparent" : "var(--border)" }}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Meaning hint */}
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Nghĩa tiếng Việt:</div>
              <div className="text-base sm:text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                {currentItem.meaning || "Từ vựng TOEIC"}
              </div>
              {targetStructure?.posTags && targetStructure.posTags.length > 0 && (
                <div className="flex items-center justify-center gap-1 pt-0.5">
                  {targetStructure.posTags.map((p, i) => (
                    <span key={i} className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-blue-500/15 text-blue-500">
                      {p}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Dictation Input Card */}
          <div
            className="p-5 sm:p-6 rounded-3xl border shadow-sm space-y-4"
            style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
          >
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
                Gõ lại từ tiếng Anh bạn nghe được:
              </label>
              <button
                type="button"
                onClick={() => setShowHint(!showHint)}
                className="text-xs font-bold text-amber-500 hover:text-amber-600 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>💡</span>
                <span>{showHint ? "Ẩn gợi ý" : "Gợi ý chữ cái"}</span>
              </button>
            </div>

            {showHint && (
              <div className="p-3 rounded-xl border bg-amber-500/10 border-amber-500/25 text-amber-600 dark:text-amber-400 font-mono text-sm tracking-widest text-center">
                {hintText} ({targetHeadword.length} chữ cái)
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Control") {
                    if (currentItem) playWordAudio(currentItem.word, speechSpeed);
                  }
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (!isAnswerRevealed) handleCheck();
                    else handleNext();
                  }
                }}
                readOnly={isAnswerRevealed}
                placeholder="Nhập từ vựng tiếng Anh..."
                className={`input flex-1 py-3 px-4 text-base font-bold focus:ring-2 focus:ring-blue-500/30 transition-all ${
                  isAnswerRevealed ? "opacity-85 cursor-default bg-[var(--bg-subtle)]" : ""
                }`}
                autoFocus
              />

              {!isAnswerRevealed ? (
                <button
                  type="button"
                  onClick={handleCheck}
                  disabled={!userInput.trim()}
                  className="btn-primary py-3 px-5 rounded-xl font-bold text-xs sm:text-sm shadow-md hover:scale-102 active:scale-98 transition-transform cursor-pointer shrink-0 disabled:opacity-50"
                >
                  Kiểm tra ➔
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="py-3 px-5 rounded-xl font-bold text-xs sm:text-sm shadow-md bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white hover:scale-102 active:scale-98 transition-transform cursor-pointer shrink-0 flex items-center gap-1.5"
                >
                  <span>Từ tiếp ➔</span>
                  <span className="text-[10px] opacity-80 font-mono bg-white/20 px-1.5 py-0.5 rounded">Enter ↵</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Result Reveal & Key Context */}
        <div className="h-full flex flex-col">
          {isAnswerRevealed ? (
            <div
              className={`p-6 sm:p-8 rounded-3xl border-2 text-center space-y-5 h-full flex flex-col justify-between shadow-sm animate-fade-up ${
                isCorrect
                  ? "bg-emerald-500/10 border-emerald-500/35"
                  : "bg-rose-500/10 border-rose-500/35"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-3">
                  <div className="text-3xl p-2 rounded-2xl bg-amber-500/15 text-amber-500 animate-bounce">
                    {isCorrect ? "🌾" : "🌱"}
                  </div>
                  <div>
                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                        isCorrect
                          ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-500/20 text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {isCorrect ? "🎉 Chính xác tuyệt đối!" : "❌ Chưa chính xác"}
                    </div>
                    {isCorrect && (
                      <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1">
                        +{(100 * Math.min(streak, 5)).toLocaleString()} ⭐ gửi vào Nông Trại Tri Thức!
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-3xl sm:text-4xl font-black tracking-tight text-blue-600 dark:text-blue-400 flex items-center justify-center gap-2.5">
                    <span>{targetHeadword}</span>
                    <button
                      type="button"
                      onClick={() => playWordAudio(currentItem.word, speechSpeed)}
                      className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-600 flex items-center justify-center text-base hover:scale-110 transition-transform cursor-pointer"
                      title="Nghe lại"
                    >
                      🔊
                    </button>
                  </div>
                  {targetStructure?.collocation && (
                    <div className="text-xs font-semibold text-purple-600 dark:text-purple-400">
                      Cụm đi kèm: {targetStructure.collocation}
                    </div>
                  )}
                </div>

                <div
                  className="p-4 rounded-2xl border text-left space-y-2 text-xs sm:text-sm"
                  style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
                >
                  <div>
                    <span className="font-extrabold text-[var(--text-primary)]">Nghĩa tiếng Việt:</span>{" "}
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      {currentItem.meaning}
                    </span>
                  </div>
                  {currentItem.example && (
                    <div className="pt-2 border-t" style={{ borderColor: "var(--border)" }}>
                      <div className="text-[10px] uppercase font-bold text-[var(--text-muted)] flex items-center justify-between">
                        <span>Ví dụ thực tế:</span>
                        <button
                          type="button"
                          onClick={() => playWordAudio(currentItem.example!, 1.0)}
                          className="text-[10px] font-bold text-blue-500 hover:underline cursor-pointer"
                        >
                          🔊 Nghe cả câu
                        </button>
                      </div>
                      <p className="italic opacity-85 text-xs text-[var(--text-secondary)] mt-1">
                        &ldquo;{currentItem.example}&rdquo;
                      </p>
                    </div>
                  )}
                </div>

                <div className="inline-block px-3 py-1 rounded-xl bg-amber-500/15 text-amber-600 font-bold text-xs">
                  {isCorrect ? `⭐ +${100 * Math.min(streak, 5)} điểm (Chuỗi: x${streak})` : "💾 Đã lưu vào database để nhắc ôn lại"}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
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
                  className="w-full py-3 px-3 rounded-2xl bg-white dark:bg-slate-800 text-slate-800 dark:text-white border-2 border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 text-xs sm:text-sm font-extrabold transition-all cursor-pointer shadow-md hover:shadow-lg hover:scale-102 active:scale-98 flex items-center justify-center gap-1.5"
                >
                  <span className="text-base">🔄</span>
                  <span>Nghe & Làm lại</span>
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="w-full btn-primary py-3 rounded-2xl font-bold text-xs sm:text-sm shadow-md hover:scale-102 transition-transform cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Từ tiếp theo ➔</span>
                  <span className="text-[11px] opacity-80 font-mono bg-white/20 px-1.5 py-0.5 rounded">Enter ↵</span>
                </button>
              </div>
            </div>
          ) : (
            <div
              className="p-5 sm:p-6 rounded-3xl border text-center space-y-4 h-full flex flex-col justify-between shadow-sm"
              style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-black uppercase tracking-wider">
                    🎧 Đồng Hành Cùng Bạn
                  </div>

                  <Link
                    href="/farm"
                    className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>🌾 Nông Trại Tri Thức ➔</span>
                  </Link>
                </div>

                {/* Farm Shortcut Banner */}
                <Link
                  href="/farm"
                  className="p-3 rounded-2xl border bg-gradient-to-r from-emerald-500/10 via-green-500/10 to-amber-500/10 hover:border-emerald-500/40 transition-all group flex items-center justify-between gap-3"
                  style={{ borderColor: "var(--border)" }}
                  title="Bấm để đến Nông Trại Tri Thức trồng cây & mở đất"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="text-2xl p-2 rounded-xl bg-emerald-500/20 group-hover:scale-110 transition-transform">
                      🚜
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-black text-[var(--text-primary)] group-hover:text-emerald-600 transition-colors">
                        🌾 Nông Trại Tri Thức
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        ⭐ {farmStars.toLocaleString()} sao • Mua giống cây, đất, phân &amp; nước
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform">
                    Vào Farm →
                  </span>
                </Link>

                <div className="text-left p-3.5 rounded-2xl bg-[var(--bg-subtle)] space-y-1.5 text-xs text-[var(--text-secondary)]">
                  <div className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                    <span>📌</span>
                    <span>Mẹo luyện nghe &amp; tích sao nông trại ⭐:</span>
                  </div>
                  <ul className="space-y-1 pl-4 list-disc text-[11px] leading-relaxed">
                    <li>Nhấn phím <kbd className="px-1 py-0.2 rounded bg-blue-500/10 border border-blue-500/20 font-mono text-[9px] font-bold">Ctrl</kbd> để nghe lại phát âm bất cứ lúc nào.</li>
                    <li>Gõ xong nhấn <kbd className="px-1 py-0.2 rounded bg-blue-500/10 border border-blue-500/20 font-mono text-[9px] font-bold">Enter</kbd> để kiểm tra đáp án và chuyển từ tiếp theo.</li>
                    <li>Mỗi từ đúng nhận +100 ⭐. Dùng sao mua giống cây, mở thêm đất, phân bón &amp; nước tưới!</li>
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsAnswerRevealed(true);
                  setIsCorrect(false);
                  playEffectSound("wrong", soundEnabled);
                  recordWordProgressToDb({
                    word: currentItem.word,
                    meaning: currentItem.meaning,
                    example: currentItem.example,
                    listName: currentItem.topic,
                    isCorrect: false,
                  });
                }}
                className="py-3 px-4 rounded-2xl border text-xs sm:text-sm font-bold hover:bg-[var(--bg-muted)] transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
              >
                <span>👁️</span>
                <span>Bỏ qua & Xem đáp án từ này</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
