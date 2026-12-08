"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, Clock, Flame, Gamepad2, Loader2, Plus, RefreshCw, Star, Trophy } from 'lucide-react';
import { myVocabApi, type MyVocabularyWord } from '@/lib/myVocabApi';
import { useAuth } from '@/lib/authContext';
import { getLanguageInfo } from '@/lib/languages';
import { buildHeatmap, dayKey } from '@/lib/analytics/heatmap';
import { buildQueue, forecast, overview } from '@/lib/vocabulary/srs';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { dateText } from '../analytics/HeatGrid';
import { SrsSession } from './SrsSession';
import { ReviewCalendar } from './ReviewCalendar';

const DEFAULT_SIZE = 20;
const card = 'rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]';

export function SrsView() {
  const { currentLanguage } = useAuth();
  const [words, setWords] = useState<MyVocabularyWord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [session, setSession] = useState<{ kind: 'due' | 'new'; words: MyVocabularyWord[]; run: number } | null>(null);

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
    load();
  }, [load]);

  const size = DEFAULT_SIZE;
  const folderName = 'Tất cả thư mục';

  const start = (kind: 'due' | 'new', list: MyVocabularyWord[]) => {
    const queue = buildQueue(list, kind, size, new Date());
    setSession(queue.length ? { kind, words: queue, run: Date.now() } : null);
  };

  const backToOverview = () => {
    setSession(null);
    // give the last answers a moment to reach the server before counting again
    setTimeout(load, 600);
  };

  const now = new Date();
  const shown = words ?? [];
  const counts = overview(shown, now);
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
        words={session.words}
        title={`${session.kind === 'new' ? 'Từ mới' : 'Từ đến hạn'} · ${folderName}`}
        language={currentLanguage}
        onExit={backToOverview}
        onAgain={async () => {
          const list = await load();
          if (list) start(session.kind, list);
        }}
      />
    );
  }

  return (
    <div className="w-full animate-fade-up space-y-5 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">Ôn tập ngắt quãng</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Nhắc lại đúng lúc trước khi bạn quên · {getLanguageInfo(currentLanguage).name}</p>
        </div>
        <Link
          href="/vocabulary/review?mode=game"
          className={`inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 text-sm font-bold text-[var(--text-secondary)] shadow-xs transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-text)] ${focusRing}`}
        >
          <Gamepad2 className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" /> Ôn bằng trò chơi
        </Link>
      </header>

      {failed ? (
        <div role="alert" className={`${card} flex flex-col items-center gap-3 p-10 text-center`}>
          <p className="text-sm font-semibold text-[var(--text-primary)]">Chưa tải được từ vựng của bạn. Kiểm tra mạng rồi thử lại.</p>
          <button type="button" onClick={load} className={primaryButton}><RefreshCw className="h-4 w-4" /> Thử lại</button>
        </div>
      ) : words === null ? (
        <div role="status" aria-label="Đang tải" className={`${card} flex justify-center p-16`}>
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
                  Bắt đầu kích hoạt trí nhớ dài hạn (SRS)
                </h2>
                <p className="mt-1 max-w-xl text-sm text-[var(--text-secondary)]">
                  Chỉ cần thêm 5–10 từ đầu tiên vào sổ từ, hệ thống sẽ tự tính thời điểm vàng để nhắc bạn ôn lại trước khi quên.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Link href="/study-board" className={quietButton}>
                Mở Bảng học từ
              </Link>
              <Link href="/vocabulary" className={primaryButton}>
                <Plus className="h-4 w-4" /> Thêm từ vựng
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-[var(--border)]">
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="text-xs font-black text-[var(--brand-text)] uppercase">Bước 1</div>
              <div className="font-bold text-sm text-[var(--text-primary)] mt-1">Thêm từ mới hoặc nhập Excel</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">Lưu từ vựng bạn gặp trong bài học hoặc đề thi.</div>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase">Bước 2</div>
              <div className="font-bold text-sm text-[var(--text-primary)] mt-1">Ôn tập 5–10 phút mỗi ngày</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">Đánh giá mức độ nhớ để thuật toán FSRS xếp lịch tối ưu.</div>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase">Bước 3</div>
              <div className="font-bold text-sm text-[var(--text-primary)] mt-1">Giãn lịch tự động</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">Từ đã thuộc sẽ giãn ra 7 ngày, 30 ngày — không tốn công ôn thừa.</div>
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
                {counts.due > 0 ? (
                  <div className="space-y-1.5">
                    <p className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-card)]/90 px-3 py-1 text-xs font-bold text-[var(--brand-text)] shadow-xs">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Đến hạn hôm nay
                    </p>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="text-4xl font-black tabular-nums text-[var(--text-primary)] md:text-5xl">
                        {counts.due}
                      </span>
                      <span className="text-base font-bold text-[var(--text-secondary)]">
                        từ cần ôn để giữ trí nhớ bền vững
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Xong việc hôm nay
                    </p>
                    <h2 className="pt-1 text-xl font-extrabold text-[var(--text-primary)] md:text-2xl">Không còn từ nào cần ôn</h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                      {nextDay > 0
                        ? `Lần ôn tiếp theo ${nextDay === 1 ? 'vào ngày mai' : `sau ${nextDay} ngày`} với ${week[nextDay].count} từ.`
                        : counts.fresh > 0
                          ? 'Học vài từ mới để bắt đầu lịch ôn.'
                          : 'Chưa có lịch ôn nào trong 7 ngày tới.'}
                    </p>
                  </div>
                )}

                {(counts.due > 0 || counts.fresh > 0) && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                    {counts.fresh > 0 && (
                      <button type="button" onClick={() => start('new', words)} className={`${quietButton} bg-[var(--bg-card)]`}>
                        <BookOpen className="h-4 w-4" aria-hidden="true" /> Học từ mới ({size > 0 ? Math.min(size, counts.fresh) : counts.fresh})
                      </button>
                    )}
                    {counts.due > 0 && (
                      <button type="button" onClick={() => start('due', words)} className={`${primaryButton} shadow-sm`}>
                        Ôn ngay {size > 0 && counts.due > size ? `${size} từ` : ''} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="relative mt-4 border-t border-[var(--border)]/80 pt-3.5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Độ thành thạo kho từ ({folderName})
                  </span>
                  <span className="font-extrabold tabular-nums text-[var(--brand-text)]">
                    {counts.mastered}/{shown.length} từ đã thuộc ({shown.length > 0 ? Math.round((counts.mastered / shown.length) * 100) : 0}%)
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
            <section aria-label="Tổng quan lịch ôn" className={`${card} p-5 shadow-xs`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[var(--text-primary)]">Nhịp độ lịch ôn</h2>
                <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                  {forecastMap.activeDays} ngày
                </span>
              </div>

              <dl className="mt-3 space-y-2">
                {[
                  {
                    label: 'Cần ôn hôm nay',
                    value: `${yearForecast[0]?.count ?? 0} từ`,
                    Icon: Clock,
                    tone: 'bg-orange-500/12 text-orange-500',
                  },
                  {
                    label: 'Trong 7 ngày tới',
                    value: `${weekTotal} từ`,
                    Icon: CalendarDays,
                    tone: 'bg-amber-500/12 text-amber-500',
                  },
                  {
                    label: 'Ngày nhiều nhất',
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
            <section aria-label="Phân bổ trạng thái từ" className={`${card} p-5 shadow-xs`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[var(--text-primary)]">Trạng thái từ vựng</h2>
                <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                  {shown.length} từ
                </span>
              </div>

              <dl className="mt-3 space-y-2">
                {[
                  {
                    label: 'Từ mới',
                    value: counts.fresh,
                    Icon: BookOpen,
                    tone: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
                  },
                  {
                    label: 'Đang học',
                    value: counts.learning,
                    Icon: Flame,
                    tone: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
                  },
                  {
                    label: 'Đã thuộc',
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
