"use client";

import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  Layers,
  Star,
  Flame,
  TrendingUp,
  Award,
  CheckCircle2,
  ClipboardCheck,
} from 'lucide-react';
import { userStatsApi, ActivityHistoryItem } from '@/lib/userStatsApi';
import { placementTestApi, PlacementTestResult } from '@/lib/placementTestApi';
import { useAuth } from '@/lib/authContext';
import { UI_LOCALE } from '@/lib/i18n';
import { useT } from '@/lib/i18n/useT';
import { ActiveTab } from '../types';
import { ActivityHeatmap } from './ActivityHeatmap';

export function ProgressTrackerView({
  onNavigate,
}: {
  onNavigate?: (tab: ActiveTab) => void;
}) {
  const { currentLanguage } = useAuth();
  const t = useT();
  const [history, setHistory] = useState<ActivityHistoryItem[]>([]);
  const [testHistory, setTestHistory] = useState<PlacementTestResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'week' | 'month' | 'all'>('week');

  useEffect(() => {
    let active = true;
    Promise.all([
      userStatsApi.getActivityHistory(),
      placementTestApi.getHistory().catch(() => []),
    ])
      .then(([activityRes, testRes]) => {
        if (!active) return;
        setHistory(activityRes);
        setTestHistory(testRes);
      })
      .catch((e) => {
        console.warn(e);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredHistory = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const historyMap = new Map<string, ActivityHistoryItem>();
    history.forEach((item) => {
      const d = new Date(item.date);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      historyMap.set(dateStr, item);
    });

    let daysToGenerate = 7;
    if (filter === 'month') daysToGenerate = 30;
    if (filter === 'all') {
      if (history.length === 0) {
        daysToGenerate = 7;
      } else {
        const oldest = new Date(Math.min(...history.map((h) => new Date(h.date).getTime())));
        const oldestDate = new Date(oldest.getFullYear(), oldest.getMonth(), oldest.getDate());
        daysToGenerate = Math.max(
          7,
          Math.floor((today.getTime() - oldestDate.getTime()) / (1000 * 3600 * 24)) + 1,
        );
      }
    }

    const continuousHistory: ActivityHistoryItem[] = [];
    for (let i = daysToGenerate - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

      const existingData = historyMap.get(dateStr);
      if (existingData) {
        continuousHistory.push({ ...existingData, date: dateStr });
      } else {
        continuousHistory.push({
          date: dateStr,
          minutes: 0,
          wordsLearned: 0,
          xpEarned: 0,
        });
      }
    }
    return continuousHistory;
  }, [history, filter]);

  const stats = useMemo(() => {
    return filteredHistory.reduce(
      (acc, item) => ({
        minutes: acc.minutes + item.minutes,
        words: acc.words + item.wordsLearned,
        xp: acc.xp + item.xpEarned,
        days:
          acc.days +
          (item.minutes > 0 || item.wordsLearned > 0 || item.xpEarned > 0 ? 1 : 0),
      }),
      { minutes: 0, words: 0, xp: 0, days: 0 },
    );
  }, [filteredHistory]);

  const allTimeTotals = useMemo(() => {
    return history.reduce(
      (acc, item) => ({
        minutes: acc.minutes + item.minutes,
        words: acc.words + item.wordsLearned,
        xp: acc.xp + item.xpEarned,
        days:
          acc.days +
          (item.minutes > 0 || item.wordsLearned > 0 || item.xpEarned > 0 ? 1 : 0),
      }),
      { minutes: 0, words: 0, xp: 0, days: 0 },
    );
  }, [history]);

  const totalDaysInRange = Math.max(1, filteredHistory.length);
  const targetMinutesTotal = totalDaysInRange * 25;
  const targetWordsTotal = totalDaysInRange * 20;
  const consistencyPct = Math.round((stats.days / totalDaysInRange) * 100);

  const milestones = [
    {
      label: t('Bước chân đầu tiên'),
      desc: t('Học ít nhất 1 ngày'),
      current: allTimeTotals.days,
      target: 1,
    },
    {
      label: t('Tích lũy 100 từ vựng'),
      desc: t('Ôn tập ngắt quãng và trò chơi từ vựng'),
      current: allTimeTotals.words,
      target: 100,
    },
    {
      label: t('300 phút tập trung'),
      desc: t('Tương đương 5 giờ học thực tế'),
      current: allTimeTotals.minutes,
      target: 300,
    },
    {
      label: t('Kiểm tra năng lực'),
      desc: t('Hoàn thành 1 bài Placement Test'),
      current: testHistory.length,
      target: 1,
    },
  ];

  return (
    <div className="w-full space-y-5 animate-fade-up pb-10">
      {/* ================= CLEAN ANALYTICS HEADER ================= */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pb-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-[var(--text-primary)] tracking-tight">
              {t('Theo dõi Tiến độ')}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              {t('Thống kê từ thời gian học và bài tập thực tế — mục tiêu tối thiểu 25 phút/ngày.')}
            </p>
          </div>
        </div>

        <div className="flex bg-[var(--bg-card)] border border-[var(--border)] p-1 rounded-xl self-start sm:self-auto shadow-xs">
          {(
            [
              { id: 'week', label: t('7 Ngày') },
              { id: 'month', label: t('30 Ngày') },
              { id: 'all', label: t('Tất cả') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ================= 4 KPI CARDS WITH TARGET BARS ================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] p-4 md:p-5 rounded-2xl shadow-xs space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-blue-500" /> {t('Thời gian học')}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {t('/{target}p', { target: targetMinutesTotal })}
            </span>
          </div>
          <div className="text-2xl md:text-3xl font-black tabular-nums text-[var(--text-primary)]">
            {stats.minutes}{' '}
            <span className="text-sm font-semibold text-[var(--text-muted)]">{t('phút')}</span>
          </div>
          <div className="h-1.5 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, (stats.minutes / targetMinutesTotal) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border)] p-4 md:p-5 rounded-2xl shadow-xs space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-emerald-500" /> {t('Từ vựng đã ôn')}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              /{targetWordsTotal}
            </span>
          </div>
          <div className="text-2xl md:text-3xl font-black tabular-nums text-[var(--text-primary)]">
            {stats.words}{' '}
            <span className="text-sm font-semibold text-[var(--text-muted)]">{t('từ')}</span>
          </div>
          <div className="h-1.5 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, (stats.words / targetWordsTotal) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border)] p-4 md:p-5 rounded-2xl shadow-xs space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5">
              <Star className="w-4 h-4 text-amber-500" /> {t('Điểm XP thu được')}
            </span>
          </div>
          <div className="text-2xl md:text-3xl font-black tabular-nums text-[var(--text-primary)]">
            {stats.xp.toLocaleString()}{' '}
            <span className="text-sm font-semibold text-[var(--text-muted)]">XP</span>
          </div>
          <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
            {t('Tích lũy từ bài học & ôn tập')}
          </div>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border)] p-4 md:p-5 rounded-2xl shadow-xs space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-rose-500" /> {t('Độ đều đặn')}
            </span>
            <span className="text-[11px] font-black text-rose-500 tabular-nums">
              {consistencyPct}%
            </span>
          </div>
          <div className="text-2xl md:text-3xl font-black tabular-nums text-[var(--text-primary)]">
            {stats.days}{' '}
            <span className="text-sm font-semibold text-[var(--text-muted)]">
              {t('/ {total} ngày', { total: totalDaysInRange })}
            </span>
          </div>
          <div className="h-1.5 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
            <div
              className="h-full bg-rose-500 rounded-full transition-all duration-500"
              style={{ width: `${consistencyPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* ================= 2-COLUMN CHART + MILESTONES ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="min-w-0 lg:col-span-8 xl:col-span-9">
          <ActivityHeatmap history={history} loading={loading} onNavigate={onNavigate} />
        </div>

        {/* MILESTONES PANEL (4 cols) */}
        <div className="lg:col-span-4 xl:col-span-3 bg-[var(--bg-card)] border border-[var(--border)] p-5 rounded-3xl shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" />
              <h3 className="font-bold text-base text-[var(--text-primary)]">
                {t('Cột mốc chinh phục')}
              </h3>
            </div>
            <span className="text-xs font-bold text-[var(--text-muted)] tabular-nums">
              {milestones.filter((m) => m.current >= m.target).length}/{milestones.length}
            </span>
          </div>

          <div className="space-y-3 flex-1">
            {milestones.map((m) => {
              const done = m.current >= m.target;
              const pct = Math.min(100, Math.round((m.current / m.target) * 100));
              return (
                <div
                  key={m.label}
                  className={`p-3 rounded-2xl border transition-colors ${
                    done
                      ? 'bg-emerald-500/5 border-emerald-500/30'
                      : 'bg-[var(--bg-subtle)] border-transparent'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                        {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                        {m.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{m.desc}</div>
                    </div>
                    <span className="text-[11px] font-black text-[var(--text-secondary)] tabular-nums shrink-0">
                      {Math.min(m.current, m.target)}/{m.target}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 bg-[var(--bg-card)] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        done ? 'bg-emerald-500' : 'bg-indigo-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ================= PLACEMENT TEST HISTORY ================= */}
      <div className="bg-[var(--bg-card)] border border-[var(--border)] p-5 md:p-6 rounded-3xl shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-[var(--text-primary)]">
                {t('Lịch sử đánh giá năng lực')}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {t('Trình độ hiển thị dựa trên kết quả bài kiểm tra thực tế.')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.open('/placement-test', '_blank')}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs sm:text-sm shadow-xs transition-colors cursor-pointer"
          >
            {t('Làm bài kiểm tra mới')}
          </button>
        </div>

        {testHistory.length === 0 ? (
          <div className="bg-[var(--bg-subtle)] rounded-2xl p-6 text-center space-y-2">
            <p className="text-sm font-bold text-[var(--text-primary)]">
              {t('Chưa có bài đánh giá năng lực nào')}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {t('Làm bài test nhanh để biết chính xác trình độ hiện tại (Từ vựng, Ngữ pháp, Đọc hiểu) và đo sự tiến bộ sau mỗi tuần.')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {testHistory.map((test) => (
              <div
                key={test.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-[var(--bg-subtle)] border border-[var(--border)] rounded-2xl hover:border-indigo-300 transition-colors gap-4"
              >
                <div>
                  <div className="font-bold text-base text-[var(--text-primary)]">
                    {t('Trình độ ước tính:')}{' '}
                    <span className="text-indigo-600 dark:text-indigo-400">
                      {test.estimatedLevel}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-1">
                    {t('Ngày thi:')} {new Date(test.createdAt).toLocaleDateString(UI_LOCALE[currentLanguage])}
                  </div>
                </div>
                <div className="flex gap-5">
                  <div className="text-center">
                    <div className="text-[10px] text-[var(--text-muted)] font-bold uppercase">
                      {t('Từ vựng')}
                    </div>
                    <div className="font-black text-emerald-600 tabular-nums">
                      {test.vocabScore}
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] text-[var(--text-muted)] font-bold uppercase">
                      {t('Ngữ pháp')}
                    </div>
                    <div className="font-black text-amber-600 tabular-nums">
                      {test.grammarScore}
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] text-[var(--text-muted)] font-bold uppercase">
                      {t('Đọc hiểu')}
                    </div>
                    <div className="font-black text-blue-600 tabular-nums">
                      {test.readingScore}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
