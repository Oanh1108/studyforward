"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft, ArrowRight, Blocks, CloudRain, Crown, Disc3, Fish, Headphones, Home, Info, Keyboard, Lamp, LayoutGrid, ListChecks, Loader2, Lock, Mic, Play, Swords, Volume2, VolumeX, X, Zap, Columns2,
} from "lucide-react";
import { AppHeader } from "@/components/navigation/AppHeader";
import { Select } from "@/components/ui/Select";
import type { ActiveTab, UserStats } from "@/components/learning/types";
import { myVocabApi, type MyVocabularyWord } from "@/lib/myVocabApi";
import { SPACED_REPETITION_PRESET_WORDS, analyzeWordStructure, type SpacedWordItem } from "@/lib/spacedRepetition";
import { eligible, ownId, ratingOf, recordsSchedule, shouldRecord, toGameWords, unavailable, type GameId } from "@/lib/vocabulary/games";
import { isDue } from "@/lib/vocabulary/srs";
import { shuffle } from "@/lib/shuffle";
import { timeId } from "@/lib/ids";
import { speakText, stopSpeech } from "@/components/learning/speechHelper";
import { focusRing } from "@/components/learning/dictation/PracticeParts";
import { MatchPairsGame } from "@/components/learning/review/MatchPairsGame";
import { SpeedQuizGame } from "@/components/learning/review/SpeedQuizGame";
import { WordScrambleGame } from "@/components/learning/review/WordScrambleGame";
import { ListeningVocabGame } from "@/components/learning/review/ListeningVocabGame";
import { SynonymBlockBlastGame } from "@/components/learning/review/SynonymBlockBlastGame";
import { LanternSynonymGame } from "@/components/learning/review/LanternSynonymGame";
import { SynonymDuelGame } from "@/components/learning/review/SynonymDuelGame";
import { MultiSelectQuizGame } from "@/components/learning/review/MultiSelectQuizGame";
import { WordRainGame } from "@/components/learning/review/WordRainGame";
import { FishShootGame } from "@/components/learning/review/FishShootGame";
import { TenFingerTypingGame } from "@/components/learning/review/TenFingerTypingGame";
import { SaveBobiGame } from "@/components/learning/review/SaveBobiGame";
import { VocabTowerGame } from "@/components/learning/review/VocabTowerGame";
import { VoiceVocabGame } from "@/components/learning/review/VoiceVocabGame";
import { MillionaireVocabGame } from "@/components/learning/review/MillionaireVocabGame";
import { MagicWheelVocabGame } from "@/components/learning/review/MagicWheelVocabGame";
import { LightningVocabGame } from "@/components/learning/review/LightningVocabGame";
import { GameThumbnail } from "@/components/learning/review/GameThumbnail";

type GameGroup = "all" | "adventure" | "reflex" | "media";

