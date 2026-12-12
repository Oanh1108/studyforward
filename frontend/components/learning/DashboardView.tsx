"use client";

import { isDue, isNew } from "@/lib/vocabulary/srs";

import React, { useState, useEffect } from "react";
import { UserStats, Lesson } from "./types";
import { IconFire, IconStar, IconCards, IconBook } from "./icons";
import { ArrowRight, ChevronRight, Headphones, MessagesSquare, Mic, Compass, Palette, Plus, Sparkles, Users, Volume2, VolumeX } from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { getLanguageInfo } from "@/lib/languages";
import { learningPathsApi, LearningPath, LearningPathItem } from "@/lib/learningPathsApi";
import { myVocabApi, MyVocabularyWord, StudySessionRecord } from "@/lib/myVocabApi";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";
import { holidayStatusText, updateAdminSiteTheme } from "@/lib/holidayThemes2027";
import { Sparks, TetLuck } from "./tet/TetDecor";
import { HolidayHeroArt, HolidayStudySpotlight } from "./tet/HolidayArt";
import { useCountUp } from "./tet/useCountUp";
import { RankCard } from "./leaderboard/RankCard";
import { useTetMusicContext } from "./tet/useTetMusic";
import { pathItemLabel, pathItemTarget, rememberPathTarget } from "@/lib/learningPathItem";

interface DashboardViewProps {
  stats: UserStats;
  nextLesson?: Lesson | null;
  onStartLesson: (lesson: Lesson) => void;
  onNavigateTab: (
    tab: "courses" | "vocabulary" | "speaking" | "communication" | "profile" | "paths" | "dictation" | "todos" | "srs" | "admin" | "community",
  ) => void;
  onOpenVocabStudy?: (resume?: boolean, folderId?: number | null, sessionId?: string) => void;
}

