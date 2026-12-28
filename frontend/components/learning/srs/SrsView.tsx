"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, Clock, Flame, Gamepad2, Loader2, Plus, RefreshCw, Settings2, Star, Trophy, Layers } from 'lucide-react';
import { myVocabApi, type MyVocabularyWord, type VocabularyFolder } from '@/lib/myVocabApi';
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';
import { getLanguageInfo } from '@/lib/languages';
import { buildHeatmap, dayKey } from '@/lib/analytics/heatmap';
import { LIMIT_MAX, buildSession, clampLimit, customStudy, forecast, inFolder, loadDaily, loadFolder, loadLimits, overview, saveFolder, saveLimits, todayCounts, type CustomKind, type FolderChoice, type Limits } from '@/lib/vocabulary/srs';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { dateText } from '../analytics/HeatGrid';
import { SrsSession } from './SrsSession';
import { ReviewCalendar } from './ReviewCalendar';

const card = 'rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]';

export function SrsView() {
  const { currentLanguage } = useAuth();
  const t = useT();
  const [words, setWords] = useState<MyVocabularyWord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [session, setSession] = useState<{ learning: MyVocabularyWord[]; base: MyVocabularyWord[]; run: number } | null>(null);
  const [limits, setLimits] = useState<Limits>(() => loadLimits(typeof window === 'undefined' ? undefined : window.localStorage, currentLanguage));
  const [editingLimits, setEditingLimits] = useState(false);
  const [folders, setFolders] = useState<VocabularyFolder[]>([]);
  const [folder, setFolder] = useState<FolderChoice>('all');
  const [customOpen, setCustomOpen] = useState(false);
  const [amounts, setAmounts] = useState<Record<CustomKind, number>>({ new: 10, ahead: 3, forgotten: 7 });

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const list = await myVocabApi.getMyWords({ language: currentLanguage });
      setWords(list);
      return list;
    } catch {
      setFailed(true);
      return null;
    }
  }, [currentLanguage]);

  useEffect(() => {
    setWords(null);
    setSession(null);
    setLimits(loadLimits(window.localStorage, currentLanguage));
    setFolder(loadFolder(window.localStorage, currentLanguage));
    myVocabApi.getFolders(currentLanguage).then((r) => setFolders(r.folders ?? []), () => setFolders([]));
    load();
  }, [load, currentLanguage]);

  const storage = typeof window === 'undefined' ? undefined : window.localStorage;
  // a folder that was deleted since the choice was saved falls back to all words
  const choice: FolderChoice = typeof folder === 'number' && !folders.some((f) => f.id === folder) && folders.length > 0 ? 'all' : folder;
  const folderName = choice === 'all' ? t('Tất cả thư mục') : choice === 'none' ? t('Chưa phân loại') : (folders.find((f) => f.id === choice)?.name ?? t('Tất cả thư mục'));
  const chooseFolder = (value: string) => {
    const next: FolderChoice = value === 'all' || value === 'none' ? value : Number(value);
    setFolder(next);
    saveFolder(storage, currentLanguage, next);
  };

  // One session mixes what Anki's deck does: words in their steps, then reviews, then new words, within today's limits
  const start = (list: MyVocabularyWord[]) => {
    const now = new Date();
    const { learning, base } = buildSession(inFolder(list, choice), now, loadDaily(storage, currentLanguage, now), limits);
    setSession(learning.length + base.length ? { learning, base, run: Date.now() } : null);
  };

  // extra work beyond today's plan; words already in the plan are not offered twice
  const plannedIds = () => {
    const at = new Date();
    const plan = buildSession(inFolder(words ?? [], choice), at, loadDaily(storage, currentLanguage, at), limits);
    return new Set([...plan.learning, ...plan.base].map((w) => w.id));
  };
  const startCustom = (kind: CustomKind) => {
    const picked = customStudy(inFolder(words ?? [], choice), kind, amounts[kind], new Date(), plannedIds());
    if (picked.length) setSession({ learning: [], base: picked, run: Date.now() });
  };

  const backToOverview = () => {
    setSession(null);
    // give the last answers a moment to reach the server before counting again
    setTimeout(load, 600);
  };

  const now = new Date();
  const shown = inFolder(words ?? [], choice);
  const counts = overview(shown, now);
  const daily = loadDaily(storage, currentLanguage, now);
  const today = todayCounts(shown, now, daily, limits);
  const todayTotal = today.learning + today.reviews + today.fresh;
  // words are waiting, but today's limit is used up
  const capped = todayTotal === 0 && (counts.due > 0 || counts.fresh > 0);
  const yearForecast = forecast(shown, now, 53 * 7);
  const week = yearForecast.slice(0, 7);
  const weekTotal = week.reduce((sum, d) => sum + d.count, 0);
  const forecastMap = buildHeatmap(
    yearForecast.filter((d) => d.count > 0).map((d) => ({ date: dayKey(d.date), minutes: 0, wordsLearned: d.count, xpEarned: 0 })),
    'words',
    'next',
    now,
  );
  const nextDay = week.findIndex((d, i) => i > 0 && d.count > 0);

  if (session) {
    return (
      <SrsSession
        key={session.run}
        learning={session.learning}
        base={session.base}
        title={folderName}
        language={currentLanguage}
        onExit={backToOverview}
        onAgain={async () => {
          const list = await load();
          if (list) start(list);
        }}
      />
    );
  }

  return (
    <div className="w-full animate-fade-up space-y-5 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">{t('Ôn tập ngắt quãng')}</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{t('Nhắc lại đúng lúc trước khi bạn quên')} · {getLanguageInfo(currentLanguage).name}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {words !== null && words.length > 0 && (
          <select
            aria-label={t('Chọn thư mục')}
            value={choice}
            onChange={(e) => chooseFolder(e.target.value)}
            className={`min-h-10 max-w-[14rem] rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 text-sm font-bold text-[var(--text-secondary)] shadow-xs ${focusRing}`}
          >
            <option value="all">{t('Tất cả thư mục')}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
            <option value="none">{t('Chưa phân loại')}</option>
          </select>
        )}
        <Link
          href="/vocabulary/review?mode=game"
          className={`inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 text-sm font-bold text-[var(--text-secondary)] shadow-xs transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-text)] ${focusRing}`}
        >
          <Gamepad2 className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" /> {t('Ôn bằng trò chơi')}
        </Link>
        </div>
      </header>

      {failed ? (
        <div role="alert" className={`${card} flex flex-col items-center gap-3 p-10 text-center`}>
          <p className="text-sm font-semibold text-[var(--text-primary)]">{t('Chưa tải được từ vựng của bạn. Kiểm tra mạng rồi thử lại.')}</p>
          <button type="button" onClick={load} className={primaryButton}><RefreshCw className="h-4 w-4" /> {t('Thử lại')}</button>
        </div>
      ) : words === null ? (
        <div role="status" aria-label={t('Đang tải')} className={`${card} flex justify-center p-16`}>
          <Loader2 className="h-8 w-8 animate-spin text-[var(--brand)]" />
        </div>
      ) : words.length === 0 ? (
        <div className={`${card} p-6 md:p-8 space-y-6`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-[var(--brand)] flex items-center justify-center shrink-0">
                <BookOpen className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {t('Bắt đầu kích hoạt trí nhớ dài hạn (SRS)')}
                </h2>
                <p className="mt-1 max-w-xl text-sm text-[var(--text-secondary)]">
                  {t('Chỉ cần thêm 5–10 từ đầu tiên vào sổ từ, hệ thống sẽ tự tính thời điểm vàng để nhắc bạn ôn lại trước khi quên.')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Link href="/study-board" className={quietButton}>
                {t('Mở Bảng học từ')}
              </Link>
              <Link href="/vocabulary" className={primaryButton}>
                <Plus className="h-4 w-4" /> {t('Thêm từ vựng')}
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-[var(--border)]">
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="text-xs font-black text-[var(--brand-text)] uppercase">{t('Bước 1')}</div>
              <div className="font-bold text-sm text-[var(--text-primary)] mt-1">{t('Thêm từ mới hoặc nhập Excel')}</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">{t('Lưu từ vựng bạn gặp trong bài học hoặc đề thi.')}</div>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase">{t('Bước 2')}</div>
              <div className="font-bold text-sm text-[var(--text-primary)] mt-1">{t('Ôn tập 5–10 phút mỗi ngày')}</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">{t('Đánh giá mức độ nhớ để thuật toán FSRS xếp lịch tối ưu.')}</div>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase">{t('Bước 3')}</div>
              <div className="font-bold text-sm text-[var(--text-primary)] mt-1">{t('Giãn lịch tự động')}</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">{t('Từ đã thuộc sẽ giãn ra 7 ngày, 30 ngày — không tốn công ôn thừa.')}</div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
            {/* Hero Action Card */}
            <section className="relative overflow-hidden rounded-[24px] border border-[var(--brand)]/25 bg-gradient-to-br from-[var(--brand-light)]/50 via-[var(--bg-card)] to-[var(--bg-card)] p-5 shadow-xs md:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[var(--brand)]/10 blur-3xl"
              />
              <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                {todayTotal > 0 ? (
                  <div className="space-y-1.5">
                    <p className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-card)]/90 px-3 py-1 text-xs font-bold text-[var(--brand-text)] shadow-xs">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {t('Hôm nay')}
                    </p>
                    <dl className="flex flex-wrap items-end gap-x-6 gap-y-2">
                      {[
                        { label: t('Mới'), value: today.fresh, tone: 'text-sky-600 dark:text-sky-400' },
                        { label: t('Đang học'), value: today.learning, tone: 'text-rose-600 dark:text-rose-400' },
                        { label: t('Cần ôn'), value: today.reviews, tone: 'text-emerald-600 dark:text-emerald-400' },
                      ].map((c) => (
                        <div key={c.label}>
                          <dd className={`text-4xl font-black tabular-nums md:text-5xl ${c.tone}`}>{c.value}</dd>
                          <dt className="text-xs font-bold text-[var(--text-secondary)]">{c.label}</dt>
                        </div>
                      ))}
                    </dl>
                  </div>
                ) : capped ? (
                  <div className="space-y-1">
                    <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> {t('Đủ chỉ tiêu hôm nay')}
                    </p>
                    <h2 className="pt-1 text-xl font-extrabold text-[var(--text-primary)] md:text-2xl">
                      {t('Bạn đã học {fresh} từ mới và ôn {reviews} từ', { fresh: daily.fresh, reviews: daily.reviews })}
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                      {t('Mỗi ngày tối đa {fresh} từ mới và {reviews} lượt ôn. Các từ còn lại để ngày mai.', { fresh: limits.fresh, reviews: limits.reviews })}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> {t('Xong việc hôm nay')}
                    </p>
                    <h2 className="pt-1 text-xl font-extrabold text-[var(--text-primary)] md:text-2xl">{t('Không còn từ nào cần ôn')}</h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                      {nextDay > 0
                        ? nextDay === 1
                          ? t('Lần ôn tiếp theo vào ngày mai với {count} từ.', { count: week[nextDay].count })
                          : t('Lần ôn tiếp theo sau {days} ngày với {count} từ.', { days: nextDay, count: week[nextDay].count })
                        : counts.fresh > 0
                          ? t('Học vài từ mới để bắt đầu lịch ôn.')
                          : t('Chưa có lịch ôn nào trong 7 ngày tới.')}
                    </p>
                  </div>
                )}

                {todayTotal > 0 && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                    <button type="button" onClick={() => start(words)} className={`${primaryButton} shadow-sm`}>
                      {t('Học ngay')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <div className="relative mt-4 border-t border-[var(--border)]/80 pt-3">
                <button
                  type="button"
                  aria-expanded={editingLimits}
                  onClick={() => setEditingLimits((v) => !v)}
                  className={`mb-3 inline-flex items-center gap-1.5 rounded-full text-xs font-bold text-[var(--text-secondary)] transition-colors hover:text-[var(--brand-text)] ${focusRing}`}
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" /> {t('Giới hạn mỗi ngày')}: {limits.fresh} {t('từ mới')} · {limits.reviews} {t('lượt ôn')}
                </button>
                {editingLimits && (
                  <div className="mb-3 grid gap-3 rounded-2xl bg-[var(--bg-subtle)] p-3 sm:grid-cols-2">
                    {([
                      { key: 'fresh', label: t('Từ mới mỗi ngày') },
                      { key: 'reviews', label: t('Lượt ôn tối đa mỗi ngày') },
                    ] as const).map(({ key, label }) => (
                      <label key={key} className="flex items-center justify-between gap-3 text-xs font-bold text-[var(--text-secondary)]">
                        {label}
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={LIMIT_MAX}
                          value={limits[key]}
                          onChange={(e) => setLimits((cur) => ({ ...cur, [key]: clampLimit(e.target.value, 0) }))}
                          onBlur={() => setLimits((cur) => saveLimits(storage, currentLanguage, cur))}
                          className={`h-9 w-24 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 text-right text-sm font-extrabold tabular-nums text-[var(--text-primary)] ${focusRing}`}
                        />
                      </label>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  aria-expanded={customOpen}
                  onClick={() => setCustomOpen((v) => !v)}
                  className={`mb-3 ml-4 inline-flex items-center gap-1.5 rounded-full text-xs font-bold text-[var(--text-secondary)] transition-colors hover:text-[var(--brand-text)] ${focusRing}`}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" /> {t('Học thêm')}
                </button>
                {customOpen && (
                  <div className="mb-3 space-y-2 rounded-2xl bg-[var(--bg-subtle)] p-3">
                    {([
                      { kind: 'new', label: t('Học thêm từ mới'), unit: t('từ mới') },
                      { kind: 'ahead', label: t('Ôn trước lịch'), unit: t('ngày tới') },
                      { kind: 'forgotten', label: t('Ôn lại từ đã quên'), unit: t('ngày qua') },
                    ] as const).map(({ kind, label, unit }) => {
                      const available = customStudy(shown, kind, amounts[kind], now, plannedIds()).length;
                      return (
                        <div key={kind} className="flex flex-wrap items-center gap-3 text-xs font-bold text-[var(--text-secondary)]">
                          <span className="min-w-36 flex-1">{label}</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={LIMIT_MAX}
                            aria-label={label}
                            value={amounts[kind]}
                            onChange={(e) => setAmounts((cur) => ({ ...cur, [kind]: clampLimit(e.target.value, 1) }))}
                            className={`h-9 w-20 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 text-right text-sm font-extrabold tabular-nums text-[var(--text-primary)] ${focusRing}`}
                          />
                          <span>{unit}</span>
                          <span className="w-16 tabular-nums">{t('{count} từ', { count: available })}</span>
                          <button type="button" disabled={available === 0} onClick={() => startCustom(kind)} className={`rounded-full bg-[var(--brand)] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40 ${focusRing}`}>
                            {t('Bắt đầu')}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    {t('Độ thành thạo kho từ ({name})', { name: folderName })}
                  </span>
                  <span className="font-extrabold tabular-nums text-[var(--brand-text)]">
                    {t('{mastered}/{total} từ đã thuộc ({percent}%)', {
                      mastered: counts.mastered,
                      total: shown.length,
                      percent: shown.length > 0 ? Math.round((counts.mastered / shown.length) * 100) : 0,
                    })}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${shown.length > 0 ? Math.round((counts.mastered / shown.length) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </section>

            {/* Forecast Summary Card (Top Right) */}
            <section aria-label={t('Tổng quan lịch ôn')} className={`${card} p-5 shadow-xs`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[var(--text-primary)]">{t('Nhịp độ lịch ôn')}</h2>
                <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                  {t('{count} ngày', { count: forecastMap.activeDays })}
                </span>
              </div>

              <dl className="mt-3 space-y-2">
                {[
                  {
                    label: t('Cần ôn hôm nay'),
                    value: t('{count} từ', { count: yearForecast[0]?.count ?? 0 }),
                    Icon: Clock,
                    tone: 'bg-orange-500/12 text-orange-500',
                  },
                  {
                    label: t('Trong 7 ngày tới'),
                    value: t('{count} từ', { count: weekTotal }),
                    Icon: CalendarDays,
                    tone: 'bg-amber-500/12 text-amber-500',
                  },
                  {
                    label: t('Ngày nhiều nhất'),
                    value: forecastMap.best ? dateText(forecastMap.best.date) : '—',
                    Icon: Star,
                    tone: 'bg-[var(--brand-light)] text-[var(--brand-text)]',
                  },
                ].map(({ label, value, Icon, tone }) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-subtle)] px-3 py-2 transition-colors hover:bg-[var(--bg-muted)]/60"
                  >
                    <dt className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
                      <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${tone}`}>
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      {label}
                    </dt>
                    <dd className="text-base font-extrabold tabular-nums text-[var(--text-primary)]">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
            <ReviewCalendar words={shown} showStats={false} />

            {/* Compact Vocabulary Breakdown Card (Bottom Right) */}
            <section aria-label={t('Phân bổ trạng thái từ')} className={`${card} p-5 shadow-xs`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[var(--text-primary)]">{t('Trạng thái từ vựng')}</h2>
                <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                  {t('{count} từ', { count: shown.length })}
                </span>
              </div>

              <dl className="mt-3 space-y-2">
                {[
                  {
                    label: t('Từ mới'),
                    value: counts.fresh,
                    Icon: BookOpen,
                    tone: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
                  },
                  {
                    label: t('Đang học'),
                    value: counts.learning,
                    Icon: Flame,
                    tone: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
                  },
                  {
                    label: t('Đã thuộc'),
                    value: counts.mastered,
                    Icon: Trophy,
                    tone: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
                  },
                ].map(({ label, value, Icon, tone }) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-subtle)] px-3 py-2 transition-colors hover:bg-[var(--bg-muted)]/60"
                  >
                    <dt className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
                      <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${tone}`}>
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      {label}
                    </dt>
                    <dd className="text-base font-extrabold tabular-nums text-[var(--text-primary)]">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