const GAMES: {
  id: GameId;
  name: string;
  hint: string;
  tag: string;
  group: Exclude<GameGroup, "all">;
  badge?: "Mới" | "Hot";
  accent: string;
  hoverBorder: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "savebobi",
    name: "Xây nhà cho Bobi",
    hint: "Đoán từng chữ cái theo chặng 20 từ để xây nhà Tết cho Bobi.",
    tag: "Phiêu lưu · 20 từ/chặng",
    group: "adventure",
    badge: "Hot",
    accent: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    hoverBorder: "hover:border-amber-500/50",
    icon: Home,
  },
  {
    id: "vocabtower",
    name: "Tháp leo cấp & Boss",
    hint: "Vượt tầng với thử thách trộn lẫn và hạ Boss tính giờ.",
    tag: "Đấu Boss · 8 tầng",
    group: "adventure",
    badge: "Hot",
    accent: "bg-fuchsia-500/12 text-fuchsia-600 dark:text-fuchsia-400",
    hoverBorder: "hover:border-fuchsia-500/50",
    icon: Swords,
  },
  {
    id: "millionaire",
    name: "Ai là triệu phú",
    hint: "Vượt 12 mốc thưởng với 3 quyền trợ giúp kinh điển.",
    tag: "Gameshow trí tuệ",
    group: "adventure",
    badge: "Mới",
    accent: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    hoverBorder: "hover:border-amber-500/50",
    icon: Crown,
  },
  {
    id: "magicwheel",
    name: "Chiếc nón kì diệu",
    hint: "Quay nón nhận điểm và lật từng chữ cái bí mật.",
    tag: "Quay số & Đoán chữ",
    group: "adventure",
    badge: "Mới",
    accent: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    hoverBorder: "hover:border-rose-500/50",
    icon: Disc3,
  },
  {
    id: "lightning",
    name: "Nhanh như chớp",
    hint: "Đua 120 giây leo 10 nấc liên tiếp — sai 1 câu tụt về 0!",
    tag: "Tốc độ 120s · 10 nấc",
    group: "reflex",
    badge: "Mới",
    accent: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    hoverBorder: "hover:border-amber-500/50",
    icon: Zap,
  },
  {
    id: "voiceflash",
    name: "Nói để mở khóa",
    hint: "Nhìn nghĩa và đọc to từ tiếng Anh vào micro.",
    tag: "Phát âm & Phản xạ",
    group: "media",
    badge: "Hot",
    accent: "bg-pink-500/12 text-pink-600 dark:text-pink-400",
    hoverBorder: "hover:border-pink-500/50",
    icon: Mic,
  },
  {
    id: "fishshoot",
    name: "Bắn cá từ vựng",
    hint: "Ngắm bắn chú cá mang từ khớp với nghĩa hoặc phiên âm.",
    tag: "Giải trí & Phản xạ",
    group: "reflex",
    accent: "bg-teal-500/12 text-teal-600 dark:text-teal-400",
    hoverBorder: "hover:border-teal-500/50",
    icon: Fish,
  },
  {
    id: "wordrain",
    name: "Mưa từ vựng",
    hint: "Chọn nghĩa hoặc gõ từ trước khi từ rơi chạm đáy.",
    tag: "Phản xạ & Tốc độ",
    group: "reflex",
    accent: "bg-cyan-500/12 text-cyan-600 dark:text-cyan-400",
    hoverBorder: "hover:border-cyan-500/50",
    icon: CloudRain,
  },
  {
    id: "quiz",
    name: "Trắc nghiệm nhanh",
    hint: "Chọn đúng nghĩa trong 10 giây.",
    tag: "Tốc độ 10s",
    group: "reflex",
    accent: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    hoverBorder: "hover:border-amber-500/50",
    icon: Zap,
  },
  {
    id: "match",
    name: "Ghép cặp",
    hint: "Nối từng từ tiếng Anh với nghĩa của nó.",
    tag: "Phản xạ nhanh",
    group: "reflex",
    accent: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
    hoverBorder: "hover:border-indigo-500/50",
    icon: Columns2,
  },
  {
    id: "scramble",
    name: "Xếp chữ",
    hint: "Xếp các chữ cái bị xáo thành từ đúng.",
    tag: "Ghi nhớ mặt chữ",
    group: "media",
    accent: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    hoverBorder: "hover:border-emerald-500/50",
    icon: LayoutGrid,
  },
  {
    id: "listen",
    name: "Nghe và gõ",
    hint: "Nghe phát âm rồi gõ lại đúng chính tả.",
    tag: "Nghe & Chính tả",
    group: "media",
    accent: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    hoverBorder: "hover:border-sky-500/50",
    icon: Headphones,
  },
  {
    id: "typing10",
    name: "Luyện gõ 10 ngón",
    hint: "Gõ nhanh theo bàn phím gợi ý ngón tay và đo WPM.",
    tag: "Gõ nhanh & Chính tả",
    group: "media",
    accent: "bg-orange-500/12 text-orange-600 dark:text-orange-400",
    hoverBorder: "hover:border-orange-500/50",
    icon: Keyboard,
  },
  {
    id: "multichoice",
    name: "Chọn nhiều đáp án",
    hint: "Tìm đủ các nghĩa và từ đồng nghĩa.",
    tag: "Thử thách sâu",
    group: "media",
    accent: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    hoverBorder: "hover:border-rose-500/50",
    icon: ListChecks,
  },
  {
    id: "blockblast",
    name: "Nổ khối đồng nghĩa",
    hint: "Ghép hai khối cùng nghĩa để phá chúng.",
    tag: "Mở rộng vốn từ",
    group: "reflex",
    accent: "bg-purple-500/12 text-purple-600 dark:text-purple-400",
    hoverBorder: "hover:border-purple-500/50",
    icon: Blocks,
  },
  {
    id: "synonymlantern",
    name: "Ghép Đôi Đèn Lồng",
    hint: "Nối hai đèn lồng đồng nghĩa để thắp sáng bầu trời đêm.",
    tag: "Từ đồng nghĩa",
    group: "reflex",
    badge: "Mới",
    accent: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    hoverBorder: "hover:border-amber-500/50",
    icon: Lamp,
  },
  {
    id: "synonymduel",
    name: "Đấu Trường Đồng Nghĩa",
    hint: "Chọn lá bài đồng nghĩa thay thế trong ngữ cảnh câu.",
    tag: "Từ đồng nghĩa",
    group: "adventure",
    badge: "Mới",
    accent: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    hoverBorder: "hover:border-rose-500/50",
    icon: Swords,
  },
];
const SIZES = [10, 20, 50, 0];
const clock = () => Date.now();
const card = "rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]";
const EMPTY_STATS: UserStats = {
  name: "",
  avatar: "",
  currentLevel: "B1",
  streakDays: 0,
  todayMinutes: 0,
  dailyGoalMinutes: 25,
  totalHours: 0,
  wordsLearned: 0,
  totalWordsGoal: 600,
  xpPoints: 0,
  weeklyTargetDays: 7,
  weeklyCompletedDays: 0,
  reminderEnabled: false,
  reminderTime: "20:00",
};
const TAB_ROUTE: Partial<Record<ActiveTab, string>> = {
  dashboard: "/dashboard",
  overview: "/dashboard",
  vocabulary: "/vocabulary",
  notes: "/notes",
  analytics: "/analytics",
  profile: "/profile",
  admin: "/admin",
};

