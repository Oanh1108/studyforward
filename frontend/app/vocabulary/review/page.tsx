"use client";

import Link from "next/link";
import { useEffect, useState, useMemo, useCallback, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LogoutButton } from "@/components/LogoutButton";
import { getFarmStars, addFarmStars } from "@/lib/farmSystem";
import { SpacedWordItem, getNextSpacedStep, SPACED_REPETITION_PRESET_WORDS, analyzeWordStructure, recordWordProgressToDb, isDueForReview, buildSpacedWordPool, getTodayKey, SavedWordStage } from "@/lib/spacedRepetition";
import { CustomWord, playEffectSound } from "@/components/learning/review/shared";
import { MatchPairsGame } from "@/components/learning/review/MatchPairsGame";
import { SpeedQuizGame } from "@/components/learning/review/SpeedQuizGame";
import { WordScrambleGame } from "@/components/learning/review/WordScrambleGame";
import { ListeningVocabGame } from "@/components/learning/review/ListeningVocabGame";
import { SynonymBlockBlastGame } from "@/components/learning/review/SynonymBlockBlastGame";
import { MultiSelectQuizGame } from "@/components/learning/review/MultiSelectQuizGame";
import { CustomFolderDropdown } from "@/components/learning/review/CustomFolderDropdown";

