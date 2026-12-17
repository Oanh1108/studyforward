"use client";

import { isDue, isNew } from "@/lib/vocabulary/srs";

import React, { useState, useEffect } from "react";
import { UserStats, Lesson } from "./types";
import { IconFire, IconStar, IconCards, IconBook } from "./icons";
import { ArrowRight, Headphones, MessagesSquare, Mic, Palette, Plus, Sparkles, Users, Volume2, VolumeX } from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { getLanguageInfo } from "@/lib/languages";
import { learningPathsApi, LearningPath, LearningPathItem } from "@/lib/learningPathsApi";
import { myVocabApi, MyVocabularyWord } from "@/lib/myVocabApi";
import { savedProgress, vocabSessionKey } from "@/lib/vocabulary/savedSession";
import { formatDistanceToNow } from "date-fns";
import { vi, ko, ja, zhCN, th } from "date-fns/locale";
import { useT } from "@/lib/i18n/useT";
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
  const { user, currentLanguage, isAdmin } = useAuth();
  const langInfo = getLanguageInfo(currentLanguage);
  const t = useT();

  const [activePath, setActivePath] = useState<LearningPath | null>(null);
  const [nextPathItem, setNextPathItem] = useState<{
    item: LearningPathItem;
    sectionTitle: string;
  } | null>(null);
  const [loadingWidgets, setLoadingWidgets] = useState(true);

  const [dueWords, setDueWords] = useState<MyVocabularyWord[]>([]);
  const [newWordsCount, setNewWordsCount] = useState(0);
  const [futureWords, setFutureWords] = useState<MyVocabularyWord[]>([]);
  const [allWordsCount, setAllWordsCount] = useState(0);
  const [unfinished, setUnfinished] = useState<ReturnType<typeof savedProgress>>(null);

  const toggleHolidayTheme = (enable: boolean) => {
    void updateAdminSiteTheme({ mode: enable ? "auto" : "default" }).catch(() => {});
  };

  useEffect(() => {
    let isMounted = true;

    const loadDashboardData = async () => {
      try {
        const [paths, wordsData] = await Promise.all([
          learningPathsApi.getMyPaths(),
          myVocabApi.getMyWords({ language: currentLanguage }),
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
        const future = words
          .filter((w) => !isNew(w) && !isDue(w, now) && w.nextReviewAt)
          .sort((a, b) => new Date(a.nextReviewAt!).getTime() - new Date(b.nextReviewAt!).getTime());
        setNewWordsCount(words.filter(isNew).length);

        setDueWords(due);
        setFutureWords(future);
        setUnfinished(savedProgress(localStorage.getItem(vocabSessionKey(user, currentLanguage)), currentLanguage));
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
  }, [currentLanguage, user]);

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

  const handleResume = () => {
    if (onOpenVocabStudy) onOpenVocabStudy(true);
  };

  const handleStudyDueWords = () => onNavigateTab("srs");
  const english = currentLanguage === "en";

  const ago = (date: string) => formatDistanceToNow(new Date(date), { addSuffix: true, locale: { en: vi, ko, ja, zh: zhCN, th }[currentLanguage] });

  type Action = {
    kind: "session" | "due" | "path" | "start" | "choose" | "practise";
    title: string;
    cta: string;
    onClick: () => void;
  };

  /** The one thing to do next. Only one is offered, so there is only one filled button on the page. */
  const action: Action = (() => {
    if (unfinished) {
      return {
        kind: "session",
        title: t('Học tiếp phiên từ vựng của bạn'),
        cta: t('Tiếp tục ôn tập'),
        onClick: handleResume,
      };
    }
    if (dueWords.length > 0) {
      return {
        kind: "due",
        title: t('{n} từ vựng đang chờ bạn ôn lại', { n: dueWords.length }),
        cta: t('Ôn tập ngay'),
        onClick: handleStudyDueWords,
      };
    }
    if (english && nextPathItem) {
      return {
        kind: "path",
        title: nextPathItem.item.title,
        cta: pathItemLabel(nextPathItem.item),
        onClick: () => openPathItem(nextPathItem.item),
      };
    }
    // other courses have no dictation or learning paths: words first, then speaking
    if (!english) {
      return allWordsCount === 0
        ? { kind: "start", title: t('Thêm những từ {lang} đầu tiên', { lang: langInfo.nativeName }), cta: t('Thêm từ'), onClick: () => onNavigateTab("vocabulary") }
        : { kind: "practise", title: t('Luyện nói {lang}', { lang: langInfo.nativeName }), cta: t('Luyện nói ngay'), onClick: () => onNavigateTab("speaking") };
    }
    if (allWordsCount === 0) {
      return {
        kind: "start",
        title: t('Làm bài nghe chép đầu tiên'),
        cta: t('Luyện nghe ngay'),
        onClick: () => onNavigateTab("dictation"),
      };
    }
    if (!activePath) {
      return {
        kind: "choose",
        title: t('Chọn lộ trình hợp với mục tiêu của bạn'),
        cta: t('Xem lộ trình'),
        onClick: () => onNavigateTab("paths"),
      };
    }
    return {
      kind: "practise",
      title: t('Luyện nghe chép chính tả'),
      cta: t('Luyện nghe ngay'),
      onClick: () => onNavigateTab("dictation"),
    };
  })();

  const card = "rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow-sm)]";
  const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]";
  const link = `cursor-pointer rounded text-xs font-bold text-[var(--brand-text)] hover:underline ${focus}`;
  const softButton = `cursor-pointer rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-bold text-[var(--brand-text)] hover:bg-[var(--bg-muted)] ${focus}`;

  const SHORTCUTS = [
    { tab: "courses", name: t('Video'), hint: t('Bài giảng & chữa đề'), Icon: IconBook, festive: ["border-t-red-500", "bg-red-500/12 text-red-600 dark:text-red-300"] },
    { tab: "dictation", name: t('Nghe chép'), hint: t('Chép & Shadowing'), Icon: Headphones, festive: ["border-t-amber-500", "bg-amber-500/15 text-amber-700 dark:text-amber-300"] },
    { tab: "speaking", name: t('Luyện nói'), hint: t('Phát âm cùng AI'), Icon: Mic, festive: ["border-t-emerald-500", "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"] },
    { tab: "communication", name: t('Giao tiếp'), hint: t('Phản xạ hội thoại'), Icon: MessagesSquare, festive: ["border-t-orange-500", "bg-orange-500/12 text-orange-600 dark:text-orange-300"] },
    { tab: "vocabulary", name: t('Từ vựng'), hint: t('Thư mục & Ôn tập'), Icon: IconCards, festive: ["border-t-sky-500", "bg-sky-500/12 text-sky-600 dark:text-sky-300"] },
    { tab: "community", name: t('Phòng học chung'), hint: t('Học cùng các bạn'), Icon: Users, festive: ["border-t-violet-500", "bg-violet-500/12 text-violet-600 dark:text-violet-300"] },
  ] as const;

  const tetMusic = useTetMusicContext();
  const activeHoliday = tetMusic?.activeHoliday ?? null;
  const isTet = activeHoliday?.id === "tet_2027";
  const hero = activeHoliday
    ? {
        card: `relative overflow-hidden xl:min-h-[204px] xl:flex xl:flex-col xl:justify-center rounded-3xl border border-white/25 bg-gradient-to-br from-[var(--hero-a)] via-[var(--hero-b)] to-[var(--hero-c)] p-4 text-white md:px-6 md:py-4 shadow-lg shadow-black/15`,
        title: "text-white",
        button: `bg-[var(--cta)] text-[var(--on-cta)] shadow-lg shadow-black/25 hover:brightness-105 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`,
        pulse: "bg-white/15",
      }
    : {
        card: `relative overflow-hidden rounded-3xl border border-[var(--brand)]/20 bg-gradient-to-br from-[var(--bg-card)] via-[var(--bg-card)] to-[var(--brand-light)]/55 p-4 md:px-6 md:py-4 shadow-[var(--shadow-sm)]`,
        title: "text-[var(--text-primary)]",
        button: `btn-primary ${focus}`,
        pulse: "bg-[var(--bg-muted)]",
      };

  const ACHIEVEMENTS = [
    { name: t('Chuỗi ngày học'), value: t('{n} ngày', { n: streak }), Icon: IconFire, tone: "text-amber-600 dark:text-amber-400", badge: "bg-amber-500/12" },
    { name: t('Từ đã thuộc'), value: t('{n} từ', { n: learned }), Icon: IconCards, tone: "text-[var(--brand-text)]", badge: "bg-[var(--brand-light)]" },
    { name: t('Điểm kinh nghiệm'), value: `${xp.toLocaleString()} XP`, Icon: IconStar, tone: "text-yellow-600 dark:text-yellow-400", badge: "bg-yellow-500/12" },
  ];

  return (
    <>
    <div className="relative z-10 w-full animate-fade-up pb-20 md:pb-0">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-5">
        <div className="min-w-0 space-y-3">
          <section aria-label={t('Việc tiếp theo')} className={hero.card}>
            {isTet ? (
              <div aria-hidden="true" className="pointer-events-none">
                <img src="/tet/hero.svg" alt="" width={525} height={288} className="absolute right-0 top-0 hidden xl:block xl:h-full xl:w-auto" />
                <img src="/tet/firecrackers.svg" alt="" width={120} height={120} className="absolute right-[16.5rem] -top-1 hidden h-24 w-24 xl:block" />
                <img src="/tet/goat.svg" alt="" width={150} height={150} className="absolute right-1 top-1 h-20 w-20 motion-safe:animate-[tet-bob_3.4s_ease-in-out_infinite] xl:bottom-1 xl:right-[11.5rem] xl:top-auto xl:h-28 xl:w-28" />
              </div>
            ) : activeHoliday ? (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 xl:[&>div]:w-[21rem] [&>div>svg]:h-full [&>div>svg]:w-auto">
                <HolidayHeroArt holiday={activeHoliday} />
              </div>
            ) : null}
            {activeHoliday && (isAdmin || (tetMusic?.hasMusic && tetMusic.siteTheme.musicEnabled)) && (
              <div className="relative z-10 mb-2 flex flex-wrap items-center justify-end gap-1.5 xl:absolute xl:right-5 xl:top-4 xl:mb-0">
                {tetMusic && tetMusic.siteTheme.musicEnabled && tetMusic.hasMusic && (
                  <button
                    type="button"
                    onClick={tetMusic.toggle}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-300/95 text-red-900 shadow-sm backdrop-blur-xs transition-colors hover:bg-amber-200 cursor-pointer"
                    aria-label={tetMusic.enabled ? t('Tắt nhạc') : t('Bật nhạc')}
                    title={tetMusic.enabled ? t('Đang chọn: {name} (bấm để tắt)', { name: tetMusic.track?.title ?? '' }) : t('Bật nhạc nền từ YouTube')}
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
                      aria-label={t('Chủ đề 2027')}
                      title={t('Mở bộ quản lý chủ đề lễ hội 2027')}
                    >
                      <Palette className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleHolidayTheme(false)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/25 text-amber-50 backdrop-blur-xs transition-colors hover:bg-black/40 cursor-pointer"
                      aria-label={t('Tắt lễ hội')}
                      title={t('Chuyển về giao diện mặc định')}
                    >
                      <Sparkles className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            )}
            <div className={isTet ? "relative xl:mr-[21rem] 2xl:mr-[24rem]" : activeHoliday ? "relative xl:mr-[21rem] 2xl:mr-[22rem]" : undefined}>
              {activeHoliday ? (
                <div className="mb-2 border-b border-white/15 pb-2 pr-20 xl:pr-0">
                  <h1 className="text-lg font-extrabold tracking-tight md:text-xl">{t('Chào {name}', { name: stats.name || t('bạn') })}</h1>
                  <p className="tet-shine mt-0.5 w-fit text-sm font-extrabold">
                    ✦ {holidayStatusText(activeHoliday, new Date(), tetMusic?.siteTheme.customGreeting, currentLanguage)}
                  </p>
                </div>
              ) : (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                  <div>
                    <h1 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">{t('Chào {name}', { name: stats.name || t('bạn') })}</h1>
                    <p className="text-xs font-semibold text-[var(--text-muted)]">
                      {[stats.currentLevel, langInfo?.name || t('Tiếng Anh')].filter(Boolean).join(" · ")}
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
                        <Palette className="h-3.5 w-3.5" /> {t('Chọn chủ đề lễ hội 2027')}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleHolidayTheme(true)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-red-500/25 bg-red-500/10 px-3 py-1 text-xs font-bold text-red-700 transition-colors hover:bg-red-500/15 dark:text-red-300 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" /> {t('Bật theo mùa')}
                      </button>
                    </div>
                  )}
                </div>
              )}
              {loadingWidgets ? (
                <div aria-busy="true" aria-label={t('Đang tải')} className="animate-pulse space-y-3">
                  <div className={`h-6 w-2/3 rounded ${hero.pulse}`} />
                  <div className={`h-10 w-44 rounded-xl ${hero.pulse}`} />
                </div>
              ) : (
                <>
                  <h2 className={`mt-1.5 text-xl font-extrabold leading-snug tracking-tight md:text-2xl ${hero.title}`}>{action.title}</h2>
                  <div className="mt-3">
                    <Sparks className="w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={action.onClick}
                        className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold sm:w-auto ${hero.button}`}
                      >
                        {action.cta} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </Sparks>
                  </div>
                </>
              )}
            </div>
          </section>

          <section aria-labelledby="shortcuts-title">
            <h2 id="shortcuts-title" className="sr-only">{t('Lối tắt học tập')}</h2>
            <div className={`grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6`}>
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
                  className={`group relative overflow-hidden ${card} flex cursor-pointer items-center gap-2.5 p-3 text-left transition-all hover:shadow-[var(--shadow-md)] motion-safe:hover:-translate-y-1 lg:flex-col lg:justify-center lg:gap-1.5 lg:px-2 lg:py-2.5 lg:text-center ${isTet ? `border-t-4 ${festive[0]}` : activeHoliday ? "border-t-4 border-t-[var(--brand)] hover:border-[var(--brand)]" : "hover:border-[var(--brand)]/50"} ${focus}`}>
                  <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(160px_circle_at_var(--mx,50%)_var(--my,50%),rgba(251,191,36,0.22),transparent_70%)] opacity-0 transition-opacity group-hover:opacity-100" />
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 lg:h-8 lg:w-8 ${isTet ? festive[1] : "bg-[var(--brand-light)] text-[var(--brand-text)]"}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 lg:w-full">
                    <span className="block truncate text-sm font-bold text-[var(--text-primary)] lg:text-xs lg:leading-tight">{name}</span>
                    <span className="block truncate text-[11px] text-[var(--text-muted)] lg:hidden">{hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          {!english ? null : isTet ? <TetLuck /> : activeHoliday ? <HolidayStudySpotlight holiday={activeHoliday} onOpenVocab={() => onNavigateTab("vocabulary")} /> : null}
        </div>

        <aside className="space-y-3">
          <RankCard />
          <section aria-labelledby="goal-title" className={`${card} p-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="goal-title" className="text-sm font-extrabold text-[var(--text-primary)]">{t('Mục tiêu hôm nay')}</h2>
              <button type="button" onClick={() => onNavigateTab("profile")} className={link}>{t('Chỉnh mục tiêu')}</button>
            </div>
            <div className="mt-2.5 flex items-center gap-3.5">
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
                    {stats.todayMinutes} <span className="text-xs font-semibold text-[var(--text-muted)]">/ {t('{n} phút', { n: stats.dailyGoalMinutes })}</span>
                  </p>
                  {progressPercent >= 100 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      ✓ {t('Đạt')}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {progressPercent >= 100 ? t('Tuyệt vời! Đã hoàn thành chỉ tiêu.') : t('Còn {n} phút nữa hôm nay.', { n: Math.max(0, stats.dailyGoalMinutes - stats.todayMinutes) })}
                </p>
              </div>
            </div>
          </section>

          <section aria-labelledby="due-title" className={`${card} p-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="due-title" className="text-sm font-extrabold text-[var(--text-primary)]">{t('Từ vựng cần ôn')}</h2>
              {!loadingWidgets && (
                <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                  {t('{n} cần ôn', { n: dueWords.length })}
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
                  {action.kind !== "due" ? <button type="button" onClick={handleStudyDueWords} className={softButton}>{t('Ôn ngay')}</button> : <span />}
                  <button type="button" onClick={() => onNavigateTab("vocabulary")} className={link}>{t('Xem tất cả')}</button>
                </div>
              </>
            ) : (
              <div className="mt-2.5 flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--brand-text)]" aria-hidden="true">
                  <Plus className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium leading-5 text-[var(--text-primary)]/85">
                    {allWordsCount === 0
                      ? t('Sổ từ đang trống. Thêm vài từ đầu tiên để được nhắc ôn đúng lúc.')
                      : newWordsCount > 0
                        ? t('Chưa có từ đến hạn. Bạn còn {n} từ mới chưa học.', { n: newWordsCount })
                        : futureWords.length > 0 ? t('Đã ôn xong! Từ tiếp theo đến hạn {when}.', { when: ago(futureWords[0].nextReviewAt!) }) : t('Đã ôn xong!')}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab(newWordsCount > 0 ? "srs" : "vocabulary")}
                    className={`mt-2 inline-flex items-center gap-1.5 rounded-xl border border-[var(--brand)]/25 bg-[var(--brand-light)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand)] hover:text-[var(--text-inverse)] cursor-pointer ${focus}`}
                  >
                    {newWordsCount > 0 ? t('Học từ mới') : t('Thêm từ')}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </section>

          <section aria-labelledby="achievements-title" className={`${card} p-3.5`}>
            <h2 id="achievements-title" className="text-sm font-extrabold text-[var(--text-primary)]">{t('Thành tích của bạn')}</h2>
            <dl className="mt-2 grid grid-cols-3 gap-2">
              {ACHIEVEMENTS.map(({ name, value, Icon, tone, badge }) => (
                <div key={name} className="flex flex-col items-center justify-start rounded-xl bg-[var(--bg-subtle)]/70 px-1.5 py-2 text-center">
                  <dt className="order-2 mt-1 text-[11px] font-semibold leading-tight text-[var(--text-secondary)]">
                    {name}
                  </dt>
                  <dd className="order-1 flex flex-col items-center gap-1 text-base font-extrabold leading-tight tabular-nums text-[var(--text-primary)]">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${badge}`} aria-hidden="true">
                      <Icon className={`h-3.5 w-3.5 ${tone}`} />
                    </span>
                    <span>{value}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>
    </div>
    </>
  );
}