function Choice<T extends string | number>({ label, showLabel, value, options, onChange }: { label: string; showLabel?: boolean; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-0.5 rounded-full border border-[#e3d0ba] bg-[#F3E8DC] p-0.5">
      {showLabel && <span aria-hidden="true" className="pl-3 pr-1 text-xs font-semibold text-[#7A5C58]">{label}:</span>}
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-8 rounded-full px-3 text-xs font-bold transition-colors ${focusRing} ${
            value === o.value
              ? "bg-[#9F1239] text-white shadow-xs"
              : "text-[#5B3D40] hover:text-[#2A1519]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Games() {
  const params = useSearchParams();
  const router = useRouter();

  // The flash-card review that used to live here is now its own page, with the same schedule as these games.
  const wantsCards = params.get("mode") === "leitner";
  useEffect(() => {
    if (wantsCards) router.replace("/vocabulary/srs");
  }, [wantsCards, router]);

  const [words, setWords] = useState<MyVocabularyWord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [source, setSource] = useState<"own" | "sample">(params.get("source") === "preset" ? "sample" : "own");
  const [folder, setFolder] = useState(params.get("folder") || "all");
  const [scope, setScope] = useState<"all" | "due">(params.get("due") === "true" || params.get("dueOnly") === "true" ? "due" : "all");
  const [studyField, setStudyField] = useState<"meaning" | "phonetic">(params.get("mode") === "phonetic" ? "phonetic" : "meaning");
  const [size, setSize] = useState(() => {
    const n = Number(params.get("count"));
    return Number.isFinite(n) && n >= 0 && params.has("count") ? n : 20;
  });
  const [groupFilter, setGroupFilter] = useState<GameGroup>("all");
  const [previewGame, setPreviewGame] = useState<(typeof GAMES)[number] | null>(null);
  const [playing, setPlaying] = useState<{ game: GameId; deck: SpacedWordItem[]; run: number } | null>(null);
  const [sound, setSound] = useState(true);
  const [unsaved, setUnsaved] = useState(0);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const list = await myVocabApi.getMyWords({ language: "en" });
      setWords(list);
      // nothing of their own to play with yet: offer the practice words
      if (toGameWords(list).length === 0) setSource("sample");
    } catch {
      setFailed(true);
      setWords([]);
      setSource("sample");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const ownWords = useMemo(() => toGameWords(words ?? []), [words]);
  const sourceWords = source === "own" ? ownWords : SPACED_REPETITION_PRESET_WORDS;
  const folders = useMemo(() => [...new Set(sourceWords.map((w) => w.topic || "Khác"))].sort((a, b) => a.localeCompare(b, "vi")), [sourceWords]);
  const folderShown = folders.includes(folder) ? folder : "all";
  const inFolder = folderShown === "all" ? sourceWords : sourceWords.filter((w) => (w.topic || "Khác") === folderShown);
  const dueCount = source === "own" ? ownWords.filter((w) => (folderShown === "all" || w.topic === folderShown) && isDue({ ...w, id: 0, folderId: null }, new Date())).length : 0;
  const basePool = source === "own" && scope === "due" ? inFolder.filter((w) => isDue({ ...w, id: 0, folderId: null }, new Date())) : inFolder;
  const phoneticCount = useMemo(() => basePool.filter((w) => !!w.phonetic).length, [basePool]);
  const pool = useMemo(() => {
    if (studyField !== "phonetic") return basePool;
    return basePool.filter((w) => !!w.phonetic).map((w) => ({ ...w, meaning: w.phonetic! }));
  }, [basePool, studyField]);

  // Answers of the game being played: which words, and whether each was right every time.
  const answered = useRef(new Map<string, boolean>());
  const gameInPlay = useRef<GameId | null>(null);
  const startedAt = useRef(0);

  /** Records the study time and XP of one game, once, for the learner's own words. */
  const report = useCallback(() => {
    const results = [...answered.current].filter(([id]) => ownId(id) !== null).map(([, right]) => right);
    answered.current = new Map();
    if (results.length === 0) return;
    myVocabApi
      .completeStudySession({
        sessionId: timeId("game"),
        mode: "game",
        language: "en",
        totalWords: results.length,
        correctCount: results.filter(Boolean).length,
        durationSeconds: Math.round((Date.now() - startedAt.current) / 1000),
      })
      .catch(() => {});
  }, []);
  useEffect(
    () => () => {
      stopSpeech();
      report();
    },
    [report],
  );

  const onWordAnswered = useCallback((item: SpacedWordItem, correct: boolean, partial = false) => {
    const id = ownId(item.id);
    const counts = gameInPlay.current === null || recordsSchedule(gameInPlay.current);
    if (counts && id !== null && shouldRecord(item, correct, answered.current, new Date())) {
      myVocabApi.recordWordStudy(id, ratingOf(correct, partial)).then(
        (updated) => setWords((list) => list?.map((w) => (w.id === id ? updated : w)) ?? list),
        () => setUnsaved((n) => n + 1),
      );
    }
    answered.current.set(item.id, (answered.current.get(item.id) ?? true) && correct);
  }, []);

  const onSpeech = useCallback((word: string) => {
    speakText(analyzeWordStructure(word).cleanForSpeech, "en", 0.9);
  }, []);

  const start = (game: GameId) => {
    // Sync filter settings in query params
    const q = new URLSearchParams();
    if (folderShown !== "all") q.set("folder", folderShown);
    q.set("mode", studyField);
    q.set("count", String(size));
    q.set("source", source === "sample" ? "preset" : "own");
    if (scope === "due") q.set("due", "true");
    q.set("game", game); // so a reload goes back into this game
    // only the address bar changes: a router navigation here could rebuild the page and drop the game that is starting
    window.history.replaceState(window.history.state, "", `/vocabulary/review?${q.toString()}`);

    // a fresh mix every time
    const usable = eligible(game, pool);
    const deck = shuffle(usable).slice(0, size || usable.length);
    answered.current = new Map();
    gameInPlay.current = game;
    startedAt.current = clock();
    setUnsaved(0);
    setPreviewGame(null);
    setPlaying({ game, deck, run: startedAt.current });
  };

  const leave = () => {
    stopSpeech();
    report();
    setPlaying(null);
    const q = new URLSearchParams(window.location.search);
    q.delete("game");
    window.history.replaceState(window.history.state, "", `/vocabulary/review?${q.toString()}`);
  };

  // Reloading in the middle of a game: once the words are back, start the game named in the address again.
  const resumed = useRef(false);
  // true until the game from the address has started, so the game list is not flashed in between
  const [resuming, setResuming] = useState(() => GAMES.some((g) => g.id === params.get("game")) && !wantsCards);
  useEffect(() => {
    const wanted = params.get("game");
    if (resumed.current || !wanted || words === null || wantsCards) return;
    resumed.current = true;
    const meta = GAMES.find((g) => g.id === wanted);
    if (meta) start(meta.id);
    setResuming(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words]);

  const warning = unsaved > 0 && (
    <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
      Chưa lưu được {unsaved} câu trả lời vào lịch ôn. Kiểm tra mạng.
    </p>
  );

  const visibleGames = useMemo(
    () => (groupFilter === "all" ? GAMES : GAMES.filter((g) => g.group === groupFilter)),
    [groupFilter],
  );

  if (wantsCards || (resuming && !playing)) return <div className="min-h-dvh" aria-busy="true" />;

  if (playing) {
    const meta = GAMES.find((g) => g.id === playing.game)!;
    if (playing.game === "wordrain") {
      const rainPool = shuffle(basePool).slice(0, size || basePool.length);
      return (
        <div key={playing.run} className="h-dvh w-full overflow-hidden">
          <WordRainGame
            wordPool={rainPool.length > 0 ? rainPool : playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
            initialQuestionField={studyField === "phonetic" ? "ipa" : "meaning"}
          />
        </div>
      );
    }
    if (playing.game === "fishshoot") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <FishShootGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "typing10") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <TenFingerTypingGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "scramble") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <WordScrambleGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "listen") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <ListeningVocabGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "multichoice") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <MultiSelectQuizGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "savebobi") {
      const bobiPool = eligible("savebobi", basePool);
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <SaveBobiGame
            wordPool={bobiPool.length > 0 ? bobiPool : playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "vocabtower") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <VocabTowerGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "voiceflash") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <VoiceVocabGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "millionaire") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <MillionaireVocabGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "magicwheel") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <MagicWheelVocabGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "lightning") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <LightningVocabGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "blockblast") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <SynonymBlockBlastGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "synonymlantern") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <LanternSynonymGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    if (playing.game === "synonymduel") {
      return (
        <div key={playing.run} className="h-dvh w-screen overflow-hidden">
          <SynonymDuelGame
            wordPool={playing.deck}
            soundEnabled={sound}
            onToggleSound={() => setSound((s) => !s)}
            onSpeech={onSpeech}
            onWordAnswered={onWordAnswered}
            onBackToSetup={leave}
          />
        </div>
      );
    }
    const shared = {
      wordPool: playing.deck,
      soundEnabled: sound,
      onSpeech,
      onWordAnswered,
      gameInfo: { gameName: meta.name, folderName: folderShown === "all" ? "Tất cả thư mục" : folderShown, totalWords: playing.deck.length },
      onBackToSetup: leave,
    };
    return (
      <main className="mx-auto w-full max-w-[1440px] space-y-4 px-4 py-4 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={leave} aria-label="Chọn trò khác" title="Chọn trò khác" className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <p className="truncate text-sm font-bold text-[var(--text-primary)]">
            {meta.name}
            {source === "sample" && <span className="ml-2 font-medium text-[var(--text-muted)]">Chơi thử, không lưu</span>}
          </p>
          <button type="button" onClick={() => setSound(!sound)} aria-pressed={sound} aria-label="Âm thanh hiệu ứng" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] ${focusRing}`}>
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
        {warning}
        <div key={playing.run}>
          {playing.game === "match" && <MatchPairsGame {...shared} />}
          {playing.game === "quiz" && <SpeedQuizGame {...shared} />}
        </div>
      </main>
    );
  }

  return (
    <>
      <AppHeader
        activeTab="srs"
        onSelectTab={(tab) => router.push(TAB_ROUTE[tab] ?? "/vocabulary")}
        stats={EMPTY_STATS}
        onAvatarClick={() => router.push("/profile")}
      />
      <main className="w-full space-y-5 px-4 py-6 sm:px-6 lg:px-10 2xl:px-14">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Link
              href="/vocabulary/srs"
              aria-label="Quay lại ôn tập"
              title="Quay lại ôn tập"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#5B3D40] transition-colors hover:bg-[#9F1239]/10 hover:text-[#9F1239] ${focusRing}`}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#9F1239]">
                  Sảnh trò chơi từ vựng
                </span>
                <span className="rounded-full border border-[#d9c3a9] bg-[#FFFDF9] px-2.5 py-0.5 text-[11px] font-bold text-[#6E5659] tabular-nums">
                  {GAMES.length} chế độ
                </span>
              </div>
              <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#2A1519] sm:text-3xl">
                Ôn bằng trò chơi
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: `Tất cả (${GAMES.length})` },
                { id: "adventure", label: "Phiêu lưu" },
                { id: "reflex", label: "Phản xạ" },
                { id: "media", label: "Nghe, Nói & Gõ" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGroupFilter(tab.id)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all ${
                  groupFilter === tab.id
                    ? "border-[#9F1239] bg-[#9F1239] text-white shadow-[0_2px_0_#630C25]"
                    : "border-[#d9c3a9] bg-[#FFFDF9] text-[#5B3D40] hover:border-[#9F1239]/60"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </header>

      {words === null ? (
        <div role="status" aria-label="Đang tải" className="flex justify-center rounded-3xl border border-[#d9c3a9] bg-[#FFFDF9] p-16 shadow-[0_4px_0_#c5aa8b]">
          <Loader2 className="h-8 w-8 animate-spin text-[#9F1239]" />
        </div>
      ) : (
        <>
          {failed && (
            <p role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
              Chưa tải được từ của bạn, tạm thời chỉ chơi thử được.{" "}
              <button type="button" onClick={() => { setWords(null); setSource("own"); load(); }} className="font-bold underline">Thử lại</button>
            </p>
          )}
          <section
            aria-label="Thiết lập"
            className="paper-bar flex flex-wrap items-center gap-2 rounded-2xl border border-[#d9c3a9] bg-gradient-to-b from-[#FFFDF9] to-[#F5EBDF] p-2.5 shadow-[0_4px_0_#d9c3a9]"
          >
            <Choice
              label="Nguồn từ"
              value={source}
              onChange={(v) => { setSource(v); setFolder("all"); setScope("all"); }}
              options={[
                { value: "own", label: `Từ của tôi (${ownWords.length})` },
                { value: "sample", label: `Từ mẫu (${SPACED_REPETITION_PRESET_WORDS.length})` },
              ]}
            />
            <Select
              value={folderShown}
              onChange={(v) => setFolder(String(v))}
              options={[{ value: "all", label: "Tất cả thư mục" }, ...folders.map((f) => ({ value: f, label: f }))]}
              ariaLabel="Chọn thư mục"
              className="w-44"
            />
            {source === "own" && (
              <Choice label="Phạm vi" value={scope} onChange={setScope} options={[{ value: "all", label: "Tất cả" }, { value: "due", label: `Đến hạn (${dueCount})` }]} />
            )}
            <Choice
              label="Ôn theo"
              showLabel
              value={studyField}
              onChange={setStudyField}
              options={[
                { value: "meaning", label: "Nghĩa" },
                { value: "phonetic", label: `Phiên âm (${phoneticCount})` },
              ]}
            />
            <Choice label="Số từ" showLabel value={size} onChange={setSize} options={SIZES.map((s) => ({ value: s, label: s === 0 ? "Tất cả" : String(s) }))} />
            <span
              title={source === "own" ? "Kết quả với từ của bạn được tính vào lịch ôn." : "Chơi thử với bộ từ mẫu, không lưu vào sổ từ."}
              className="ml-auto rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-emerald-700"
            >
              {pool.length} từ sẵn sàng
            </span>
          </section>

          {source === "own" && ownWords.length === 0 ? (
            <div className="rounded-3xl border border-[#d9c3a9] bg-[#FFFDF9] p-8 text-center shadow-[0_4px_0_#c5aa8b]">
              <p className="font-bold text-[#2A1519]">Bạn chưa có từ tiếng Anh nào có nghĩa</p>
              <p className="mt-1 text-sm text-[#6E5659]">
                <Link href="/vocabulary" className="font-bold text-[#9F1239] underline">Thêm từ vào sổ</Link> hoặc chọn Từ mẫu để chơi thử.
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 2xl:grid-cols-4">
              {visibleGames.map((game) => {
                const { id, name, hint, tag, badge } = game;
                const reason = unavailable(id, pool);
                const readyCount = Math.min(eligible(id, pool).length, size || eligible(id, pool).length);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => !reason && setPreviewGame(game)}
                      disabled={!!reason}
                      className={`group flex h-full w-full flex-col rounded-3xl border bg-gradient-to-b from-[#FFFDF9] to-[#F5EBDF] p-3.5 text-left transition-all duration-200 ${focusRing} ${
                        reason
                          ? "cursor-not-allowed border-[#d9c3a9] opacity-75"
                          : "cursor-pointer border-[#d9c3a9] shadow-[0_5px_0_#c5aa8b] hover:-translate-y-[5px] hover:border-[#9F1239] hover:shadow-[0_7px_0_#9F1239]"
                      }`}
                    >
                      {/* Thumbnail */}
                      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[14px] border border-[#e5d6c3]">
                        <GameThumbnail id={id} name={name} locked={!!reason} />
                        {badge && !reason && (
                          <span className="absolute left-2.5 top-2.5 rounded-full border border-[#FDE68A] bg-[#9F1239] px-2.5 py-0.5 text-[11px] font-extrabold text-[#FFFBEB] shadow-sm">
                            {badge}
                          </span>
                        )}
                        <span className="absolute right-2.5 top-2.5 rounded-full border border-white/25 bg-black/55 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
                          {tag}
                        </span>
                      </div>

                      {/* Body */}
                      <div className="flex flex-1 flex-col px-1 pt-3.5">
                        <span className="text-lg font-extrabold tracking-tight text-[#2A1519]">
                          {name}
                        </span>
                        <span className="mt-1 line-clamp-2 text-sm text-[#6E5659]">{hint}</span>
                        <span className="mt-auto flex items-center justify-between gap-2 border-t border-[#e5d6c3] pt-3 text-xs font-bold">
                          {reason ? (
                            <span className="flex items-center gap-1.5 text-[#7A5C58]">
                              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {reason}
                            </span>
                          ) : (
                            <>
                              <span className="text-[#7A5C58] tabular-nums">{readyCount} từ trong lượt</span>
                              <span className="inline-flex items-center gap-1 text-[#9F1239] transition-transform group-hover:translate-x-0.5">
                                Chơi ngay <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            </>
                          )}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      </main>

      {/* Preview Modal */}
      {previewGame && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setPreviewGame(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#d9c3a9] bg-gradient-to-b from-[#FFFDF9] to-[#FAF5F0] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#e5d6c3]">
              <GameThumbnail id={previewGame.id} name={previewGame.name} />
              <button
                type="button"
                onClick={() => setPreviewGame(null)}
                aria-label="Đóng"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
              >
                <X className="h-4 w-4" />
              </button>
              <span className="absolute left-3 top-3 rounded-full border border-white/25 bg-black/55 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
                {previewGame.tag}
              </span>
            </div>

            <div className="p-5">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#2A1519]">{previewGame.name}</h2>
              <p className="mt-1 text-sm text-[#6E5659]">{previewGame.hint}</p>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-[#e5d6c3] bg-white p-2.5 text-center">
                  <p className="text-[11px] font-semibold text-[#7A5C58]">Số lượng</p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#2A1519] tabular-nums">
                    {Math.min(eligible(previewGame.id, pool).length, size || eligible(previewGame.id, pool).length)} từ
                  </p>
                </div>
                <div className="rounded-xl border border-[#e5d6c3] bg-white p-2.5 text-center">
                  <p className="text-[11px] font-semibold text-[#7A5C58]">Chế độ ôn</p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#9F1239]">
                    {studyField === "phonetic" ? "Phiên âm" : "Nghĩa"}
                  </p>
                </div>
                <div className="rounded-xl border border-[#e5d6c3] bg-white p-2.5 text-center">
                  <p className="text-[11px] font-semibold text-[#7A5C58]">Nguồn từ</p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#2A1519]">
                    {source === "own" ? "Từ của tôi" : "Từ mẫu"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => start(previewGame.id)}
                style={{ boxShadow: "0 4px 0 #630C25" }}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#9F1239] px-5 py-3 text-sm font-extrabold text-white transition-all hover:bg-[#881337] active:translate-y-0.5"
              >
                <Play className="h-4 w-4 fill-current" />
                Bắt đầu chơi ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function ReviewPage() {
  return (
    <div
      className="min-h-dvh"
      style={{ background: "linear-gradient(180deg, #FAF5F0 0%, #F1E6D8 100%)" }}
    >
      <Suspense fallback={null}>
        <Games />
      </Suspense>
    </div>
  );
}
