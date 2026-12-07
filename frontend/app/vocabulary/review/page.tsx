"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft, ArrowRight, Blocks, Headphones, Info, LayoutGrid, ListChecks, Loader2, Volume2, VolumeX, Zap, Columns2,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Select } from "@/components/ui/Select";
import { myVocabApi, type MyVocabularyWord } from "@/lib/myVocabApi";
import { SPACED_REPETITION_PRESET_WORDS, analyzeWordStructure, type SpacedWordItem } from "@/lib/spacedRepetition";
import { eligible, ownId, shouldRecord, toGameWords, unavailable, type GameId } from "@/lib/vocabulary/games";
import { isDue } from "@/lib/vocabulary/srs";
import { shuffle } from "@/lib/shuffle";
import { timeId } from "@/lib/ids";
import { speakText, stopSpeech } from "@/components/learning/speechHelper";
import { focusRing, quietButton } from "@/components/learning/dictation/PracticeParts";
import { MatchPairsGame } from "@/components/learning/review/MatchPairsGame";
import { SpeedQuizGame } from "@/components/learning/review/SpeedQuizGame";
import { WordScrambleGame } from "@/components/learning/review/WordScrambleGame";
import { ListeningVocabGame } from "@/components/learning/review/ListeningVocabGame";
import { SynonymBlockBlastGame } from "@/components/learning/review/SynonymBlockBlastGame";
import { MultiSelectQuizGame } from "@/components/learning/review/MultiSelectQuizGame";

const GAMES: { id: GameId; name: string; hint: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "match", name: "Ghép cặp", hint: "Nối từng từ tiếng Anh với nghĩa của nó.", icon: Columns2 },
  { id: "quiz", name: "Trắc nghiệm nhanh", hint: "Chọn đúng nghĩa trong 10 giây.", icon: Zap },
  { id: "scramble", name: "Xếp chữ", hint: "Xếp các chữ cái bị xáo thành từ đúng.", icon: LayoutGrid },
  { id: "listen", name: "Nghe và gõ", hint: "Nghe phát âm rồi gõ lại đúng chính tả.", icon: Headphones },
  { id: "blockblast", name: "Nổ khối đồng nghĩa", hint: "Ghép hai khối cùng nghĩa để phá chúng.", icon: Blocks },
  { id: "multichoice", name: "Chọn nhiều đáp án", hint: "Tìm đủ các nghĩa và từ đồng nghĩa.", icon: ListChecks },
];
const SIZES = [10, 20, 50, 0];
const clock = () => Date.now();
const card = "rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]";

function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-[var(--text-primary)]">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={`min-h-10 rounded-full px-4 text-sm font-bold ${focusRing} ${value === o.value ? "bg-[var(--brand)] text-[var(--text-inverse)]" : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"}`}>
            {o.label}
          </button>
        ))}
      </div>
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
          <button type="button" onClick={leave} className={`${quietButton} !min-h-10`}>
            <ArrowLeft className="h-4 w-4" /> Chọn trò khác
          </button>
          <p className="truncate text-sm font-bold text-[var(--text-primary)]">
            {meta.name}
            <span className="ml-2 font-medium text-[var(--text-muted)]">{source === "sample" ? "Chơi thử, không lưu" : `${playing.deck.length} từ`}</span>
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
    <main className="mx-auto w-full max-w-5xl space-y-4 px-4 py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">Ôn bằng trò chơi</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Luyện phản xạ từ vựng · Tiếng Anh</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/vocabulary/srs" className={`inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-text)] ${focusRing}`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Quay lại ôn tập
          </Link>
          <ThemeToggle />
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
          <section aria-label="Thiết lập" className={`${card} space-y-4 p-5 md:p-6`}>
            <div className="grid gap-4 md:grid-cols-2">
              <Choice
                label="Nguồn từ"
                value={source}
                onChange={(v) => { setSource(v); setFolder("all"); setScope("all"); }}
                options={[
                  { value: "own", label: `Từ của tôi (${ownWords.length})` },
                  { value: "sample", label: `Từ mẫu (${SPACED_REPETITION_PRESET_WORDS.length})` },
                ]}
              />
              <div>
                <p className="mb-2 text-sm font-bold text-[var(--text-primary)]">Thư mục</p>
                <Select
                  value={folderShown}
                  onChange={(v) => setFolder(String(v))}
                  options={[{ value: "all", label: "Tất cả thư mục" }, ...folders.map((f) => ({ value: f, label: f }))]}
                  ariaLabel="Chọn thư mục"
                  variant="filter"
                  className="w-full"
                />
              </div>
              {source === "own" && (
                <Choice label="Phạm vi" value={scope} onChange={setScope} options={[{ value: "all", label: "Tất cả" }, { value: "due", label: `Đến hạn (${dueCount})` }]} />
              )}
              <Choice label="Số từ" value={size} onChange={setSize} options={SIZES.map((s) => ({ value: s, label: s === 0 ? "Tất cả" : String(s) }))} />
            </div>
            <p className="flex items-center gap-2 border-t border-[var(--border)] pt-3 text-sm text-[var(--text-muted)]">
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              {source === "own" ? "Kết quả với từ của bạn được tính vào lịch ôn." : "Chơi thử, không lưu vào sổ từ."}
            </p>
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
              {GAMES.map(({ id, name, hint, icon: Icon }) => {
                const reason = unavailable(id, pool);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => start(id)}
                      disabled={!!reason}
                      className={`group flex h-full w-full flex-col rounded-[24px] border bg-[var(--bg-card)] p-5 text-left transition-colors ${focusRing} ${reason ? "cursor-not-allowed border-dashed border-[var(--border)] opacity-60" : "border-[var(--border)] hover:border-[var(--brand)]"}`}
                    >
                      <span className="flex w-full items-start justify-between">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
                          <Icon className="h-5 w-5" />
                        </span>
                        {!reason && <ArrowRight className="h-4 w-4 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />}
                      </span>
                      <span className="mt-4 text-base font-bold text-[var(--text-primary)]">{name}</span>
                      <span className="mt-1 text-sm text-[var(--text-secondary)]">{hint}</span>
                      {reason && <span className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]"><Info className="h-3.5 w-3.5" aria-hidden="true" /> {reason}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </main>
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