// ==========================================
// MAIN SPACED REVIEW COMPONENT
// ==========================================
function SpacedReviewContent() {
  const searchParams = useSearchParams();

  const modeParam = searchParams.get("mode") as "leitner" | "game" | null;
  const initialSourceParam = searchParams.get("source") as "all" | "custom" | "preset" | null;
  const initialFolderParam = searchParams.get("folder");
  const dueParam = searchParams.get("due") === "true" || searchParams.get("dueOnly") === "true";

  // Mode: Leitner (Spaced Repetition) or Game (Gamified Learning)
  const [reviewMode, setReviewMode] = useState<"leitner" | "game">(
    modeParam === "game" ? "game" : "leitner"
  );

  // Sub-game choice in Game mode
  const [activeGame, setActiveGame] = useState<"match" | "quiz" | "scramble" | "listen" | "blockblast" | "multichoice">("match");
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Backend Custom words
  const [customWords, setCustomWords] = useState<CustomWord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filter state
  const [source, setSource] = useState<"all" | "custom" | "preset">(initialSourceParam || "all");
  const [selectedFolder, setSelectedFolder] = useState<string>(initialFolderParam || "all");
  const [intervalFilter, setIntervalFilter] = useState<number | "all" | "due">(
    dueParam ? "due" : "all"
  );
  const [wordLimit, setWordLimit] = useState<number | "all">("all");
  const [isGameStarted, setIsGameStarted] = useState(false);
  const [isLeitnerStarted, setIsLeitnerStarted] = useState(false);

  // Farm stars state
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

  // Current session deck
  const [deck, setDeck] = useState<SpacedWordItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [rememberedIds, setRememberedIds] = useState<Set<string>>(new Set());
  const [forgottenIds, setForgottenIds] = useState<Set<string>>(new Set());
  const [isFinished, setIsFinished] = useState(false);
  const [speakingWord, setSpeakingWord] = useState<string | null>(null);

  // Available folders / topics extracted dynamically from custom & preset words
  const availableFolders = useMemo(() => {
    const map = new Map<string, { name: string; count: number; source: "custom" | "preset" }>();

    const allowCustom = source === "all" || source === "custom";
    const allowPreset = source === "all" || source === "preset" || (source === "custom" && customWords.length === 0);

    if (allowCustom && customWords.length > 0) {
      customWords.forEach((cw) => {
        const name = cw.listName || "Thư mục cá nhân";
        const cur = map.get(name);
        if (cur) cur.count++;
        else map.set(name, { name, count: 1, source: "custom" });
      });
    }

    if (allowPreset) {
      SPACED_REPETITION_PRESET_WORDS.forEach((pw) => {
        const name = pw.topic || "Chu kỳ TOEIC";
        const cur = map.get(name);
        if (cur) cur.count++;
        else map.set(name, { name, count: 1, source: "preset" });
      });
    }

    return Array.from(map.values());
  }, [source, customWords]);

  const customFolders = useMemo(() => availableFolders.filter((f) => f.source === "custom"), [availableFolders]);
  const presetFolders = useMemo(() => availableFolders.filter((f) => f.source === "preset"), [availableFolders]);

  // Helper to extract root word ID ignoring retry suffixes
  const extractRawWordId = (idStr: string): string => {
    const retryIdx = idStr.indexOf("-retry-");
    return retryIdx !== -1 ? idStr.substring(0, retryIdx) : idStr;
  };

  // Helper to sync progress to database backend for ANY word
  const syncWordProgress = async (
    rawId: string,
    stage: number,
    intervalDays: number,
    isCorrect?: boolean,
    wordItem?: SpacedWordItem
  ) => {
    // 1. If it's a custom word, update in-memory state
    if (rawId.startsWith("custom-")) {
      const numId = parseInt(rawId.replace("custom-", ""), 10);
      if (!isNaN(numId)) {
        setCustomWords((prev) =>
          prev.map((cw) => (cw.id === numId ? { ...cw, stage, intervalDays } : cw))
        );
      }
    }

    // 2. Persist to server database for ANY word (both custom and preset)
    const targetWord = wordItem || deck.find((w) => extractRawWordId(w.id) === rawId);
    if (targetWord) {
      await recordWordProgressToDb({
        word: targetWord.word,
        meaning: targetWord.meaning,
        example: targetWord.example,
        listName: targetWord.topic,
        stage,
        intervalDays,
        isCorrect,
      });
    }
  };

  // Callback for minigames to update spaced repetition (Leitner) progress for answered words
  const recordGameWordResult = useCallback(
    (item: SpacedWordItem, isCorrect: boolean) => {
      if (!item) return;
      const rawId = extractRawWordId(item.id);
      const nextStep = isCorrect
        ? getNextSpacedStep(item.intervalDays || 1)
        : { nextDays: 1, nextStage: 1, label: "1 ngày" };

      item.intervalDays = nextStep.nextDays;
      item.stage = nextStep.nextStage;

      if (typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem("spaced_vocab_stages") || "{}";
          const parsed = JSON.parse(raw);
          const nowStr = new Date().toISOString();
          const nextReviewStr = new Date(Date.now() + nextStep.nextDays * 86400000).toISOString();
          const stageData = {
            intervalDays: nextStep.nextDays,
            stage: nextStep.nextStage,
            lastReviewedAt: nowStr,
            nextReviewAt: nextReviewStr,
          };
          parsed[rawId] = stageData;
          parsed[`word-${item.word.trim().toLowerCase()}`] = stageData;
          localStorage.setItem("spaced_vocab_stages", JSON.stringify(parsed));

          if (isCorrect) {
            const currentCount = parseInt(localStorage.getItem("spaced_completed_count") || "0", 10);
            localStorage.setItem("spaced_completed_count", String(currentCount + 1));
          }
        } catch {}
      }

      syncWordProgress(rawId, nextStep.nextStage, nextStep.nextDays, isCorrect, item);
    },
    []
  );

  // Callback when a minigame session is fully completed
  const handleGameComplete = useCallback(() => {
    if (typeof window !== "undefined") {
      try {
        const todayKey = getTodayKey();
        const todayDateStr = new Date().toISOString().split("T")[0];
        localStorage.setItem(`spaced_finished_${todayKey}`, todayDateStr);
        localStorage.setItem("spaced_finished_today", todayDateStr);
        window.dispatchEvent(new CustomEvent("spaced-review-completed", { detail: { date: todayDateStr } }));
      } catch {}
    }
  }, []);

  // Counts of words per Leitner cycle interval for the current category & folder
  const intervalCounts = useMemo(() => {
    let savedStages: Record<string, SavedWordStage> = {};
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("spaced_vocab_stages");
        if (raw) savedStages = JSON.parse(raw);
      } catch {}
    }

    const pool = buildSpacedWordPool(customWords, savedStages, source, selectedFolder);

    const counts: Record<number, number> = { 1: 0, 3: 0, 7: 0, 14: 0, 30: 0 };
    let dueCount = 0;
    pool.forEach((w) => {
      const d = w.intervalDays || 1;
      if (counts[d] !== undefined) counts[d]++;
      else counts[1]++;
      if (isDueForReview(w)) dueCount++;
    });

    return { total: pool.length, counts, dueCount };
  }, [source, selectedFolder, customWords]);

  // Total matching words before applying wordLimit slice
  const totalBeforeWordLimit = useMemo(() => {
    if (intervalFilter === "all") {
      return intervalCounts.total;
    }
    if (intervalFilter === "due") {
      return intervalCounts.dueCount;
    }
    return intervalCounts.counts[intervalFilter] || 0;
  }, [intervalCounts, intervalFilter]);

  // Target word count for the configured session
  const sessionTargetCount = useMemo(() => {
    if (wordLimit === "all") return totalBeforeWordLimit;
    return Math.min(typeof wordLimit === "number" ? wordLimit : totalBeforeWordLimit, totalBeforeWordLimit);
  }, [wordLimit, totalBeforeWordLimit]);

  // Ref to keep current customWords without triggering deck rebuild during active review
  const customWordsRef = useRef<CustomWord[]>([]);
  customWordsRef.current = customWords;

  // 1. Fetch custom words from backend
  useEffect(() => {
    const fetchCustom = async () => {
      try {
        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("accessToken") || localStorage.getItem("token")
            : null;
        if (!token) {
          setIsLoading(false);
          return;
        }
        const apiUrl = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'https://studyforward.onrender.com' : 'http://localhost:3002')).replace(/\/+$/, '');
        const res = await fetch(`${apiUrl}/api/vocabulary/custom`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data: CustomWord[] = await res.json();
          customWordsRef.current = data;
          setCustomWords(data);

          // Restore stages to localStorage from DB server values
          if (typeof window !== "undefined") {
            try {
              const raw = localStorage.getItem("spaced_vocab_stages") || "{}";
              const parsed = JSON.parse(raw);
              let changed = false;
              data.forEach((cw) => {
                const key = `custom-${cw.id}`;
                if (cw.intervalDays && cw.intervalDays > 1 && (!parsed[key] || parsed[key].intervalDays < cw.intervalDays)) {
                  parsed[key] = { intervalDays: cw.intervalDays, stage: cw.stage || 1 };
                  changed = true;
                }
              });
              if (changed) {
                localStorage.setItem("spaced_vocab_stages", JSON.stringify(parsed));
              }
            } catch {}
          }

          if (data.length === 0 && source === "custom") {
            setSource("all");
          }
        }
      } catch (err) {
        console.error("Failed to fetch custom words:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchCustom();
  }, []);

  // 2. Build Deck helper (only runs on filter changes or initial load)
  const buildDeck = useCallback(() => {
    let savedStages: Record<string, SavedWordStage> = {};
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("spaced_vocab_stages");
        if (raw) savedStages = JSON.parse(raw);
      } catch {}
    }

    let pool = buildSpacedWordPool(customWordsRef.current, savedStages, source, selectedFolder);

    // Filter by intervalDays or due
    if (intervalFilter === "due") {
      pool = pool.filter((w) => isDueForReview(w));
    } else if (intervalFilter !== "all") {
      pool = pool.filter((w) => (w.intervalDays || 1) === intervalFilter);
    }

    // Slice by wordLimit (Số từ để ôn)
    if (wordLimit !== "all" && typeof wordLimit === "number") {
      pool = pool.slice(0, wordLimit);
    }

    setDeck(pool);
    setCurrentIndex(0);
    setIsFlipped(false);
    setRememberedIds(new Set());
    setForgottenIds(new Set());
    setIsFinished(false);
    return pool;
  }, [source, selectedFolder, intervalFilter, wordLimit, customWords]);

  // Tự động đồng bộ từ vựng theo bộ lọc khi đang ở sảnh chờ
  useEffect(() => {
    if (!isLeitnerStarted && !isGameStarted) {
      buildDeck();
    }
  }, [buildDeck, isLeitnerStarted, isGameStarted]);

  // Helper to start the Leitner flashcard session
  const handleStartLeitner = useCallback(() => {
    buildDeck();
    setIsLeitnerStarted(true);
  }, [buildDeck]);

  // Helper to start Game session
  const handleStartGame = useCallback(() => {
    const currentPool = buildDeck();
    if (currentPool.length >= 4) {
      setIsGameStarted(true);
      playEffectSound("click", soundEnabled);
    }
  }, [buildDeck, soundEnabled]);


  // Audio pronunciation via Web Speech API
  const playPronunciation = useCallback((rawWord: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const clean = analyzeWordStructure(rawWord).cleanForSpeech;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    setSpeakingWord(clean);
    utterance.onend = () => setSpeakingWord(null);
    utterance.onerror = () => setSpeakingWord(null);
    window.speechSynthesis.speak(utterance);
  }, []);

  // Leitner Actions
  const handleRemembered = () => {
    if (deck.length === 0 || currentIndex >= deck.length) return;
    const cur = deck[currentIndex];

    if (cur) {
      addFarmStars(50); // +50 ⭐ for farm
      playEffectSound("correct", soundEnabled);
      const rawId = extractRawWordId(cur.id);
      setRememberedIds((prev) => new Set(prev).add(cur.id));
      const nextStep = getNextSpacedStep(cur.intervalDays || 1);
      cur.intervalDays = nextStep.nextDays;
      cur.stage = nextStep.nextStage;

      if (typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem("spaced_vocab_stages") || "{}";
          const parsed = JSON.parse(raw);
          const nowStr = new Date().toISOString();
          const nextReviewStr = new Date(Date.now() + nextStep.nextDays * 86400000).toISOString();
          const stageData = {
            intervalDays: nextStep.nextDays,
            stage: nextStep.nextStage,
            lastReviewedAt: nowStr,
            nextReviewAt: nextReviewStr,
          };
          parsed[rawId] = stageData;
          parsed[`word-${cur.word.trim().toLowerCase()}`] = stageData;
          localStorage.setItem("spaced_vocab_stages", JSON.stringify(parsed));

          const currentCount = parseInt(localStorage.getItem("spaced_completed_count") || "0", 10);
          localStorage.setItem("spaced_completed_count", String(currentCount + 1));
        } catch {}
      }

      // Sync progress to server database (without triggering deck reset)
      syncWordProgress(rawId, nextStep.nextStage, nextStep.nextDays, true, cur);
    }

    if (currentIndex + 1 < deck.length) {
      setIsFlipped(false);
      setCurrentIndex((prev) => prev + 1);
    } else {
      setIsFinished(true);
      playEffectSound("victory", soundEnabled);
      if (typeof window !== "undefined") {
        try {
          const todayKey = getTodayKey();
          const todayDateStr = new Date().toISOString().split("T")[0];
          localStorage.setItem(`spaced_finished_${todayKey}`, todayDateStr);
          localStorage.setItem("spaced_finished_today", todayDateStr);
          window.dispatchEvent(new CustomEvent("spaced-review-completed", { detail: { date: todayDateStr } }));
        } catch {}
      }
    }
  };

  const handleForgot = () => {
    if (deck.length === 0 || currentIndex >= deck.length) return;
    const cur = deck[currentIndex];

    if (cur) {
      playEffectSound("wrong", soundEnabled);
      const rawId = extractRawWordId(cur.id);
      setForgottenIds((prev) => new Set(prev).add(cur.id));
      cur.intervalDays = 1;
      cur.stage = 1;

      if (typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem("spaced_vocab_stages") || "{}";
          const parsed = JSON.parse(raw);
          const nowStr = new Date().toISOString();
          const nextReviewStr = new Date(Date.now() + 1 * 86400000).toISOString();
          const stageData = {
            intervalDays: 1,
            stage: 1,
            lastReviewedAt: nowStr,
            nextReviewAt: nextReviewStr,
          };
          parsed[rawId] = stageData;
          parsed[`word-${cur.word.trim().toLowerCase()}`] = stageData;
          localStorage.setItem("spaced_vocab_stages", JSON.stringify(parsed));
        } catch {}
      }

      // Sync progress to server database (without triggering deck reset)
      syncWordProgress(rawId, 1, 1, false, cur);

      // Add to end of deck
      setDeck((prev) => [...prev, { ...cur, id: `${rawId}-retry-${Date.now()}` }]);
    }

    if (currentIndex + 1 < deck.length + 1) {
      setIsFlipped(false);
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handleRetryForgotten = () => {
    const retryItems = deck.filter((w) => forgottenIds.has(w.id));
    if (retryItems.length === 0) return;
    setDeck(retryItems);
    setCurrentIndex(0);
    setIsFlipped(false);
    setRememberedIds(new Set());
    setForgottenIds(new Set());
    setIsFinished(false);
  };

  // Keyboard navigation for Leitner Flashcards: Space (Flip), 1/ArrowLeft (Chưa nhớ), 2/ArrowRight (Đã nhớ)
  useEffect(() => {
    if (reviewMode !== "leitner" || !isLeitnerStarted || isFinished || deck.length === 0) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space") {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
        const cur = deck[currentIndex];
        if (cur) playPronunciation(cur.word);
      } else if (e.key === "1" || e.key === "ArrowLeft") {
        e.preventDefault();
        handleForgot();
      } else if (e.key === "2" || e.key === "ArrowRight") {
        e.preventDefault();
        handleRemembered();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [reviewMode, isFinished, currentIndex, deck, playPronunciation]);

  const currentWord = deck[currentIndex];
  const analysis = currentWord ? analyzeWordStructure(currentWord.word) : null;
  const currentDays = currentWord?.intervalDays || 1;
  const nextStep = getNextSpacedStep(currentDays);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--bg-subtle)" }}>
      {/* ======================================================== */}
      {/* 1. TOP HEADER & NAVIGATION                               */}
      {/* ======================================================== */}
      <header
        style={{ background: "var(--bg-card)", borderBottom: "1px solid var(--border)" }}
        className="sticky top-0 z-30 backdrop-blur-md w-full"
      >
        <div className="w-full px-6 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/vocabulary"
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border hover:bg-[var(--bg-muted)] transition-all text-xs font-bold shadow-2xs group"
              style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
              title="Quay về kho từ vựng"
            >
              <span className="transition-transform group-hover:-translate-x-0.5">←</span>
              <span>Kho từ vựng</span>
            </Link>

            <div className="h-5 w-px bg-[var(--border)] hidden sm:block" />

            <div className="flex items-center gap-2">
              <span className="text-xl">{reviewMode === "leitner" ? "⚡" : "🎮"}</span>
              <div>
                <h1 className="text-sm sm:text-base font-extrabold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
                  <span>{reviewMode === "leitner" ? "Ôn tập ngắt quãng" : "Ôn tập bằng Game"}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      reviewMode === "leitner"
                        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        : "bg-purple-500/15 text-purple-600 dark:text-purple-400"
                    }`}
                  >
                    {reviewMode === "leitner" ? "Spaced Repetition" : "Gamified Vocab"}
                  </span>
                </h1>
                <p className="text-[11px] hidden sm:block" style={{ color: "var(--text-muted)" }}>
                  {reviewMode === "leitner"
                    ? "Ghi nhớ dài hạn theo chu kỳ tối ưu (1 - 3 - 7 - 14 ngày)"
                    : "Học từ vựng qua Minigame: Ghép cặp, Trắc nghiệm phản xạ, Xếp chữ"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {reviewMode === "leitner" && !isFinished && deck.length > 0 && (
              <div
                className="hidden md:flex items-center gap-3 text-xs font-bold px-3 py-1.5 rounded-xl border bg-[var(--bg-subtle)]"
                style={{ borderColor: "var(--border)" }}
              >
                <span className="text-emerald-500 flex items-center gap-1">
                  <span>🟢 Lượt này:</span> {rememberedIds.size} đã nhớ
                </span>
                <span className="text-rose-500 flex items-center gap-1">
                  <span>🔴</span> {forgottenIds.size} cần ôn lại
                </span>
              </div>
            )}

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="w-9 h-9 rounded-xl border flex items-center justify-center text-sm hover:bg-[var(--bg-muted)] transition-all cursor-pointer"
              style={{ borderColor: "var(--border)" }}
              title={soundEnabled ? "Tắt âm thanh hiệu ứng" : "Bật âm thanh hiệu ứng"}
            >
              {soundEnabled ? "🔊" : "🔇"}
            </button>

            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* ======================================================== */}
      {/* 2. MODE SWITCHER: LEITNER VS GAME MODE                    */}
      {/* ======================================================== */}
      {(!isGameStarted || reviewMode === "leitner") && (
        <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 pt-3 pb-1">
          <div
            className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-2xl border shadow-xs"
            style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
          >
            {/* Option 1: Leitner (Intervals) */}
            <button
              type="button"
              onClick={() => setReviewMode("leitner")}
              className={`py-2 px-3 sm:py-2.5 sm:px-3.5 rounded-xl text-left transition-all flex items-center gap-2.5 border cursor-pointer h-full ${
                reviewMode === "leitner"
                  ? "bg-blue-600 text-white shadow-md border-blue-500 ring-2 ring-blue-400/30"
                  : "hover:bg-[var(--bg-muted)] border-transparent"
              }`}
            >
              <span className="text-lg p-1.5 rounded-lg bg-white/10 shrink-0 leading-none">⏱️</span>
              <div className="min-w-0 flex-1">
                <div className="font-extrabold text-xs sm:text-sm flex items-center justify-between gap-2">
                  <span className="truncate">Chế độ 1: Chu kỳ Leitner</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                      reviewMode === "leitner"
                        ? "bg-white/20 text-white"
                        : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                    }`}
                  >
                    1 - 3 - 7 - 14 ngày
                  </span>
                </div>
                <div
                  className={`text-[11px] truncate mt-0.5 ${
                    reviewMode === "leitner" ? "text-blue-100" : "text-[var(--text-muted)]"
                  }`}
                >
                  Ghi nhớ tăng tiến: Từ chưa nhớ về Hộp 1, đã nhớ tăng chu kỳ
                </div>
              </div>
            </button>

            {/* Option 2: Game Mode */}
            <button
              type="button"
              onClick={() => setReviewMode("game")}
              className={`py-2 px-3 sm:py-2.5 sm:px-3.5 rounded-xl text-left transition-all flex items-center gap-2.5 border cursor-pointer h-full ${
                reviewMode === "game"
                  ? "bg-purple-600 text-white shadow-md border-purple-500 ring-2 ring-purple-400/30"
                  : "hover:bg-[var(--bg-muted)] border-transparent"
              }`}
            >
              <span className="text-lg p-1.5 rounded-lg bg-white/10 shrink-0 leading-none">🎮</span>
              <div className="min-w-0 flex-1">
                <div className="font-extrabold text-xs sm:text-sm flex items-center justify-between gap-2">
                  <span className="truncate">Chế độ 2: Ôn tập bằng Game</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                      reviewMode === "game"
                        ? "bg-white/20 text-white"
                        : "bg-purple-500/15 text-purple-600 dark:text-purple-400"
                    }`}
                  >
                    Minigames Tương tác
                  </span>
                </div>
                <div
                  className={`text-[11px] truncate mt-0.5 ${
                    reviewMode === "game" ? "text-purple-100" : "text-[var(--text-muted)]"
                  }`}
                >
                  Ghép cặp thẻ, Trắc nghiệm phản xạ & Xếp chữ tăng ghi nhớ
                </div>
              </div>
            </button>
          </div>
        </section>
      )}

      {/* ======================================================== */}
      {/* 3. MAIN WORKSPACE / STUDY VIEW                           */}
      {/* ======================================================== */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col items-center">
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 text-center">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-sm font-semibold text-[var(--text-muted)]">Đang tải thẻ ôn tập ngắt quãng...</p>
          </div>
        ) : (
          <div className="w-full space-y-6">
            {/* ==================================================== */}
            {/* VIEW A: CHẾ ĐỘ 1: CHU KỲ LEITNER                     */}
            {/* ==================================================== */}
            {reviewMode === "leitner" ? (
              <div className="w-full max-w-2xl sm:max-w-3xl mx-auto space-y-6 animate-fade-up">
                {!isLeitnerStarted ? (
                  /* === KHUNG VÀNG: BỘ LỌC & CẤU HÌNH THẺ (HIỂN THỊ BAN ĐẦU) === */
                  <div
                    className="p-5 sm:p-7 rounded-3xl border shadow-md space-y-4 animate-fade-up"
                    style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: "var(--border)" }}>
                      <div className="flex items-center gap-2">
                        <span className="text-xl">⚙️</span>
                        <h3 className="font-extrabold text-sm sm:text-base" style={{ color: "var(--text-primary)" }}>
                          Bộ lọc & Cấu hình thẻ
                        </h3>
                      </div>
                      <span className="text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-full">
                        {isLeitnerStarted ? `${deck.length} từ đang học` : `${sessionTargetCount} từ`}
                      </span>
                    </div>

                    {/* Section 1: Nguồn từ */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                        Nguồn từ:
                      </label>
                      <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar pb-0.5">
                        {SPACED_REPETITION_PRESET_WORDS.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSource("all");
                              setSelectedFolder("all");
                            }}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                              source === "all"
                                ? "bg-blue-600 text-white shadow-xs"
                                : "hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] border"
                            }`}
                            style={{ borderColor: source === "all" ? "transparent" : "var(--border)" }}
                          >
                            ⚡ Tất cả ({SPACED_REPETITION_PRESET_WORDS.length + customWords.length})
                          </button>
                        )}
                        {customWords.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSource("custom");
                              setSelectedFolder("all");
                            }}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                              source === "custom" || (SPACED_REPETITION_PRESET_WORDS.length === 0 && source === "all")
                                ? "bg-blue-600 text-white shadow-xs"
                                : "hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] border"
                            }`}
                            style={{ borderColor: (source === "custom" || (SPACED_REPETITION_PRESET_WORDS.length === 0 && source === "all")) ? "transparent" : "var(--border)" }}
                          >
                            📁 Từ cá nhân ({customWords.length})
                          </button>
                        )}
                        {SPACED_REPETITION_PRESET_WORDS.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSource("preset");
                              setSelectedFolder("all");
                            }}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                              source === "preset"
                                ? "bg-blue-600 text-white shadow-xs"
                                : "hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] border"
                            }`}
                            style={{ borderColor: source === "preset" ? "transparent" : "var(--border)" }}
                          >
                            📚 Chu kỳ TOEIC ({SPACED_REPETITION_PRESET_WORDS.length})
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Section 2: Chọn Thư mục / Chủ đề */}
                    <div className="space-y-2 relative z-20">
                      <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                        <span>📁</span> Thư mục:
                      </label>
                      <CustomFolderDropdown
                        value={selectedFolder}
                        onChange={setSelectedFolder}
                        availableFolders={availableFolders}
                        customFolders={customFolders}
                        presetFolders={presetFolders}
                        accentColor="blue"
                        source={source}
                      />
                    </div>

                    {/* Section 3: Chọn Số từ để ôn (Word Limit) */}
                    <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                          <span>🔢</span> Số từ để ôn:
                        </label>
                        <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                          Khả dụng: {totalBeforeWordLimit} từ
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar pb-0.5">
                        {[5, 10, 20, 30, 50].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setWordLimit(num)}
                            className={`px-2.5 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                              wordLimit === num
                                ? "bg-purple-600 text-white shadow-xs"
                                : "border hover:bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                            }`}
                            style={{ borderColor: wordLimit === num ? "transparent" : "var(--border)" }}
                          >
                            {num} từ
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setWordLimit("all")}
                          className={`px-2.5 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                            wordLimit === "all"
                              ? "bg-purple-600 text-white shadow-xs"
                              : "border hover:bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                          }`}
                          style={{ borderColor: wordLimit === "all" ? "transparent" : "var(--border)" }}
                        >
                          Tất cả ({totalBeforeWordLimit})
                        </button>
                      </div>
                    </div>

                    {/* Section 4: Chu kỳ filter tabs */}
                    <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
                      <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                        Chu kỳ Leitner:
                      </label>
                      <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar pb-0.5">
                        <button
                          type="button"
                          onClick={() => setIntervalFilter("due")}
                          className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                            intervalFilter === "due"
                              ? "bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-400/30"
                              : "border hover:bg-[var(--bg-muted)] text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                          }`}
                        >
                          <span>📅</span>
                          <span>Đến hạn ({intervalCounts.dueCount})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIntervalFilter("all")}
                          className={`px-2.5 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                            intervalFilter === "all"
                              ? "bg-amber-600 text-white shadow-xs"
                              : "border hover:bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                          }`}
                          style={{ borderColor: intervalFilter === "all" ? "transparent" : "var(--border)" }}
                        >
                          Tất cả ({intervalCounts.total})
                        </button>
                        {[
                          { days: 1, label: "1 ngày", icon: "🔥", color: "bg-amber-600" },
                          { days: 3, label: "3 ngày", icon: "⚡", color: "bg-blue-600" },
                          { days: 7, label: "7 ngày", icon: "🌿", color: "bg-indigo-600" },
                          { days: 14, label: "14 ngày", icon: "💎", color: "bg-emerald-600" },
                        ].map((item) => (
                          <button
                            key={item.days}
                            type="button"
                            onClick={() => setIntervalFilter(item.days)}
                            className={`px-2.5 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 transition-all flex items-center gap-1 cursor-pointer ${
                              intervalFilter === item.days
                                ? `${item.color} text-white shadow-xs`
                                : "border hover:bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                            }`}
                            style={{ borderColor: intervalFilter === item.days ? "transparent" : "var(--border)" }}
                          >
                            <span>{item.icon}</span>
                            <span>
                              {item.label} ({intervalCounts.counts[item.days] || 0})
                            </span>
                          </button>
                        ))}
                      </div>

                      {/* Direct Minigame Launcher for Due Words */}
                      <div className="mt-3 p-3.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-500/15 space-y-2.5 animate-fade-up">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-base sm:text-lg">🎮</span>
                            <span className="text-xs sm:text-sm font-black text-emerald-900 dark:text-emerald-200">
                              Chơi Minigame ôn tập ({sessionTargetCount} từ {intervalFilter === "due" ? "đến hạn" : ""}):
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hidden sm:inline">
                            Bấm để bắt đầu chơi ngay ➔
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {([
                            { key: "match", icon: "🧩", name: "Ghép Cặp Thẻ" },
                            { key: "quiz", icon: "⚡", name: "Trắc Nghiệm 10s" },
                            { key: "multichoice", icon: "🎯", name: "Đa Đáp Án" },
                            { key: "scramble", icon: "🔤", name: "Xếp Chữ Đoán Từ" },
                            { key: "listen", icon: "🎧", name: "Luyện Nghe" },
                            { key: "blockblast", icon: "💥", name: "Block Blast" },
                          ] as const).map((g) => (
                            <button
                              key={g.key}
                              type="button"
                              onClick={() => {
                                setActiveGame(g.key);
                                setReviewMode("game");
                                const pool = buildDeck();
                                if (pool.length >= 4) {
                                  setIsGameStarted(true);
                                  playEffectSound("click", soundEnabled);
                                }
                              }}
                              disabled={sessionTargetCount < 4}
                              className="p-2.5 rounded-xl border border-emerald-500/25 bg-[var(--bg-card)] hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-left transition-all cursor-pointer flex items-center gap-2 group shadow-2xs hover:scale-102 active:scale-98 disabled:opacity-40 disabled:cursor-not-allowed"
                              title={`Chơi trò ${g.name} với ${sessionTargetCount} từ này`}
                            >
                              <span className="text-base shrink-0 group-hover:scale-115 transition-transform">{g.icon}</span>
                              <span className="text-xs font-black truncate">{g.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Nút Bắt đầu ôn tập */}
                    <div className="pt-3 border-t space-y-2.5" style={{ borderColor: "var(--border)" }}>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={handleStartLeitner}
                          disabled={sessionTargetCount === 0}
                          className={`w-full py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md hover:scale-[1.01] active:scale-[0.99] ${
                            sessionTargetCount > 0
                              ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 text-white shadow-blue-500/25 ring-2 ring-blue-400/30"
                              : "bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
                          }`}
                          title={sessionTargetCount === 0 ? "Không có từ nào phù hợp với bộ lọc" : "Bắt đầu học phiên này bằng Flashcard"}
                        >
                          <span className="text-lg">🚀</span>
                          <span>Ôn Flashcard ({sessionTargetCount} từ)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReviewMode("game");
                          }}
                          disabled={sessionTargetCount < 4}
                          className={`w-full py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md hover:scale-[1.01] active:scale-[0.99] ${
                            sessionTargetCount >= 4
                              ? "bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 hover:from-purple-500 hover:to-pink-500 text-white shadow-purple-500/25 ring-2 ring-purple-400/30"
                              : "bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
                          }`}
                          title={sessionTargetCount < 4 ? "Cần ít nhất 4 từ để chơi game" : `Chuyển sang sảnh minigame với ${sessionTargetCount} từ này`}
                        >
                          <span className="text-lg">🎮</span>
                          <span>Sảnh Minigame ({sessionTargetCount} từ)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* === KHUNG HỒNG: FLASHCARD HỌC TẬP (THAY THẾ HOÀN TOÀN KHUNG VÀNG KHI ĐÃ BẤM BẮT ĐẦU) === */
                  <div className="w-full">
                    {!isFinished && deck.length > 0 && currentWord && analysis ? (
                    <div className="w-full flex flex-col items-center space-y-3 sm:space-y-3.5 animate-fade-up">
                      {/* Session Progress bar */}
                      <div className="w-full space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <div className="flex items-center gap-2">
                            <span style={{ color: "var(--text-primary)" }}>
                              Thẻ {currentIndex + 1} / {deck.length} ({Math.round(((currentIndex + 1) / deck.length) * 100)}%)
                            </span>
                            <button
                              type="button"
                              onClick={() => setIsLeitnerStarted(false)}
                              className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline px-2 py-0.5 rounded-md hover:bg-blue-500/10 transition-all cursor-pointer"
                              title="Tạm dừng phiên và đổi cấu hình bộ lọc"
                            >
                              ⚙️ Đổi bộ lọc
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsLeitnerStarted(false);
                                setReviewMode("game");
                              }}
                              className="text-[11px] font-bold text-purple-600 dark:text-purple-400 px-2 py-0.5 rounded-md bg-purple-500/10 hover:bg-purple-500/20 transition-all cursor-pointer flex items-center gap-1"
                              title="Chuyển sang chơi minigame với các từ trong phiên này"
                            >
                              <span>🎮</span>
                              <span>Chơi Game</span>
                            </button>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-emerald-500 font-bold">🟢 Lượt này: {rememberedIds.size} đã nhớ</span>
                            <span className="text-rose-500 font-bold">🔴 {forgottenIds.size} cần ôn</span>
                          </div>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-muted)" }}>
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${((currentIndex + 1) / deck.length) * 100}%`,
                              background: "linear-gradient(90deg, #3b82f6, #10b981)",
                            }}
                          />
                        </div>
                      </div>

                      {/* Leitner Stepper Track */}
                      <div
                        className="w-full p-2 sm:p-2.5 rounded-2xl border shadow-2xs flex items-center justify-between text-xs font-bold"
                        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
                      >
                        {[
                          { days: 1, label: "1 ngày", icon: "🔥", title: "Hộp 1" },
                          { days: 3, label: "3 ngày", icon: "⚡", title: "Hộp 2" },
                          { days: 7, label: "7 ngày", icon: "🌿", title: "Hộp 3" },
                          { days: 14, label: "14 ngày", icon: "💎", title: "Hộp 4" },
                        ].map((step, idx) => {
                          const isCurrent = currentDays === step.days;
                          const isPassed = currentDays > step.days;
                          return (
                            <div key={step.days} className="flex items-center gap-1 flex-1 justify-center">
                              <div
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all text-xs ${
                                  isCurrent
                                    ? "bg-blue-600 text-white shadow-xs ring-1 ring-blue-400/40 font-black"
                                    : isPassed
                                    ? "bg-emerald-500/15 text-emerald-600 font-bold"
                                    : "text-[var(--text-muted)] opacity-50"
                                }`}
                                title={`${step.title}: Ôn lại sau ${step.label}`}
                              >
                                <span>{step.icon}</span>
                                <span className="hidden sm:inline">{step.label}</span>
                              </div>
                              {idx < 3 && <span className="opacity-30 text-[11px]">➔</span>}
                            </div>
                          );
                        })}
                        <div className="flex items-center gap-1 pl-1">
                          <span className="opacity-30 text-[11px]">➔</span>
                          <div
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all text-xs ${
                              currentDays >= 30
                                ? "bg-purple-600 text-white shadow-xs ring-1 ring-purple-400/40 font-black"
                                : "text-[var(--text-muted)] opacity-40"
                            }`}
                            title="Thành thạo (30 ngày)"
                          >
                            <span>⭐</span>
                            <span className="hidden sm:inline">Thành thạo</span>
                          </div>
                        </div>
                      </div>

                      {/* Flashcard (Compact & Sleek) */}
                      <div
                        onClick={() => {
                          setIsFlipped((prev) => !prev);
                          playPronunciation(currentWord.word);
                        }}
                        className="w-full min-h-[250px] sm:min-h-[280px] p-5 sm:p-6 rounded-2xl sm:rounded-3xl border-2 flex flex-col items-center justify-center text-center cursor-pointer select-none transition-all hover:border-blue-500/50 shadow-md relative group"
                        style={{
                          borderColor: isFlipped ? "var(--brand)" : "var(--border)",
                          background: "var(--bg-card)",
                        }}
                      >
                        {/* Top Badges */}
                        <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {currentWord.topic && (
                              <span
                                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border shadow-2xs"
                                style={{ background: "var(--bg-subtle)", borderColor: "var(--border)", color: "var(--text-secondary)" }}
                              >
                                {currentWord.topic}
                              </span>
                            )}
                            <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                              Hộp {currentWord.stage || 1}: {currentDays} ngày
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              playPronunciation(currentWord.word);
                            }}
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm transition-all shadow-xs ${
                              speakingWord === analysis.cleanForSpeech
                                ? "bg-blue-600 text-white ring-3 ring-blue-400/40 scale-105"
                                : "bg-blue-500/10 text-blue-600 hover:bg-blue-600 hover:text-white"
                            }`}
                            title="Nghe phát âm chuẩn [R]"
                          >
                            🔈
                          </button>
                        </div>

                        {/* Card Content */}
                        {!isFlipped ? (
                          /* Mặt trước */
                          <div className="space-y-2.5 my-auto pt-5 animate-fade-up">
                            <span className="text-[10px] sm:text-[11px] uppercase tracking-wider font-extrabold opacity-40 block">
                              Mặt trước • Bấm thẻ hoặc [Space] để xem nghĩa
                            </span>

                            <h2
                              className="text-2xl sm:text-4xl font-black tracking-tight inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-85 transition-all group mx-auto"
                              style={{ color: "var(--brand)" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                playPronunciation(analysis.headword);
                              }}
                              title={`Bấm để nghe phát âm: "${analysis.headword}"`}
                            >
                              <span>{analysis.headword}</span>
                              <span className="text-sm opacity-0 group-hover:opacity-60 transition-opacity">🔈</span>
                            </h2>

                            {/* Phiên âm quốc tế IPA */}
                            {analysis.phonetic && (
                              <div className="flex items-center justify-center my-0.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playPronunciation(analysis.headword);
                                  }}
                                  className="font-mono text-sm sm:text-base font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 bg-[var(--bg-subtle)] hover:bg-blue-500/10 px-3 py-0.5 rounded-full border border-[var(--border)] transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95 inline-flex items-center gap-1.5 group"
                                  title={`Nghe phát âm chuẩn: ${analysis.phonetic}`}
                                >
                                  <span>{analysis.phonetic}</span>
                                  <span className="text-xs opacity-50 group-hover:opacity-100">🔈</span>
                                </button>
                              </div>
                            )}

                            {analysis.posTags.length > 0 && (
                              <div className="flex justify-center gap-1.5 flex-wrap">
                                {analysis.posTags.map((tag, tIdx) => (
                                  <span
                                    key={tIdx}
                                    className="px-2.5 py-0.5 rounded-md font-mono text-[11px] font-extrabold uppercase bg-blue-500/15 text-blue-600 dark:text-blue-400"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            {analysis.synonymsWithPhonetic && analysis.synonymsWithPhonetic.length > 0 && (
                              <div className="flex items-center justify-center gap-1.5 flex-wrap pt-0.5">
                                <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                                  Đồng nghĩa: =
                                </span>
                                {analysis.synonymsWithPhonetic.map((item, synIdx) => {
                                  const isSpeaking = speakingWord === analyzeWordStructure(item.word).cleanForSpeech;
                                  return (
                                    <button
                                      key={synIdx}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        playPronunciation(item.word);
                                      }}
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95 group ${
                                        isSpeaking
                                          ? "bg-amber-500 text-white border-amber-600 ring-2 ring-amber-400/40"
                                          : "bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-700 dark:text-amber-300"
                                      }`}
                                      title={`Bấm để nghe phát âm từ đồng nghĩa: "${item.word}" ${item.phonetic}`}
                                    >
                                      <span>{item.word}</span>
                                      {item.phonetic && (
                                        <span className={`font-mono text-[10px] font-normal px-1 py-0.2 rounded ${
                                          isSpeaking
                                            ? "text-amber-100 bg-amber-600/40"
                                            : "text-amber-700/80 dark:text-amber-300/80 bg-amber-500/10"
                                        }`}>
                                          {item.phonetic}
                                        </span>
                                      )}
                                      <span className={`text-[10px] transition-opacity ${isSpeaking ? "opacity-100 animate-pulse" : "opacity-50 group-hover:opacity-100"}`}>
                                        🔊
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {analysis.collocation && (() => {
                              const collocParts = analysis.collocation.includes("=>")
                                ? analysis.collocation.split("=>").map((p) => p.trim()).filter(Boolean)
                                : [analysis.collocation];

                              return (
                                <div className="flex items-center justify-center gap-1.5 flex-wrap pt-0.5">
                                  {collocParts.map((part, pIdx) => {
                                    const isSpeaking = speakingWord === analyzeWordStructure(part).cleanForSpeech;
                                    return (
                                      <span key={pIdx} className="inline-flex items-center gap-1.5">
                                        {pIdx > 0 && <span className="text-purple-400 font-extrabold text-xs">⇒</span>}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            playPronunciation(part);
                                          }}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-semibold transition-all cursor-pointer hover:scale-105 active:scale-95 group ${
                                            isSpeaking
                                              ? "bg-purple-500 text-white border-purple-600 ring-2 ring-purple-400/40"
                                              : "bg-purple-500/10 hover:bg-purple-500/20 border-purple-500/25 text-purple-600 dark:text-purple-300"
                                          }`}
                                          title={`Bấm để nghe phát âm cụm từ: "${part}"`}
                                        >
                                          <span>{part}</span>
                                          <span className={`text-[9px] transition-opacity ${isSpeaking ? "opacity-100 animate-pulse" : "opacity-40 group-hover:opacity-100"}`}>
                                            🔊
                                          </span>
                                        </button>
                                      </span>
                                    );
                                  })}
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
                          /* Mặt sau */
                          <div className="space-y-3 my-auto pt-5 animate-fade-up w-full max-w-xl mx-auto">
                            <span className="text-[10px] sm:text-[11px] uppercase tracking-wider font-extrabold text-emerald-600 dark:text-emerald-400 block">
                              Mặt sau • Nghĩa & Ngữ cảnh
                            </span>

                            {/* Headword & Phiên âm nhắc lại ở mặt sau */}
                            <div className="flex items-center justify-center gap-2">
                              <span className="font-extrabold text-base sm:text-lg text-blue-600 dark:text-blue-400">
                                {analysis.headword}
                              </span>
                              {analysis.phonetic && (
                                <span className="font-mono text-xs sm:text-sm text-[var(--text-muted)] bg-[var(--bg-subtle)] px-2.5 py-0.5 rounded-full border border-[var(--border)]">
                                  {analysis.phonetic}
                                </span>
                              )}
                            </div>

                            <h3
                              className="text-xl sm:text-2xl font-extrabold"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {currentWord.meaning || "Chưa có nghĩa"}
                            </h3>

                            {analysis.synonymsWithPhonetic && analysis.synonymsWithPhonetic.length > 0 && (
                              <div className="flex items-center justify-center gap-1.5 flex-wrap pt-0.5">
                                <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                                  Đồng nghĩa: =
                                </span>
                                {analysis.synonymsWithPhonetic.map((item, synIdx) => (
                                  <button
                                    key={synIdx}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      playPronunciation(item.word);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold transition-all cursor-pointer hover:scale-105 active:scale-95 group shadow-2xs"
                                    title={`Bấm để nghe phát âm: "${item.word}" ${item.phonetic}`}
                                  >
                                    <span>{item.word}</span>
                                    {item.phonetic && (
                                      <span className="font-mono text-[10px] font-normal text-amber-600/80 dark:text-amber-400/80 bg-amber-500/10 px-1 py-0.2 rounded">
                                        {item.phonetic}
                                      </span>
                                    )}
                                    <span className="text-[10px] opacity-40 group-hover:opacity-100">🔊</span>
                                  </button>
                                ))}
                              </div>
                            )}

                            {analysis.collocation && (
                              <p className="text-xs sm:text-sm font-bold text-purple-500">
                                {analysis.collocation}
                              </p>
                            )}

                            {currentWord.example && (
                              <p
                                className="text-xs sm:text-sm italic opacity-90 max-w-lg mx-auto leading-relaxed px-3.5 py-2 rounded-xl border bg-[var(--bg-subtle)]"
                                style={{ color: "var(--text-secondary)", borderColor: "var(--border)" }}
                              >
                                &ldquo;{currentWord.example}&rdquo;
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Bottom Actions Bar */}
                      <div className="w-full grid grid-cols-3 gap-2.5 sm:gap-3">
                        <button
                          type="button"
                          onClick={handleForgot}
                          className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl border-2 border-rose-500/40 text-rose-500 hover:bg-rose-500/10 font-bold text-xs sm:text-sm transition-all active:scale-95 shadow-2xs cursor-pointer"
                          title="Chưa nhớ - Luyện lại cuối phiên [Phím 1 hoặc ←]"
                        >
                          <span className="flex items-center gap-1">❌ Chưa nhớ</span>
                          <span className="text-[10px] font-normal opacity-75">Hộp 1 [1]</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsFlipped(!isFlipped);
                            playPronunciation(currentWord.word);
                          }}
                          className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl border-2 text-blue-600 hover:bg-blue-500/10 font-bold text-xs sm:text-sm transition-all active:scale-95 shadow-2xs cursor-pointer"
                          style={{ borderColor: "var(--border)" }}
                          title="Phím tắt: Space"
                        >
                          <span className="flex items-center gap-1">🔄 Lật thẻ</span>
                          <span className="text-[10px] font-normal opacity-75">[Space]</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleRemembered}
                          className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm transition-all active:scale-95 shadow-xs cursor-pointer"
                          title="Đã nhớ [Phím 2 hoặc →]"
                        >
                          <span className="flex items-center gap-1">✅ Đã nhớ</span>
                          <span className="text-[10px] font-normal opacity-90">
                            Ôn sau: {nextStep.label} [2]
                          </span>
                        </button>
                      </div>

                      {/* Keyboard hints */}
                      <p className="text-[11px] text-[var(--text-muted)] text-center">
                        💡 Phím tắt: <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-card)] border text-[10px] font-mono">Space</kbd> Lật thẻ •{" "}
                        <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-card)] border text-[10px] font-mono">1</kbd> Chưa nhớ •{" "}
                        <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-card)] border text-[10px] font-mono">2</kbd> Đã nhớ
                      </p>
                    </div>
              ) : !isFinished && deck.length === 0 ? (
                /* Empty deck state */
                <div
                  className="w-full p-8 sm:p-10 rounded-3xl border text-center space-y-5 my-auto shadow-md animate-fade-up"
                  style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
                >
                  <div className="w-16 h-16 rounded-2xl bg-purple-500/15 text-purple-600 flex items-center justify-center text-3xl mx-auto shadow-inner">
                    📚
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
                      Không có từ nào trong bộ lọc này
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                      Bạn đã hoàn thành hoặc chưa có từ vựng nào thuộc chu kỳ này.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSource("all");
                        setIntervalFilter("all");
                      }}
                      className="btn-primary px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-xs cursor-pointer"
                    >
                      Xem tất cả các từ
                    </button>
                    <Link
                      href="/vocabulary"
                      className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border hover:bg-[var(--bg-muted)] transition-all inline-flex items-center justify-center cursor-pointer"
                      style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
                    >
                      ← Quay lại kho từ vựng
                    </Link>
                  </div>
                </div>
              ) : (
                /* Leitner Session Finished State */
                <div
                  className="w-full p-8 sm:p-10 rounded-3xl border text-center space-y-6 animate-fade-up shadow-xl my-auto"
                  style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
                >
                  <div className="w-20 h-20 rounded-3xl bg-amber-500/15 text-amber-500 flex items-center justify-center text-4xl mx-auto shadow-inner animate-bounce">
                    🏆
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-2xl sm:text-3xl font-black" style={{ color: "var(--text-primary)" }}>
                      Hoàn thành phiên ôn tập ngắt quãng!
                    </h2>
                    <p className="text-xs sm:text-sm max-w-lg mx-auto leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                      Xuất sắc! Các từ bạn ghi nhớ đã được nâng chu kỳ trong bộ nhớ dài hạn.
                    </p>
                  </div>

                  {/* Score Summary */}
                  <div className="grid grid-cols-3 gap-3 sm:gap-6 w-full max-w-2xl mx-auto my-6">
                    <div
                      className="p-4 rounded-2xl border flex flex-col items-center"
                      style={{ background: "var(--bg-subtle)", borderColor: "var(--border)" }}
                    >
                      <span className="text-2xl sm:text-3xl font-black text-emerald-500">
                        {rememberedIds.size}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-muted)] mt-1">Đã ghi nhớ</span>
                    </div>

                    <div
                      className="p-4 rounded-2xl border flex flex-col items-center"
                      style={{ background: "var(--bg-subtle)", borderColor: "var(--border)" }}
                    >
                      <span className="text-2xl sm:text-3xl font-black text-rose-500">
                        {forgottenIds.size}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-muted)] mt-1">Cần ôn lại</span>
                    </div>

                    <div
                      className="p-4 rounded-2xl border flex flex-col items-center"
                      style={{ background: "var(--bg-subtle)", borderColor: "var(--border)" }}
                    >
                      <span className="text-2xl sm:text-3xl font-black text-blue-500">
                        {Math.round((rememberedIds.size / (rememberedIds.size + forgottenIds.size || 1)) * 100)}%
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-muted)] mt-1">Chính xác</span>
                    </div>
                  </div>

                  {/* Final Actions */}
                  <div className="w-full max-w-2xl mx-auto space-y-3 pt-2">
                    {forgottenIds.size > 0 && (
                      <button
                        type="button"
                        onClick={handleRetryForgotten}
                        className="w-full py-3.5 rounded-2xl font-bold text-sm bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center gap-2 shadow-md transition-all active:scale-98 cursor-pointer"
                      >
                        <span>🔁</span>
                        <span>Ôn lại ngay {forgottenIds.size} từ chưa nhớ</span>
                      </button>
                    )}

                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full">
                      <button
                        type="button"
                        onClick={() => {
                          setIsLeitnerStarted(false);
                          setIsFinished(false);
                        }}
                        className="w-full sm:flex-1 py-3 rounded-2xl font-bold text-xs sm:text-sm border hover:bg-[var(--bg-muted)] transition-all flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
                        style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
                      >
                        <span>⚙️</span>
                        <span>Đổi bộ lọc & Cấu hình</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCurrentIndex(0);
                          setIsFlipped(false);
                          setRememberedIds(new Set());
                          setForgottenIds(new Set());
                          setIsFinished(false);
                        }}
                        className="w-full sm:flex-1 py-3 rounded-2xl font-bold text-xs sm:text-sm border hover:bg-[var(--bg-muted)] transition-all flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
                        style={{ borderColor: "var(--border)" }}
                      >
                        <span>🔄</span>
                        <span>Ôn lại toàn bộ ({deck.length} từ)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setReviewMode("game")}
                        className="w-full sm:flex-1 py-3 rounded-2xl font-bold text-xs sm:text-sm bg-purple-600 hover:bg-purple-700 text-white flex items-center justify-center gap-2 shadow-md hover:scale-102 active:scale-98 transition-transform cursor-pointer"
                      >
                        <span>🎮</span>
                        <span>Chơi Game ôn lại từ</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
              /* ==================================================== */
              /* VIEW B: CHẾ ĐỘ 2: ÔN TẬP BẰNG GAME                   */
              /* ==================================================== */
              <div className="w-full space-y-6 animate-fade-up">
                {!isGameStarted ? (
                  /* ==================================================== */
                  /* 1. GAME LOBBY / SETUP SCREEN (CHỌN TRƯỚC KHI CHƠI)  */
                  /* ==================================================== */
                  <div className="w-full">
                    {/* Grid 2 cột: Cột trái (Hình 1) & Cột phải (Hình 2) */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4 items-start">
                      {/* === CỘT BÊN TRÁI (HÌNH 1): Bước 1 Chọn trò chơi === */}
                      <div className="flex flex-col gap-3 sm:gap-3.5 w-full">
                        {/* Bước 1: Chọn trò chơi ôn tập */}
                        <div
                          className="p-3.5 sm:p-4 rounded-2xl border shadow-xs space-y-2.5"
                          style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center text-[11px] font-black">
                              1
                            </span>
                            <h3 className="font-extrabold text-xs sm:text-sm" style={{ color: "var(--text-primary)" }}>
                              Chọn trò chơi ôn tập
                            </h3>
                          </div>

                          <div className="grid grid-cols-1 gap-2 pt-0.5">
                            {([
                              { key: "match", icon: "🧩", name: "Ghép Cặp Thẻ (Match)", desc: "Lật và nối từ tiếng Anh với nghĩa tiếng Việt, tích combo điểm." },
                              { key: "quiz", icon: "⚡", name: "Trắc Nghiệm 10s (Quiz)", desc: "10 giây phản xạ chọn nghĩa đúng, thử thách độ nhạy bén." },
                              { key: "multichoice", icon: "🎯", name: "Trắc Nghiệm Đa Đáp Án (Multi-Select)", desc: "Tích chọn TẤT CẢ các đáp án đúng (nhiều nghĩa / từ đồng nghĩa) cho một từ vựng." },
                              { key: "scramble", icon: "🔤", name: "Xếp Chữ Đoán Từ", desc: "Xếp các ô chữ cái tạo thành từ vựng hoàn chỉnh theo nghĩa." },
                              { key: "listen", icon: "🎧", name: "Luyện Nghe Từ Vựng (Dictation)", desc: "Nghe phát âm chuẩn, gõ lại từ vựng & luyện phản xạ âm thanh." },
                              { key: "blockblast", icon: "💥", name: "Block Blast Từ Đồng Nghĩa", desc: "Nổ tung các khối từ đồng nghĩa (synonyms), kích hoạt chuỗi combo nổ rực rỡ!" },
                            ] as const).map((g) => {
                              const isSelected = activeGame === g.key;
                              return (
                                <button
                                  key={g.key}
                                  type="button"
                                  onClick={() => setActiveGame(g.key)}
                                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                                    isSelected
                                      ? "bg-purple-600 text-white border-purple-500 shadow-md ring-2 ring-purple-400/30"
                                      : "border-[var(--border)] hover:border-purple-300 dark:hover:border-purple-700 hover:bg-[var(--bg-muted)]"
                                  }`}
                                  style={{ background: isSelected ? undefined : "var(--bg-subtle)" }}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span className="text-2xl shrink-0">{g.icon}</span>
                                    <div className="min-w-0">
                                      <div className="font-extrabold text-xs sm:text-sm leading-tight">{g.name}</div>
                                      <div className={`text-[11px] mt-0.5 leading-snug ${isSelected ? "text-purple-100" : "text-[var(--text-muted)]"}`}>
                                        {g.desc}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="shrink-0">
                                    {isSelected ? (
                                      <span className="text-[10px] font-extrabold bg-white/25 text-white px-2 py-0.5 rounded-full border border-white/20 whitespace-nowrap">
                                        ✓ Đang chọn
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-bold text-[var(--text-muted)] border border-[var(--border)] px-2 py-0.5 rounded-full opacity-60 whitespace-nowrap">
                                        Bấm để chọn
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* === CỘT BÊN PHẢI (HÌNH 2): Bước 2, Bước 3 & Nút Bắt đầu chơi ngay === */}
                      <div className="flex flex-col gap-3 sm:gap-3.5 w-full">
                        {/* Bước 2: Chọn Thư mục & Nguồn từ */}
                        <div
                          className="p-3.5 sm:p-4 rounded-2xl border shadow-xs space-y-2.5"
                          style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center text-[11px] font-black">
                              2
                            </span>
                            <h3 className="font-extrabold text-xs sm:text-sm" style={{ color: "var(--text-primary)" }}>
                              Chọn thư mục & nguồn từ vựng
                            </h3>
                          </div>

                          <div className="space-y-2">
                            {/* Nguồn từ Box: Nằm ngang trên 1 dòng */}
                            <div
                              className="px-3 py-2 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                              style={{ background: "var(--bg-subtle)", borderColor: "var(--border)" }}
                            >
                              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] shrink-0 flex items-center gap-1">
                                <span>⚡</span> Nguồn từ:
                              </label>
                              <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar pb-0.5">
                                {SPACED_REPETITION_PRESET_WORDS.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => { setSource("all"); setSelectedFolder("all"); }}
                                    className={`px-2.5 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                      source === "all" ? "bg-blue-600 text-white shadow-xs" : "border hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
                                    }`}
                                    style={{ borderColor: source === "all" ? "transparent" : "var(--border)" }}
                                  >
                                    ⚡ Tất cả ({SPACED_REPETITION_PRESET_WORDS.length + customWords.length})
                                  </button>
                                )}
                                {customWords.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => { setSource("custom"); setSelectedFolder("all"); }}
                                    className={`px-2.5 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                      source === "custom" || (SPACED_REPETITION_PRESET_WORDS.length === 0 && source === "all") ? "bg-blue-600 text-white shadow-xs" : "border hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
                                    }`}
                                    style={{ borderColor: (source === "custom" || (SPACED_REPETITION_PRESET_WORDS.length === 0 && source === "all")) ? "transparent" : "var(--border)" }}
                                  >
                                    📁 Từ cá nhân ({customWords.length})
                                  </button>
                                )}
                                {SPACED_REPETITION_PRESET_WORDS.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => { setSource("preset"); setSelectedFolder("all"); }}
                                    className={`px-2.5 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                      source === "preset" ? "bg-blue-600 text-white shadow-xs" : "border hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
                                    }`}
                                    style={{ borderColor: source === "preset" ? "transparent" : "var(--border)" }}
                                  >
                                    📚 Chu kỳ TOEIC ({SPACED_REPETITION_PRESET_WORDS.length})
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Thư mục Box: Nằm ngang trên 1 dòng */}
                            <div
                              className="px-3 py-2 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 relative z-20"
                              style={{ background: "var(--bg-subtle)", borderColor: "var(--border)" }}
                            >
                              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1 shrink-0">
                                <span>📁</span> Chọn Thư mục / Chủ đề:
                              </label>
                              <div className="w-full sm:flex-1 sm:max-w-md sm:ml-2">
                                <CustomFolderDropdown
                                  value={selectedFolder}
                                  onChange={setSelectedFolder}
                                  availableFolders={availableFolders}
                                  customFolders={customFolders}
                                  presetFolders={presetFolders}
                                  accentColor="purple"
                                  source={source}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Bước 3: Chọn Số từ để chơi & Chu kỳ */}
                        <div
                          className="p-3.5 sm:p-4 rounded-2xl border shadow-xs space-y-2.5"
                          style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center text-[11px] font-black">
                              3
                            </span>
                            <h3 className="font-extrabold text-xs sm:text-sm" style={{ color: "var(--text-primary)" }}>
                              Chọn số lượng từ muốn ôn & Chu kỳ
                            </h3>
                          </div>

                          <div className="space-y-2">
                            {/* Dòng 1: Giới hạn số từ - Toàn bộ nút trên 1 hàng */}
                            <div
                              className="px-3 py-2 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                              style={{ background: "var(--bg-subtle)", borderColor: "var(--border)" }}
                            >
                              <div className="flex items-center gap-2 shrink-0">
                                <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                                  <span>🔢</span> Giới hạn số từ:
                                </label>
                                <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400">
                                  ({totalBeforeWordLimit} từ)
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar pb-0.5">
                                {[5, 10, 20, 30, 50].map((num) => (
                                  <button
                                    key={num}
                                    type="button"
                                    onClick={() => setWordLimit(num)}
                                    className={`px-2.5 py-1 rounded-lg font-bold text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                                      wordLimit === num
                                        ? "bg-purple-600 text-white shadow-xs ring-1 ring-purple-400/30"
                                        : "border hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
                                    }`}
                                    style={{ borderColor: wordLimit === num ? "transparent" : "var(--border)" }}
                                  >
                                    {num} từ
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => setWordLimit("all")}
                                  className={`px-2.5 py-1 rounded-lg font-bold text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                                    wordLimit === "all"
                                      ? "bg-purple-600 text-white shadow-xs ring-1 ring-purple-400/30"
                                      : "border hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
                                  }`}
                                  style={{ borderColor: wordLimit === "all" ? "transparent" : "var(--border)" }}
                                >
                                  Tất cả ({totalBeforeWordLimit})
                                </button>
                              </div>
                            </div>

                            {/* Dòng 2: Chu kỳ Leitner - Toàn bộ nút trên 1 hàng */}
                            <div
                              className="px-3 py-2 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                              style={{ background: "var(--bg-subtle)", borderColor: "var(--border)" }}
                            >
                              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] shrink-0 flex items-center gap-1">
                                <span>🔁</span> Chu kỳ Leitner:
                              </label>
                              <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar pb-0.5">
                                <button
                                  type="button"
                                  onClick={() => setIntervalFilter("due")}
                                  className={`px-3 py-1 rounded-lg font-bold text-xs whitespace-nowrap shrink-0 transition-all flex items-center gap-1 cursor-pointer ${
                                    intervalFilter === "due"
                                      ? "bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-400/30"
                                      : "border hover:bg-[var(--bg-card)] text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                                  }`}
                                >
                                  <span>📅</span>
                                  <span>Đến hạn ({intervalCounts.dueCount})</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setIntervalFilter("all")}
                                  className={`px-2.5 py-1 rounded-lg font-bold text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                                    intervalFilter === "all"
                                      ? "bg-amber-600 text-white shadow-xs"
                                      : "border hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
                                  }`}
                                  style={{ borderColor: intervalFilter === "all" ? "transparent" : "var(--border)" }}
                                >
                                  Tất cả ({intervalCounts.total})
                                </button>
                                {[
                                  { days: 1, label: "1 ngày", icon: "🔥", color: "bg-amber-600" },
                                  { days: 3, label: "3 ngày", icon: "⚡", color: "bg-blue-600" },
                                  { days: 7, label: "7 ngày", icon: "🌿", color: "bg-indigo-600" },
                                  { days: 14, label: "14 ngày", icon: "💎", color: "bg-emerald-600" },
                                ].map((item) => (
                                  <button
                                    key={item.days}
                                    type="button"
                                    onClick={() => setIntervalFilter(item.days)}
                                    className={`px-2 py-1 rounded-lg font-bold text-xs whitespace-nowrap shrink-0 transition-all flex items-center gap-1 cursor-pointer ${
                                      intervalFilter === item.days
                                        ? `${item.color} text-white shadow-xs`
                                        : "border hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
                                    }`}
                                    style={{ borderColor: intervalFilter === item.days ? "transparent" : "var(--border)" }}
                                  >
                                    <span>{item.icon}</span>
                                    <span>{item.label} ({intervalCounts.counts[item.days] || 0})</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Bước 4: Tóm tắt cấu hình & Nút BẮT ĐẦU CHƠI NGAY */}
                        <div
                          className="p-3.5 sm:p-4 rounded-2xl border shadow-md text-center space-y-2.5 animate-fade-up"
                          style={{
                            background: "linear-gradient(135deg, rgba(147, 51, 234, 0.08), rgba(59, 130, 246, 0.08))",
                            borderColor: "var(--border)",
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                            <span className="px-2.5 py-1 rounded-full bg-[var(--bg-card)] border shadow-2xs text-[11px]">
                              🎮 {activeGame === "match" ? "Ghép Cặp Thẻ" : activeGame === "quiz" ? "Trắc Nghiệm 10s" : activeGame === "multichoice" ? "Trắc Nghiệm Đa Đáp Án" : activeGame === "scramble" ? "Xếp Chữ Đoán Từ" : activeGame === "listen" ? "Luyện Nghe Từ Vựng" : "Block Blast Đồng Nghĩa"}
                            </span>
                            <span
                              className="px-2.5 py-1 rounded-full bg-[var(--bg-card)] border shadow-2xs text-[11px] max-w-[280px] sm:max-w-[420px] truncate"
                              title={selectedFolder === "all" ? "Tất cả thư mục" : selectedFolder}
                            >
                              📁 {selectedFolder === "all" ? "Tất cả thư mục" : selectedFolder}
                            </span>
                            {intervalFilter === "due" && (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-extrabold text-[11px] flex items-center gap-1">
                                <span>📅</span> Đến hạn hôm nay ({intervalCounts.dueCount} từ)
                              </span>
                            )}
                            <span className="px-2.5 py-1 rounded-full bg-[var(--bg-card)] border shadow-2xs text-purple-600 dark:text-purple-400 font-black text-[11px]">
                              🔢 {deck.length > 0 ? deck.length : sessionTargetCount} từ vựng
                            </span>
                          </div>

                          {(deck.length > 0 ? deck.length : sessionTargetCount) < 4 ? (
                            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 text-xs font-bold max-w-md mx-auto">
                              ⚠️ Cần ít nhất 4 từ vựng để bắt đầu trò chơi. Vui lòng chọn thư mục khác hoặc tăng số từ ôn!
                            </div>
                          ) : (
                            <div>
                              <button
                                type="button"
                                onClick={handleStartGame}
                                className="w-full sm:w-auto py-2.5 sm:py-3 px-7 rounded-xl font-black text-xs sm:text-sm shadow-lg hover:scale-103 active:scale-97 transition-all inline-flex items-center justify-center gap-2 cursor-pointer bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white ring-3 ring-purple-500/25"
                              >
                                <span>🚀 BẮT ĐẦU CHƠI NGAY</span>
                                <span>➔</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* ==================================================== */
                  /* 2. GAME ACTIVE IN-PLAY VIEW                          */
                  /* ==================================================== */
                  <div className="w-full space-y-5 animate-fade-up">
                    {/* Top Playing Status Toolbar (Chỉ hiện khi chơi Match/Quiz, còn Xếp Chữ, Luyện Nghe, Đa Đáp Án và Block Blast đưa vào cột riêng) */}
                    {activeGame !== "scramble" && activeGame !== "listen" && activeGame !== "blockblast" && activeGame !== "multichoice" && (
                      <div
                        className="p-3.5 sm:p-4 rounded-2xl border shadow-xs flex flex-wrap items-center justify-between gap-3"
                        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
                      >
                        <div className="flex items-center gap-2.5 text-xs sm:text-sm font-extrabold flex-wrap">
                          <span className="px-3 py-1 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400">
                            {activeGame === "match" ? "🧩 Ghép Cặp Thẻ" : "⚡ Trắc Nghiệm 10s"}
                          </span>
                          <span className="text-[var(--text-muted)]">•</span>
                          <span style={{ color: "var(--text-primary)" }}>
                            📁 {selectedFolder === "all" ? "Tất cả thư mục" : selectedFolder}
                          </span>
                          {intervalFilter === "due" && (
                            <>
                              <span className="text-[var(--text-muted)]">•</span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-black flex items-center gap-1">
                                <span>📅</span> Đến hạn
                              </span>
                            </>
                          )}
                          <span className="text-[var(--text-muted)]">•</span>
                          <span className="text-purple-600 dark:text-purple-400 font-black">
                            {deck.length} từ
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setIsGameStarted(false)}
                          className="px-3.5 py-1.5 rounded-xl border text-xs font-bold hover:bg-[var(--bg-muted)] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                          style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
                          title="Quay về màn hình chọn thư mục và cài đặt"
                        >
                          <span>⚙️</span>
                          <span>Đổi thiết lập / Chọn lại</span>
                        </button>
                      </div>
                    )}

                    {/* Active Game Component */}
                    {activeGame === "match" ? (
                      <MatchPairsGame
                        wordPool={deck}
                        soundEnabled={soundEnabled}
                        onSpeech={playPronunciation}
                        onWordAnswered={recordGameWordResult}
                        onGameComplete={handleGameComplete}
                      />
                    ) : activeGame === "quiz" ? (
                      <SpeedQuizGame
                        wordPool={deck}
                        soundEnabled={soundEnabled}
                        onSpeech={playPronunciation}
                        onWordAnswered={recordGameWordResult}
                        onGameComplete={handleGameComplete}
                      />
                    ) : activeGame === "scramble" ? (
                      <WordScrambleGame
                        wordPool={deck}
                        soundEnabled={soundEnabled}
                        onSpeech={playPronunciation}
                        gameInfo={{
                          gameName: "🔤 Xếp Chữ",
                          folderName: `${selectedFolder === "all" ? "Tất cả thư mục" : selectedFolder}${intervalFilter === "due" ? " • 📅 Đến hạn" : ""}`,
                          totalWords: deck.length,
                        }}
                        onBackToSetup={() => setIsGameStarted(false)}
                        onWordAnswered={recordGameWordResult}
                        onGameComplete={handleGameComplete}
                      />
                    ) : activeGame === "listen" ? (
                      <ListeningVocabGame
                        wordPool={deck}
                        soundEnabled={soundEnabled}
                        onSpeech={playPronunciation}
                        gameInfo={{
                          gameName: "🎧 Luyện Nghe",
                          folderName: `${selectedFolder === "all" ? "Tất cả thư mục" : selectedFolder}${intervalFilter === "due" ? " • 📅 Đến hạn" : ""}`,
                          totalWords: deck.length,
                        }}
                        onBackToSetup={() => setIsGameStarted(false)}
                        onWordAnswered={recordGameWordResult}
                        onGameComplete={handleGameComplete}
                      />
                    ) : activeGame === "multichoice" ? (
                      <MultiSelectQuizGame
                        wordPool={deck}
                        soundEnabled={soundEnabled}
                        onSpeech={playPronunciation}
                        gameInfo={{
                          gameName: "Đa Đáp Án",
                          folderName: `${selectedFolder === "all" ? "Tất cả thư mục" : selectedFolder}${intervalFilter === "due" ? " • 📅 Đến hạn" : ""}`,
                          totalWords: deck.length,
                        }}
                        onBackToSetup={() => setIsGameStarted(false)}
                        onWordAnswered={recordGameWordResult}
                        onGameComplete={handleGameComplete}
                      />
                    ) : (
                      <SynonymBlockBlastGame
                        wordPool={deck}
                        soundEnabled={soundEnabled}
                        onSpeech={playPronunciation}
                        gameInfo={{
                          gameName: "💥 Block Blast Đồng Nghĩa",
                          folderName: `${selectedFolder === "all" ? "Tất cả thư mục" : selectedFolder}${intervalFilter === "due" ? " • 📅 Đến hạn" : ""}`,
                          totalWords: deck.length,
                        }}
                        onBackToSetup={() => setIsGameStarted(false)}
                        onWordAnswered={recordGameWordResult}
                        onGameComplete={handleGameComplete}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Farm Widget (Chỉ hiển thị xe 🚜) */}
      <div className="fixed bottom-5 right-5 z-40">
        <Link
          href="/farm"
          className="group w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[var(--bg-card)]/95 backdrop-blur-md border-2 border-emerald-500/40 shadow-xl hover:shadow-2xl hover:border-emerald-500 flex items-center justify-center text-2xl hover:scale-110 active:scale-95 transition-all cursor-pointer ring-2 ring-emerald-500/20"
          title={`Nông Trại Tri Thức (⭐ ${farmStars.toLocaleString()} sao)`}
        >
          <span className="group-hover:scale-115 transition-transform select-none">🚜</span>
        </Link>
      </div>
    </div>
  );
}

export default function SpacedReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <SpacedReviewContent />
    </Suspense>
  );
}
