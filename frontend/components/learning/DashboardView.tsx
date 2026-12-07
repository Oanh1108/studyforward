"use client";

import { isDue, isNew } from "@/lib/vocabulary/srs";

import React, { useState, useEffect } from "react";
import { UserStats, Lesson } from "./types";
import { IconFire, IconStar, IconCards, IconBook } from "./icons";
import {
  Clock,
  AlertCircle,
  ChevronRight,
  Play,
  CheckCircle2,
  Calendar,
  BrainCircuit,
  Headphones,
  Mic,
  Compass,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { getLanguageInfo } from "@/lib/languages";
import { learningPathsApi, LearningPath, LearningPathItem } from "@/lib/learningPathsApi";
import { myVocabApi, MyVocabularyWord, StudySessionRecord } from "@/lib/myVocabApi";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";

interface DashboardViewProps {
  stats: UserStats;
  nextLesson?: Lesson | null;
  onStartLesson: (lesson: Lesson) => void;
  onNavigateTab: (
    tab: "courses" | "vocabulary" | "speaking" | "profile" | "paths" | "dictation" | "todos" | "srs",
  ) => void;
  onOpenVocabStudy?: (resume?: boolean, folderId?: number | null, sessionId?: string) => void;
}

export function DashboardView({
  stats,
  onNavigateTab,
  onOpenVocabStudy,
}: DashboardViewProps) {
  const { currentLanguage } = useAuth();
  const langInfo = getLanguageInfo(currentLanguage);

  const [activePath, setActivePath] = useState<LearningPath | null>(null);
  const [nextPathItem, setNextPathItem] = useState<{
    item: LearningPathItem;
    sectionTitle: string;
  } | null>(null);
  const [loadingWidgets, setLoadingWidgets] = useState(true);

  const [dueWords, setDueWords] = useState<MyVocabularyWord[]>([]);
  const [overdueWords, setOverdueWords] = useState<MyVocabularyWord[]>([]);
  const [newWordsCount, setNewWordsCount] = useState(0);
  const [futureWords, setFutureWords] = useState<MyVocabularyWord[]>([]);
  const [allWordsCount, setAllWordsCount] = useState(0);
  const [incompleteSessions, setIncompleteSessions] = useState<StudySessionRecord[]>([]);

  useEffect(() => {
    let isMounted = true;

    const loadDashboardData = async () => {
      try {
        const [paths, wordsData, sessionsData] = await Promise.all([
          learningPathsApi.getMyPaths(),
          myVocabApi.getMyWords({ language: currentLanguage }),
          myVocabApi.getIncompleteStudySessions(currentLanguage).catch(() => []),
        ]);

        if (!isMounted) return;

        if (paths.length > 0) {
          const firstPathId = paths[0].id;
          const fullPath = await learningPathsApi.getPath(firstPathId);
          setActivePath(fullPath);

          if (fullPath.sections) {
            for (const section of fullPath.sections) {
              const uncompletedItem = section.items?.find((i) => !i.completed);
              if (uncompletedItem) {
                setNextPathItem({ item: uncompletedItem, sectionTitle: section.title });
                break;
              }
            }
          }
        }

        const words = wordsData || [];
        setAllWordsCount(words.length);

        // the same rules as the review page, so both show the same number
        const now = new Date();
        const due = words
          .filter((w) => isDue(w, now))
          .sort((a, b) => new Date(a.nextReviewAt ?? 0).getTime() - new Date(b.nextReviewAt ?? 0).getTime());
        const overdue = due.filter((w) => new Date(w.nextReviewAt ?? 0).getTime() < now.getTime() - 24 * 60 * 60 * 1000);
        const future = words
          .filter((w) => !isNew(w) && !isDue(w, now) && w.nextReviewAt)
          .sort((a, b) => new Date(a.nextReviewAt!).getTime() - new Date(b.nextReviewAt!).getTime());
        setNewWordsCount(words.filter(isNew).length);

        const uniqueDue = due;
        const uniqueOverdue = overdue;

        setDueWords(uniqueDue);
        setOverdueWords(uniqueOverdue);
        setFutureWords(future);
        setIncompleteSessions(sessionsData || []);
      } catch (e) {
        console.warn("Could not load dashboard widgets", e);
      } finally {
        if (isMounted) setLoadingWidgets(false);
      }
    };

    void loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, [currentLanguage]);

  const progressPercent =
    stats.dailyGoalMinutes > 0
      ? Math.min(100, Math.round((stats.todayMinutes / stats.dailyGoalMinutes) * 100))
      : 0;

  const handleResumeSession = (sessionId: string) => {
    if (onOpenVocabStudy) onOpenVocabStudy(true, null, sessionId);
  };

  const handleStudyDueWords = () => onNavigateTab("srs");

  const primaryAction = (() => {
    if (incompleteSessions.length > 0) {
      return {
        eyebrow: "Phiên ôn tập đang dở",
        title: "Hoàn thành phiên ôn tập từ vựng của bạn",
        subtitle: `Còn ${incompleteSessions.length} phiên đang chờ tiếp tục — giữ nhịp học ngay!`,
        cta: "Tiếp tục ôn tập",
        onClick: () => handleResumeSession(incompleteSessions[0].id),
      };
    }
    if (dueWords.length > 0) {
      return {
        eyebrow: "Đến hạn ghi nhớ",
        title: `${dueWords.length} từ vựng đang chờ bạn ôn lại`,
        subtitle: "Ôn đúng lúc sắp quên thì nhớ được lâu hơn.",
        cta: "Ôn tập ngay",
        onClick: handleStudyDueWords,
      };
    }
    if (nextPathItem) {
      return {
        eyebrow: `Lộ trình • ${nextPathItem.sectionTitle}`,
        title: nextPathItem.item.title,
        subtitle: "Tiếp tục bài học kế tiếp trong lộ trình cá nhân hóa của bạn.",
        cta: "Học bài tiếp theo",
        onClick: () => onNavigateTab("paths"),
      };
    }
    if (allWordsCount === 0) {
      return {
        eyebrow: "Khởi động hôm nay",
        title: "Tạo bộ từ vựng đầu tiên hoặc làm 1 bài luyện nghe",
        subtitle: `Mục tiêu ${stats.dailyGoalMinutes} phút/ngày — chỉ cần bắt đầu 5 phút đầu tiên là đã vào guồng.`,
        cta: "Khám phá từ vựng",
        onClick: () => onNavigateTab("vocabulary"),
      };
    }
    if (!activePath) {
      return {
        eyebrow: "Định hướng học tập",
        title: "Chọn lộ trình học phù hợp với mục tiêu điểm số",
        subtitle: "Có lộ trình rõ ràng để biết hôm nay nên học gì.",
        cta: "Xem lộ trình",
        onClick: () => onNavigateTab("paths"),
      };
    }
    return {
      eyebrow: "Thực hành phản xạ",
      title: "Luyện nghe chép chính tả hoặc nói cùng AI",
      subtitle: "Rèn tai nghe và phát âm chuẩn mỗi ngày 15 phút.",
      cta: "Luyện nghe ngay",
      onClick: () => onNavigateTab("dictation"),
    };
  })();

  const hasVocab = allWordsCount > 0;
  const ringCircumference = 2 * Math.PI * 30;
  const ringOffset = ringCircumference * (1 - progressPercent / 100);

  return (
    <div className="space-y-5 pb-20 md:pb-8 animate-fade-up w-full">
      {/* ================= 1. TOP COMMAND ROW (SPOTLIGHT + DAILY RING) ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Personal Action Spotlight (8 cols) */}
        <div className="lg:col-span-8 bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl p-5 md:p-6 shadow-xs flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg">👋</span>
                <h1 className="text-xl md:text-2xl font-black tracking-tight text-[var(--text-primary)]">
                  Chào {stats.name || "bạn"}, hôm nay bứt phá tiếp nhé!
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                Ngôn ngữ: <strong>{langInfo?.name || "Tiếng Anh"}</strong> • Mục tiêu{" "}
                <strong>{stats.dailyGoalMinutes} phút/ngày</strong>
              </p>
            </div>

            {stats.currentLevel && (
              <div className="inline-flex items-center gap-2 bg-[var(--bg-subtle)] border border-[var(--border)] px-3 py-1 rounded-full text-xs font-bold text-[var(--brand-text)]">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                {stats.currentLevel}
              </div>
            )}
          </div>

          {/* Primary Next Best Action Box */}
          <div className="bg-[var(--bg-subtle)] border border-[var(--border)] rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                <Sparkles className="w-3.5 h-3.5" />
                {primaryAction.eyebrow}
              </div>
              <h2 className="text-base md:text-lg font-black text-[var(--text-primary)] leading-snug">
                {primaryAction.title}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">{primaryAction.subtitle}</p>
            </div>

            <button
              type="button"
              onClick={primaryAction.onClick}
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {primaryAction.cta}
            </button>
          </div>

          {/* 4-Skill Quick Launch Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab("courses")}
              className="px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-indigo-500/10 border border-[var(--border)] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <IconBook className="w-4 h-4 text-indigo-500 shrink-0" />
              <span className="text-xs font-bold text-[var(--text-primary)] truncate">Khóa học</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("dictation")}
              className="px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-rose-500/10 border border-[var(--border)] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Headphones className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="text-xs font-bold text-[var(--text-primary)] truncate">Nghe chép</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("speaking")}
              className="px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-emerald-500/10 border border-[var(--border)] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Mic className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-xs font-bold text-[var(--text-primary)] truncate">Luyện nói</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("paths")}
              className="px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-amber-500/10 border border-[var(--border)] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-xs font-bold text-[var(--text-primary)] truncate">Lộ trình</span>
            </button>
          </div>
        </div>

        {/* Right: Daily Goal + Compact Stats (4 cols) */}
        <div className="lg:col-span-4 bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
              Mục tiêu hôm nay
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab("profile")}
              className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Chỉnh mục tiêu
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative w-18 h-18 shrink-0">
              <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
                <circle
                  cx="36"
                  cy="36"
                  r="30"
                  fill="none"
                  stroke="var(--bg-subtle)"
                  strokeWidth="7"
                />
                <circle
                  cx="36"
                  cy="36"
                  r="30"
                  fill="none"
                  stroke="#4f46e5"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-sm font-black text-[var(--text-primary)] tabular-nums">
                {progressPercent}%
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-2xl font-black text-[var(--text-primary)] tabular-nums leading-tight">
                {stats.todayMinutes}{" "}
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  / {stats.dailyGoalMinutes} phút
                </span>
              </div>
              <div className="text-xs font-medium text-[var(--text-secondary)] mt-0.5">
                {progressPercent >= 100
                  ? "Tuyệt vời! Đã hoàn thành chỉ tiêu."
                  : `Còn ${Math.max(0, stats.dailyGoalMinutes - stats.todayMinutes)} phút để đạt mục tiêu`}
              </div>
              <div className="w-full h-1.5 bg-[var(--bg-subtle)] rounded-full overflow-hidden mt-2.5">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-[var(--border)]">
            <div className="bg-[var(--bg-subtle)] rounded-2xl p-2.5 text-center">
              <div className="w-7 h-7 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto mb-1">
                <IconFire className="w-4 h-4" />
              </div>
              <div className="text-base font-black text-[var(--text-primary)] tabular-nums leading-none">
                {stats.streakDays}
              </div>
              <div className="text-[10px] font-bold text-[var(--text-muted)] mt-1">Chuỗi ngày</div>
            </div>

            <div className="bg-[var(--bg-subtle)] rounded-2xl p-2.5 text-center">
              <div className="w-7 h-7 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center mx-auto mb-1">
                <IconCards className="w-4 h-4" />
              </div>
              <div className="text-base font-black text-[var(--text-primary)] tabular-nums leading-none">
                {stats.wordsLearned}
              </div>
              <div className="text-[10px] font-bold text-[var(--text-muted)] mt-1">Từ thuộc</div>
            </div>

            <div className="bg-[var(--bg-subtle)] rounded-2xl p-2.5 text-center">
              <div className="w-7 h-7 rounded-xl bg-yellow-500/15 text-yellow-500 flex items-center justify-center mx-auto mb-1">
                <IconStar className="w-4 h-4" />
              </div>
              <div className="text-base font-black text-[var(--text-primary)] tabular-nums leading-none">
                {stats.xpPoints.toLocaleString()}
              </div>
              <div className="text-[10px] font-bold text-[var(--text-muted)] mt-1">Điểm XP</div>
            </div>
          </div>
        </div>
      </div>

      {/* ================= 2. MAIN DASHBOARD AREAS ================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5 items-stretch">
        {/* LEFT COLUMN: Due Words */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <span className="p-1.5 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-lg">
                <BrainCircuit className="w-4 h-4" />
              </span>
              Từ vựng đến hạn ôn
            </h2>
            {dueWords.length > 0 && (
              <button
                onClick={() => onNavigateTab("vocabulary")}
                className="text-xs font-bold text-[var(--brand)] hover:underline flex items-center cursor-pointer"
              >
                Xem tất cả <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-xs flex flex-col min-h-[150px] flex-1">
            {loadingWidgets ? (
              <div className="p-8 flex justify-center items-center h-full">
                <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-indigo-500" />
              </div>
            ) : dueWords.length > 0 ? (
              <>
                <div className="p-4 border-b border-[var(--border)] bg-[var(--bg-subtle)] flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[var(--text-secondary)]">Cần ôn tập ngay</p>
                    <p className="text-2xl font-black text-[var(--text-primary)]">
                      {dueWords.length}{" "}
                      <span className="text-sm font-bold text-[var(--text-muted)]">từ</span>
                    </p>
                  </div>
                  {overdueWords.length > 0 && (
                    <div className="flex items-center gap-1.5 px-3 py-1 bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 rounded-full text-xs font-bold">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {overdueWords.length} quá hạn
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto">
                  <ul className="divide-y divide-[var(--border)]">
                    {dueWords.slice(0, 5).map((word, i) => (
                      <li
                        key={word.id || i}
                        className="p-3 hover:bg-[var(--bg-subtle)] transition-colors flex items-center justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[var(--text-primary)] text-sm">
                              {word.word}
                            </span>
                            {word.partOfSpeech && (
                              <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] px-1.5 py-0.5 border border-[var(--border)] rounded">
                                {word.partOfSpeech}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate max-w-[200px]">
                            {(
                              word as MyVocabularyWord & {
                                translation?: string;
                                vietnameseMeaning?: string;
                              }
                            ).translation ||
                              word.meaning ||
                              (
                                word as MyVocabularyWord & {
                                  translation?: string;
                                  vietnameseMeaning?: string;
                                }
                              ).vietnameseMeaning ||
                              "Từ vựng"}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-1 rounded-md ${
                            new Date(word.nextReviewAt!).getTime() <
                            new Date().getTime() - 86400000
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                          }`}
                        >
                          {new Date(word.nextReviewAt!).getTime() <
                          new Date().getTime() - 86400000
                            ? "Quá hạn"
                            : "Hôm nay"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 border-t border-[var(--border)] bg-[var(--bg-card)]">
                  <button
                    onClick={handleStudyDueWords}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" /> Ôn ngay
                  </button>
                </div>
              </>
            ) : hasVocab ? (
              <div className="p-6 flex flex-col items-center justify-center h-full flex-1 text-center space-y-3">
                <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-500 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text-primary)] text-base">
                    {newWordsCount > 0 ? "Chưa có từ nào đến hạn" : "Đã hoàn thành ôn tập!"}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-[260px]">
                    {newWordsCount > 0
                      ? `Bạn còn ${newWordsCount} từ mới chưa học lần nào.`
                      : "Bạn đã ôn hết từ vựng đến hạn. Tiếp tục thêm từ mới để mở rộng vốn từ."}
                  </p>
                </div>
                {futureWords.length > 0 && (
                  <div className="px-3 py-1.5 bg-[var(--bg-subtle)] rounded-lg text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Từ tiếp theo:{" "}
                    {formatDistanceToNow(new Date(futureWords[0].nextReviewAt!), {
                      addSuffix: true,
                      locale: vi,
                    })}
                  </div>
                )}
                <button
                  onClick={() => onNavigateTab(newWordsCount > 0 ? "srs" : "vocabulary")}
                  className="px-4 py-2 border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--border)] font-bold rounded-xl text-xs text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  {newWordsCount > 0 ? "Học từ mới" : "Thêm từ mới"}
                </button>
              </div>
            ) : (
              <div className="p-6 flex flex-col items-center justify-center h-full flex-1 text-center space-y-3">
                <div className="w-12 h-12 bg-indigo-500/10 text-indigo-500 rounded-2xl flex items-center justify-center">
                  <IconCards className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text-primary)] text-base">
                    Bắt đầu kho từ vựng {langInfo?.name || "của bạn"}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-[270px]">
                    Thêm 5–10 từ đầu tiên để hệ thống SRS nhắc bạn ôn tập đúng lúc trước khi quên.
                  </p>
                </div>
                <button
                  onClick={() => onNavigateTab("vocabulary")}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-colors shadow-xs cursor-pointer"
                >
                  Tạo bộ từ đầu tiên
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: In-Progress & Next Lesson */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <span className="p-1.5 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-lg">
                <Clock className="w-4 h-4" />
              </span>
              Đang học dở & Kế tiếp
            </h2>
          </div>

          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-xs flex flex-col min-h-[150px] flex-1">
            {loadingWidgets ? (
              <div className="p-8 flex justify-center items-center h-full flex-1">
                <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-amber-500" />
              </div>
            ) : incompleteSessions.length > 0 ? (
              <ul className="divide-y divide-[var(--border)] flex-1">
                {incompleteSessions.slice(0, 4).map((session) => {
                  const modeText =
                    session.mode === "flashcard"
                      ? "Thẻ từ"
                      : session.mode === "quiz"
                        ? "Trắc nghiệm"
                        : session.mode === "typing"
                          ? "Gõ từ"
                          : session.mode === "dictation"
                            ? "Nghe chép"
                            : "Hỗn hợp";
                  return (
                    <li
                      key={session.id}
                      className="p-4 hover:bg-[var(--bg-subtle)] transition-colors group"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex gap-3">
                          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 flex shrink-0 items-center justify-center text-indigo-500">
                            <IconCards className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-bold text-sm text-[var(--text-primary)] leading-tight mb-1">
                              Phiên ôn tập
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                              <span className="px-1.5 py-0.5 bg-[var(--bg-subtle)] border border-[var(--border)] rounded text-[var(--text-muted)]">
                                {modeText}
                              </span>
                              <span>•</span>
                              <span>
                                {session.currentIndex} / {session.deck?.length || "?"} từ
                              </span>
                            </div>
                            <p className="text-[10px] text-[var(--text-muted)] mt-1.5 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Lần cuối:{" "}
                              {formatDistanceToNow(new Date(session.updatedAt), {
                                addSuffix: true,
                                locale: vi,
                              })}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleResumeSession(session.id)}
                          className="px-3 py-1.5 bg-[var(--bg-card)] border border-[var(--border)] group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600 rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                        >
                          Tiếp tục <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="mt-3 w-full h-1 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full"
                          style={{
                            width: `${session.deck?.length ? (session.currentIndex / session.deck.length) * 100 : 0}%`,
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="p-6 flex flex-col items-center justify-center h-full flex-1 text-center space-y-3">
                <div className="w-12 h-12 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center">
                  <IconBook className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text-primary)] text-base">
                    Sẵn sàng cho bài học mới
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-[270px]">
                    Chọn một bài học trong khóa học hoặc luyện nghe chép để ghi nhận tiến độ hôm nay.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    onClick={() => onNavigateTab("courses")}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-colors shadow-xs cursor-pointer"
                  >
                    Vào khóa học
                  </button>
                  <button
                    onClick={() => onNavigateTab("todos")}
                    className="px-4 py-2 bg-[var(--bg-subtle)] hover:bg-[var(--bg-muted)] border border-[var(--border)] text-[var(--text-primary)] font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    Xem kế hoạch
                  </button>
                </div>
              </div>
            )}

            {incompleteSessions.length === 0 && nextPathItem && (
              <div className="border-t border-[var(--border)]">
                <div
                  className="p-4 bg-indigo-50/50 dark:bg-indigo-900/10 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors flex items-center justify-between cursor-pointer"
                  onClick={() => onNavigateTab("paths")}
                >
                  <div className="flex gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                      <IconBook className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-0.5">
                        Lộ trình bài tiếp theo
                      </div>
                      <h3 className="font-bold text-[var(--text-primary)] text-sm line-clamp-1">
                        {nextPathItem.item.title}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {nextPathItem.sectionTitle}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[var(--text-muted)]" />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