export function DashboardView({
  stats,
  onNavigateTab,
  onOpenVocabStudy,
}: DashboardViewProps) {
  const { currentLanguage, isAdmin } = useAuth();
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

  const toggleHolidayTheme = (enable: boolean) => {
    void updateAdminSiteTheme({ mode: enable ? "auto" : "default" }).catch(() => {});
  };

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

  const streak = useCountUp(stats.streakDays);
  const learned = useCountUp(stats.wordsLearned);
  const xp = useCountUp(stats.xpPoints);

  /** Opens a step of the learning path where it is done, not just the list of steps. */
  const openPathItem = (item: LearningPathItem) => {
    const target = pathItemTarget(item);
    if ("url" in target) window.open(target.url, "_blank", "noopener,noreferrer");
    else {
      rememberPathTarget(target);
      onNavigateTab(target.tab);
    }
  };

  const progressPercent =
    stats.dailyGoalMinutes > 0
      ? Math.min(100, Math.round((stats.todayMinutes / stats.dailyGoalMinutes) * 100))
      : 0;

  const handleResumeSession = (sessionId: string) => {
    if (onOpenVocabStudy) onOpenVocabStudy(true, null, sessionId);
  };

  const handleStudyDueWords = () => onNavigateTab("srs");

  const modeName = (mode: string) =>
    ({ flashcard: "Thẻ từ", quiz: "Trắc nghiệm", typing: "Gõ từ", dictation: "Nghe chép" })[mode] ?? "Hỗn hợp";
  const ago = (date: string) => formatDistanceToNow(new Date(date), { addSuffix: true, locale: vi });

  type Action = {
    kind: "session" | "due" | "path" | "start" | "choose" | "practise";
    eyebrow: string;
    title: string;
    facts?: [string, string][];
    cta: string;
    onClick: () => void;
  };

  /** The one thing to do next. Only one is offered, so there is only one filled button on the page. */
  const action: Action = (() => {
    const session = incompleteSessions[0];
    if (session) {
      return {
        kind: "session",
        eyebrow: "Phiên ôn tập đang dở",
        title: "Học tiếp phiên từ vựng của bạn",
        facts: [
          ["Đã làm", `${session.currentIndex}/${session.deck?.length ?? "?"} từ`],
          ["Lần cuối", ago(session.updatedAt)],
        ],
        cta: "Tiếp tục ôn tập",
        onClick: () => handleResumeSession(session.id),
      };
    }
    if (dueWords.length > 0) {
      return {
        kind: "due",
        eyebrow: "Đến hạn ghi nhớ",
        title: `${dueWords.length} từ vựng đang chờ bạn ôn lại`,
        facts: overdueWords.length > 0 ? [["Quá hạn", `${overdueWords.length} từ`]] : undefined,
        cta: "Ôn tập ngay",
        onClick: handleStudyDueWords,
      };
    }
    if (nextPathItem) {
      return {
        kind: "path",
        eyebrow: "Bài học tiếp theo",
        title: nextPathItem.item.title,
        cta: pathItemLabel(nextPathItem.item),
        onClick: () => openPathItem(nextPathItem.item),
      };
    }
    if (allWordsCount === 0) {
      return {
        kind: "start",
        eyebrow: "Khởi động hôm nay",
        title: "Làm bài nghe chép đầu tiên",
        cta: "Luyện nghe ngay",
        onClick: () => onNavigateTab("dictation"),
      };
    }
    if (!activePath) {
      return {
        kind: "choose",
        eyebrow: "Định hướng học tập",
        title: "Chọn lộ trình hợp với mục tiêu của bạn",
        cta: "Xem lộ trình",
        onClick: () => onNavigateTab("paths"),
      };
    }
    return {
      kind: "practise",
      eyebrow: "Thực hành phản xạ",
      title: "Luyện nghe chép chính tả",
      cta: "Luyện nghe ngay",
      onClick: () => onNavigateTab("dictation"),
    };
  })();

  const card = "rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow-sm)]";
  const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]";
  const link = `cursor-pointer rounded text-xs font-bold text-[var(--brand-text)] hover:underline ${focus}`;
  const softButton = `cursor-pointer rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-bold text-[var(--brand-text)] hover:bg-[var(--bg-muted)] ${focus}`;

  const SHORTCUTS = [
    { tab: "courses", name: "Video", hint: "Bài giảng & chữa đề", Icon: IconBook, festive: ["border-t-red-500", "bg-red-500/12 text-red-600 dark:text-red-300"] },
    { tab: "dictation", name: "Nghe chép", hint: "Chép & Shadowing", Icon: Headphones, festive: ["border-t-amber-500", "bg-amber-500/15 text-amber-700 dark:text-amber-300"] },
    { tab: "speaking", name: "Luyện nói", hint: "Phát âm cùng AI", Icon: Mic, festive: ["border-t-emerald-500", "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"] },
    { tab: "communication", name: "Giao tiếp", hint: "Phản xạ hội thoại", Icon: MessagesSquare, festive: ["border-t-orange-500", "bg-orange-500/12 text-orange-600 dark:text-orange-300"] },
    { tab: "vocabulary", name: "Từ vựng", hint: "Thư mục & Ôn tập", Icon: IconCards, festive: ["border-t-sky-500", "bg-sky-500/12 text-sky-600 dark:text-sky-300"] },
    { tab: "community", name: "Phòng học chung", hint: "Học cùng các bạn", Icon: Users, festive: ["border-t-violet-500", "bg-violet-500/12 text-violet-600 dark:text-violet-300"] },
  ] as const;

  const tetMusic = useTetMusicContext();
  const activeHoliday = tetMusic?.activeHoliday ?? null;
  const isTet = activeHoliday?.id === "tet_2027";
  const tet = activeHoliday;
  const hero = activeHoliday
    ? {
        card: `relative overflow-hidden xl:min-h-72 rounded-3xl border border-white/25 bg-gradient-to-br from-[var(--hero-a)] via-[var(--hero-b)] to-[var(--hero-c)] p-5 text-white md:px-6 shadow-lg shadow-black/15`,
        title: "text-white",
        soft: "text-white/85",
        eyebrow: "text-[var(--band-ink)]",
        tag: "bg-white/10 text-[var(--band-ink)]",
        button: `bg-[var(--cta)] text-[var(--on-cta)] shadow-lg shadow-black/25 hover:brightness-105 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`,
        pulse: "bg-white/15",
      }
    : {
        card: `relative overflow-hidden rounded-3xl border border-[var(--brand)]/20 bg-gradient-to-br from-[var(--bg-card)] via-[var(--bg-card)] to-[var(--brand-light)]/55 p-6 shadow-[var(--shadow-sm)]`,
        title: "text-[var(--text-primary)]",
        soft: "text-[var(--text-secondary)]",
        eyebrow: "text-[var(--brand-text)]",
        tag: "bg-[var(--bg-subtle)] text-[var(--brand-text)]",
        button: `btn-primary ${focus}`,
        pulse: "bg-[var(--bg-muted)]",
      };

  const ACHIEVEMENTS = [
    { name: "Chuỗi ngày học", value: `${streak} ngày`, Icon: IconFire, tone: "text-amber-600 dark:text-amber-400", badge: "bg-amber-500/12" },
    { name: "Từ đã thuộc", value: `${learned} từ`, Icon: IconCards, tone: "text-[var(--brand-text)]", badge: "bg-[var(--brand-light)]" },
    { name: "Điểm kinh nghiệm", value: `${xp.toLocaleString()} XP`, Icon: IconStar, tone: "text-yellow-600 dark:text-yellow-400", badge: "bg-yellow-500/12" },
  ];

  // further down the page: what else is waiting, apart from the main action
  const others = incompleteSessions.slice(1, 2); // one is enough: the page should fit the screen
  const pathAfter = action.kind !== "path" ? nextPathItem : null;
  const row = `flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-2 text-left hover:bg-[var(--bg-subtle)] ${focus}`;

  return (
    <>
    <div className="relative z-10 w-full animate-fade-up pb-20 md:pb-0">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-5">
        <div className="min-w-0 space-y-3">
          <section aria-label="Việc tiếp theo" className={hero.card}>
            {isTet ? (
              <div aria-hidden="true" className="pointer-events-none">
                <img src="/tet/hero.svg" alt="" width={525} height={288} className="absolute right-0 top-0 hidden xl:block" />
                <img src="/tet/firecrackers.svg" alt="" width={120} height={120} className="absolute right-[21.5rem] -top-2 hidden xl:block" />
                <img src="/tet/goat.svg" alt="" width={150} height={150} className="absolute right-1 top-1 h-20 w-20 motion-safe:animate-[tet-bob_3.4s_ease-in-out_infinite] xl:bottom-1 xl:right-[15.5rem] xl:top-auto xl:h-36 xl:w-36" />
              </div>
            ) : activeHoliday ? (
              <HolidayHeroArt holiday={activeHoliday} />
            ) : null}
            {activeHoliday && (isAdmin || (tetMusic?.hasMusic && tetMusic.siteTheme.musicEnabled)) && (
              <div className="relative z-10 mb-2 flex flex-wrap items-center justify-end gap-1.5 xl:absolute xl:right-5 xl:top-4 xl:mb-0">
                {tetMusic && tetMusic.siteTheme.musicEnabled && tetMusic.hasMusic && (
                  <button
                    type="button"
                    onClick={tetMusic.toggle}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-300/95 text-red-900 shadow-sm backdrop-blur-xs transition-colors hover:bg-amber-200 cursor-pointer"
                    aria-label={tetMusic.enabled ? "Tắt nhạc" : "Bật nhạc"}
                    title={tetMusic.enabled ? `Đang chọn: ${tetMusic.track?.title ?? ''} (bấm để tắt)` : "Bật nhạc nền từ YouTube"}
                  >
                    {tetMusic.enabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                  </button>
                )}
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          window.sessionStorage.setItem("sf:admin-tab", "themes");
                        } catch {}
                        onNavigateTab("admin");
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/25 text-amber-50 backdrop-blur-xs transition-colors hover:bg-black/40 cursor-pointer"
                      aria-label="Chủ đề 2027"
                      title="Mở bộ quản lý chủ đề lễ hội 2027"
                    >
                      <Palette className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleHolidayTheme(false)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/25 text-amber-50 backdrop-blur-xs transition-colors hover:bg-black/40 cursor-pointer"
                      aria-label="Tắt lễ hội"
                      title="Chuyển về giao diện mặc định"
                    >
                      <Sparkles className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            )}
            <div className={isTet ? "relative xl:mr-[23rem] 2xl:mr-[27rem]" : activeHoliday ? "relative xl:mr-[22rem] 2xl:mr-[24rem]" : undefined}>
              {activeHoliday ? (
                <div className="mb-3 border-b border-white/15 pb-3 pr-20 xl:pr-0">
                  <h1 className="text-xl font-extrabold tracking-tight">Chào {stats.name || "bạn"}</h1>
                  <p className="tet-shine mt-0.5 w-fit text-sm font-extrabold">
                    ✦ {holidayStatusText(activeHoliday, new Date(), tetMusic?.siteTheme.customGreeting)}
                  </p>
                </div>
              ) : (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
                  <div>
                    <h1 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">Chào {stats.name || "bạn"}</h1>
                    <p className="text-xs font-semibold text-[var(--text-muted)]">
                      {[stats.currentLevel, langInfo?.name || "Tiếng Anh"].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            window.sessionStorage.setItem("sf:admin-tab", "themes");
                          } catch {}
                          onNavigateTab("admin");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--bg-muted)] cursor-pointer"
                      >
                        <Palette className="h-3.5 w-3.5" /> Chọn chủ đề lễ hội 2027
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleHolidayTheme(true)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-red-500/25 bg-red-500/10 px-3 py-1 text-xs font-bold text-red-700 transition-colors hover:bg-red-500/15 dark:text-red-300 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" /> Bật theo mùa
                      </button>
                    </div>
                  )}
                </div>
              )}
              {loadingWidgets ? (
                <div aria-busy="true" aria-label="Đang tải" className="animate-pulse space-y-4">
                  <div className={`h-3 w-32 rounded ${hero.pulse}`} />
                  <div className={`h-7 w-2/3 rounded ${hero.pulse}`} />
                  <div className={`h-4 w-1/2 rounded ${hero.pulse}`} />
                  <div className={`h-11 w-44 rounded-xl ${hero.pulse}`} />
                </div>
              ) : (
                <>
                  <div className={`flex flex-wrap items-center gap-2 ${tet ? "" : "justify-between"}`}>
                    <p className={`text-xs font-extrabold uppercase tracking-wider ${hero.eyebrow}`}>{action.eyebrow}</p>
                    {action.facts?.map(([name, value]) => (
                      <p key={name} className={`text-xs ${hero.soft}`}>
                        {name}: <strong className={hero.title}>{value}</strong>
                      </p>
                    ))}
                  </div>
                  <h2 className={`mt-3 text-2xl font-extrabold leading-snug tracking-tight md:text-[1.75rem] ${hero.title}`}>{action.title}</h2>
                  <div className="mt-4">
                    <Sparks className="w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={action.onClick}
                        className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold sm:w-auto ${hero.button}`}
                      >
                        {action.cta} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </Sparks>
                  </div>
                </>
              )}
            </div>
          </section>

          {!loadingWidgets && (others.length > 0 || pathAfter) && (
            <section aria-label="Cũng đang chờ bạn" className={`${card} grid divide-y divide-[var(--border)] overflow-hidden ${others.length && pathAfter ? "sm:grid-cols-2 sm:divide-x sm:divide-y-0" : ""}`}>
              {others.map((session) => (
                <button key={session.id} type="button" onClick={() => handleResumeSession(session.id)} className={row}>
                  <span className="min-w-0 truncate text-sm text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">Phiên {modeName(session.mode).toLowerCase()}</strong> · {session.currentIndex}/{session.deck?.length ?? "?"} từ · {ago(session.updatedAt)}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                </button>
              ))}
              {pathAfter && (
                <button type="button" onClick={() => openPathItem(pathAfter.item)} className={row}>
                  <span className="min-w-0 truncate text-sm text-[var(--text-secondary)]">
                    Bài tiếp theo trong lộ trình: <strong className="text-[var(--text-primary)]">{pathAfter.item.title}</strong>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                </button>
              )}
            </section>
          )}

          <section aria-labelledby="shortcuts-title">
            <h2 id="shortcuts-title" className="sr-only">Lối tắt học tập</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {SHORTCUTS.map(({ tab, name, hint, Icon, festive }) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onNavigateTab(tab)}
                  onMouseMove={(e) => {
                    const box = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty("--mx", `${e.clientX - box.left}px`);
                    e.currentTarget.style.setProperty("--my", `${e.clientY - box.top}px`);
                  }}
                  className={`group relative overflow-hidden ${card} flex cursor-pointer items-center gap-3 p-3.5 text-left transition-all hover:shadow-[var(--shadow-md)] motion-safe:hover:-translate-y-1 ${isTet ? `border-t-4 ${festive[0]}` : activeHoliday ? "border-t-4 border-t-[var(--brand)] hover:border-[var(--brand)]" : "hover:border-[var(--brand)]/50"} ${focus}`}>
                  <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(160px_circle_at_var(--mx,50%)_var(--my,50%),rgba(251,191,36,0.22),transparent_70%)] opacity-0 transition-opacity group-hover:opacity-100" />
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${isTet ? festive[1] : "bg-[var(--brand-light)] text-[var(--brand-text)]"}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-[var(--text-primary)]">{name}</span>
                    <span className="block truncate text-[11px] text-[var(--text-muted)]">{hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          {isTet ? <TetLuck /> : activeHoliday ? <HolidayStudySpotlight holiday={activeHoliday} onOpenVocab={() => onNavigateTab("vocabulary")} /> : null}
        </div>

        <aside className="space-y-3">
          <RankCard />
          <section aria-labelledby="goal-title" className={`${card} p-4`}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="goal-title" className="text-sm font-extrabold text-[var(--text-primary)]">Mục tiêu hôm nay</h2>
              <button type="button" onClick={() => onNavigateTab("profile")} className={link}>Chỉnh mục tiêu</button>
            </div>
            <div className="mt-3 flex items-center gap-3.5">
              {/* Circular SVG progress ring */}
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center" aria-hidden="true">
                <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56">
                  <circle cx="28" cy="28" r="22" fill="none" stroke="var(--bg-subtle)" strokeWidth="6" />
                  <circle
                    cx="28"
                    cy="28"
                    r="22"
                    fill="none"
                    stroke={progressPercent >= 100 ? "#10b981" : "var(--brand)"}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 22}
                    strokeDashoffset={2 * Math.PI * 22 * (1 - progressPercent / 100)}
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                  {progressPercent}%
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-1.5 tabular-nums">
                  <p className="text-xl font-extrabold leading-none text-[var(--text-primary)]">
                    {stats.todayMinutes} <span className="text-xs font-semibold text-[var(--text-muted)]">/ {stats.dailyGoalMinutes} phút</span>
                  </p>
                  {progressPercent >= 100 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      ✓ Đạt
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {progressPercent >= 100 ? "Tuyệt vời! Đã hoàn thành chỉ tiêu." : `Còn ${Math.max(0, stats.dailyGoalMinutes - stats.todayMinutes)} phút nữa hôm nay.`}
                </p>
              </div>
            </div>
          </section>

          <section aria-labelledby="achievements-title" className={`${card} p-4`}>
            <h2 id="achievements-title" className="text-sm font-extrabold text-[var(--text-primary)]">Thành tích của bạn</h2>
            <dl className="mt-2.5 space-y-2">
              {ACHIEVEMENTS.map(({ name, value, Icon, tone, badge }) => (
                <div key={name} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-subtle)]/70 px-3 py-2 text-sm">
                  <dt className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text-secondary)]">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${badge}`}>
                      <Icon className={`h-3.5 w-3.5 ${tone}`} />
                    </span>
                    {name}
                  </dt>
                  <dd className="font-extrabold tabular-nums text-[var(--text-primary)]">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="due-title" className={`${card} p-4`}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="due-title" className="text-sm font-extrabold text-[var(--text-primary)]">Từ vựng cần ôn</h2>
              {!loadingWidgets && (
                <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                  {dueWords.length} cần ôn
                </span>
              )}
            </div>

            {loadingWidgets ? (
              <div aria-busy="true" className="mt-3 h-10 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
            ) : dueWords.length > 0 ? (
              <>
                <ul className="mt-1 divide-y divide-[var(--border)]">
                  {dueWords.slice(0, 3).map((word) => (
                    <li key={word.id} className="flex items-baseline justify-between gap-3 py-1.5">
                      <span className="shrink-0 text-sm font-bold text-[var(--text-primary)]">{word.word}</span>
                      <span className="min-w-0 truncate text-xs text-[var(--text-secondary)]">{word.meaning}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-center justify-between gap-2">
                  {/* when reviewing is the main action, its button is already on the left */}
                  {action.kind !== "due" ? <button type="button" onClick={handleStudyDueWords} className={softButton}>Ôn ngay</button> : <span />}
                  <button type="button" onClick={() => onNavigateTab("vocabulary")} className={link}>Xem tất cả</button>
                </div>
              </>
            ) : (
              <div className="mt-3 flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--brand-text)]" aria-hidden="true">
                  <Plus className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium leading-5 text-[var(--text-primary)]/85">
                    {allWordsCount === 0
                      ? "Sổ từ đang trống. Thêm vài từ đầu tiên để được nhắc ôn đúng lúc."
                      : newWordsCount > 0
                        ? `Chưa có từ đến hạn. Bạn còn ${newWordsCount} từ mới chưa học.`
                        : `Đã ôn xong!${futureWords.length > 0 ? ` Từ tiếp theo đến hạn ${ago(futureWords[0].nextReviewAt!)}.` : ""}`}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab(newWordsCount > 0 ? "srs" : "vocabulary")}
                    className={`mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-[var(--brand)]/25 bg-[var(--brand-light)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand)] hover:text-[var(--text-inverse)] cursor-pointer ${focus}`}
                  >
                    {newWordsCount > 0 ? "Học từ mới" : "Thêm từ"}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
    </>
  );
}
