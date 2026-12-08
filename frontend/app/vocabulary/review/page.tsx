"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft, ArrowRight, Blocks, Headphones, Info, LayoutGrid, ListChecks, Loader2, Volume2, VolumeX, Zap, Columns2,
} from "lucide-react";
import { AppHeader } from "@/components/navigation/AppHeader";
import { Select } from "@/components/ui/Select";
import type { ActiveTab, UserStats } from "@/components/learning/types";
import { myVocabApi, type MyVocabularyWord } from "@/lib/myVocabApi";
import { SPACED_REPETITION_PRESET_WORDS, analyzeWordStructure, type SpacedWordItem } from "@/lib/spacedRepetition";
import { eligible, ownId, shouldRecord, toGameWords, unavailable, type GameId } from "@/lib/vocabulary/games";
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
import { MultiSelectQuizGame } from "@/components/learning/review/MultiSelectQuizGame";

const GAMES: {
  id: GameId;
  name: string;
  hint: string;
  tag: string;
  accent: string;
  hoverBorder: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "match",
    name: "Ghép cặp",
    hint: "Nối từng từ tiếng Anh với nghĩa của nó.",
    tag: "Phản xạ nhanh",
    accent: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
    hoverBorder: "hover:border-indigo-500/50",
    icon: Columns2,
  },
  {
    id: "quiz",
    name: "Trắc nghiệm nhanh",
    hint: "Chọn đúng nghĩa trong 10 giây.",
    tag: "Tốc độ 10s",
    accent: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    hoverBorder: "hover:border-amber-500/50",
    icon: Zap,
  },
  {
    id: "scramble",
    name: "Xếp chữ",
    hint: "Xếp các chữ cái bị xáo thành từ đúng.",
    tag: "Ghi nhớ mặt chữ",
    accent: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    hoverBorder: "hover:border-emerald-500/50",
    icon: LayoutGrid,
  },
  {
    id: "listen",
    name: "Nghe và gõ",
    hint: "Nghe phát âm rồi gõ lại đúng chính tả.",
    tag: "Nghe & Chính tả",
    accent: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    hoverBorder: "hover:border-sky-500/50",
    icon: Headphones,
  },
  {
    id: "blockblast",
    name: "Nổ khối đồng nghĩa",
    hint: "Ghép hai khối cùng nghĩa để phá chúng.",
    tag: "Mở rộng vốn từ",
    accent: "bg-purple-500/12 text-purple-600 dark:text-purple-400",
    hoverBorder: "hover:border-purple-500/50",
    icon: Blocks,
  },
  {
    id: "multichoice",
    name: "Chọn nhiều đáp án",
    hint: "Tìm đủ các nghĩa và từ đồng nghĩa.",
    tag: "Thử thách sâu",
    accent: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    hoverBorder: "hover:border-rose-500/50",
    icon: ListChecks,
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
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-0.5 rounded-full bg-[var(--bg-subtle)] p-0.5">
      {showLabel && <span aria-hidden="true" className="pl-3 pr-1 text-xs font-semibold text-[var(--text-muted)]">{label}:</span>}
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-8 rounded-full px-3 text-xs font-bold transition-colors ${focusRing} ${
            value === o.value
              ? "bg-[var(--brand)] text-[var(--text-inverse)] shadow-xs"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
  const [size, setSize] = useState(20);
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
  const pool = source === "own" && scope === "due" ? inFolder.filter((w) => isDue({ ...w, id: 0, folderId: null }, new Date())) : inFolder;

  // Answers of the game being played: which words, and whether each was right every time.
  const answered = useRef(new Map<string, boolean>());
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

  const onWordAnswered = useCallback((item: SpacedWordItem, correct: boolean) => {
    const id = ownId(item.id);
    if (shouldRecord(item, correct, answered.current, new Date()) && id !== null) {
      myVocabApi.recordWordStudy(id, correct ? 3 : 1).then(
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
    // a fresh mix every time
    const usable = eligible(game, pool);
    const deck = shuffle(usable).slice(0, size || usable.length);
    answered.current = new Map();
    startedAt.current = clock();
    setUnsaved(0);
    setPlaying({ game, deck, run: startedAt.current });
  };

  const leave = () => {
    stopSpeech();
    report();
    setPlaying(null);
  };

  const warning = unsaved > 0 && (
    <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
      Chưa lưu được {unsaved} câu trả lời vào lịch ôn. Kiểm tra mạng.
    </p>
  );

  if (wantsCards) return null;

  if (playing) {
    const meta = GAMES.find((g) => g.id === playing.game)!;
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
          {playing.game === "scramble" && <WordScrambleGame {...shared} />}
          {playing.game === "listen" && <ListeningVocabGame {...shared} />}
          {playing.game === "blockblast" && <SynonymBlockBlastGame {...shared} />}
          {playing.game === "multichoice" && <MultiSelectQuizGame {...shared} />}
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
      <main className="w-full space-y-5 px-3 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center gap-3.5">
          <Link
            href="/vocabulary/srs"
            aria-label="Quay lại ôn tập"
            title="Quay lại ôn tập"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] shadow-xs transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-text)] ${focusRing}`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">Ôn bằng trò chơi</h1>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">Luyện phản xạ từ vựng · Tiếng Anh</p>
          </div>
        </header>

      {words === null ? (
        <div role="status" aria-label="Đang tải" className={`${card} flex justify-center p-16`}>
          <Loader2 className="h-8 w-8 animate-spin text-[var(--brand)]" />
        </div>
      ) : (
        <>
          {failed && (
            <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
              Chưa tải được từ của bạn, tạm thời chỉ chơi thử được.{" "}
              <button type="button" onClick={() => { setWords(null); setSource("own"); load(); }} className="font-bold underline">Thử lại</button>
            </p>
          )}
          <section aria-label="Thiết lập" className="flex flex-wrap items-center gap-2 rounded-[26px] border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-xs">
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
            <Choice label="Số từ" showLabel value={size} onChange={setSize} options={SIZES.map((s) => ({ value: s, label: s === 0 ? "Tất cả" : String(s) }))} />
            <span
              title={source === "own" ? "Kết quả với từ của bạn được tính vào lịch ôn." : "Chơi thử với bộ từ mẫu, không lưu vào sổ từ."}
              className="ml-auto rounded-full bg-[var(--brand-light)] px-3 py-1.5 text-xs font-bold tabular-nums text-[var(--brand-text)]"
            >
              {pool.length} từ sẵn sàng
            </span>
          </section>

          {source === "own" && ownWords.length === 0 ? (
            <div className={`${card} p-8 text-center`}>
              <p className="font-bold text-[var(--text-primary)]">Bạn chưa có từ tiếng Anh nào có nghĩa</p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                <Link href="/vocabulary" className="font-bold text-[var(--brand-text)] underline">Thêm từ vào sổ</Link> hoặc chọn Từ mẫu để chơi thử.
              </p>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {GAMES.map(({ id, name, hint, tag, accent, hoverBorder, icon: Icon }) => {
                const reason = unavailable(id, pool);
                const readyCount = Math.min(eligible(id, pool).length, size || eligible(id, pool).length);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => start(id)}
                      disabled={!!reason}
                      className={`group flex h-full w-full flex-col rounded-[24px] border bg-[var(--bg-card)] p-5 text-left shadow-xs transition-all duration-200 ${focusRing} ${
                        reason
                          ? "cursor-not-allowed border-dashed border-[var(--border)] opacity-60"
                          : `border-[var(--border)] hover:-translate-y-1 hover:shadow-md ${hoverBorder}`
                      }`}
                    >
                      <span className="flex w-full items-start justify-between gap-2">
                        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-110 ${accent}`}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${accent}`}>
                          {tag}
                        </span>
                      </span>
                      <span className="mt-4 text-lg font-extrabold tracking-tight text-[var(--text-primary)]">{name}</span>
                      <span className="mt-1 text-sm text-[var(--text-secondary)]">{hint}</span>
                      <span className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs font-bold">
                        {reason ? (
                          <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {reason}
                          </span>
                        ) : (
                          <>
                            <span className="text-[var(--text-muted)] tabular-nums">{readyCount} từ trong lượt</span>
                            <span className="inline-flex items-center gap-1 text-[var(--brand-text)] transition-transform group-hover:translate-x-0.5">
                              Chơi ngay <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          </>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      </main>
    </>
  );
}

export default function ReviewPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-subtle)]">
      <Suspense fallback={null}>
        <Games />
      </Suspense>
    </div>
  );
}
