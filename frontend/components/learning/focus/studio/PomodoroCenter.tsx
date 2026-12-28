"use client";

import React, { useState } from 'react';
import { CheckCircle2, Link2, Pause, Play, RotateCcw } from 'lucide-react';
import { useT } from '@/lib/i18n/useT';
import { formatClockMMSS, TIMER_PRESETS, type TimerPreset } from './types';

interface PomodoroCenterProps {
  presetId: TimerPreset['id'];
  totalMinutes: number;
  secondsLeft: number;
  running: boolean;
  hasStarted: boolean;
  zenMode: boolean;
  intention: string;
  isFreeSpace: boolean;
  customVideoUrl: string;
  onSelectPreset: (preset: TimerPreset) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onQuickComplete?: () => void;
  onChangeIntention: (value: string) => void;
  onApplyCustomVideo: (url: string) => void;
}

const glass = 'bg-[rgba(18,18,22,0.52)] backdrop-blur-lg border border-white/15 text-white';

export function PomodoroCenter({
  presetId,
  totalMinutes,
  secondsLeft,
  running,
  hasStarted,
  zenMode,
  intention,
  isFreeSpace,
  customVideoUrl,
  onSelectPreset,
  onToggleRun,
  onReset,
  onQuickComplete,
  onChangeIntention,
  onApplyCustomVideo,
}: PomodoroCenterProps) {
  const t = useT();
  const [videoDraft, setVideoDraft] = useState(customVideoUrl);

  const submitVideo = (e: React.FormEvent) => {
    e.preventDefault();
    onApplyCustomVideo(videoDraft.trim());
  };

  const totalSec = Math.max(1, totalMinutes * 60);
  const progressPct = Math.min(100, Math.max(0, ((totalSec - secondsLeft) / totalSec) * 100));

  return (
    <div className="flex w-full max-w-xl flex-col items-center text-center">
      {/* Mode Switcher: làm mờ và ẩn mượt khi đang chạy hoặc bật Zen */}
      <div
        role="group"
        aria-label={t('Chế độ đồng hồ')}
        className={`${glass} inline-flex flex-wrap items-center justify-center gap-1 rounded-full p-1 transition-all duration-300 ${
          running || zenMode ? 'pointer-events-none scale-95 opacity-0' : 'opacity-100'
        }`}
      >
        {TIMER_PRESETS.map((p) => {
          const active = presetId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectPreset(p)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition-all sm:px-4 sm:text-sm ${
                active ? 'bg-white text-zinc-950 shadow-sm' : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              {t(p.label)}
            </button>
          );
        })}
      </div>

      {/* Nhãn trạng thái nhỏ khi đang trong phiên */}
      <div
        className={`mt-2 inline-flex items-center gap-2 text-xs font-medium tracking-wide text-white/80 transition-opacity duration-300 ${
          running ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" />
        <span>{t('Đang trong phiên tập trung')}</span>
      </div>

      {/* Đồng hồ đếm ngược dịu mắt */}
      <div
        aria-live="off"
        className="mt-1 select-none text-6xl font-semibold tracking-tight text-white/95 tabular-nums drop-shadow-[0_6px_28px_rgba(0,0,0,0.6)] sm:text-7xl md:text-8xl"
      >
        {formatClockMMSS(secondsLeft)}
      </div>

      {/* Thanh tiến độ phiên mảnh */}
      {(hasStarted || running) && (
        <div className="mt-3 h-1 w-48 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-white/85 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Inline Focus Intention */}
      <input
        type="text"
        value={intention}
        maxLength={100}
        onChange={(e) => onChangeIntention(e.target.value)}
        placeholder={t('Hôm nay bạn muốn hoàn thành gì? (vd: Làm 40 câu Part 5)')}
        aria-label={t('Mục tiêu phiên học')}
        className="mt-3 w-full max-w-md border-b border-white/25 bg-transparent px-3 py-1.5 text-center text-sm font-medium text-white placeholder:text-white/55 focus:border-white/70 focus:outline-none sm:text-base"
      />

      {/* Cụm nút hành động */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={onToggleRun}
          className={
            running
              ? `${glass} inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-6 text-sm font-bold text-white transition-all hover:bg-white/20`
              : 'inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-6 text-sm font-black text-zinc-950 shadow-lg transition-transform hover:scale-[1.02] active:scale-95'
          }
        >
          {running ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4 fill-current" aria-hidden="true" />}
          <span>{running ? t('Tạm dừng') : t('Bắt đầu')}</span>
        </button>

        {!zenMode && (
          <>
            <button
              type="button"
              onClick={onReset}
              aria-label={t('Đặt lại đồng hồ')}
              title={t('Đặt lại')}
              className={`${glass} inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors hover:bg-white/20`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{t('Đặt lại')}</span>
            </button>

            {onQuickComplete && (
              <button
                type="button"
                onClick={onQuickComplete}
                title={t('Hoàn thành nhanh và cộng phút vào mục tiêu ngày')}
                className={`${glass} inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-bold text-emerald-300 transition-colors hover:bg-emerald-500/20 hover:text-emerald-200`}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{t('Hoàn thành nhanh')}</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Ô dán link YouTube khi chọn không gian "Tự do" */}
      {isFreeSpace && !zenMode && (
        <form
          onSubmit={submitVideo}
          className={`${glass} mt-5 flex w-full max-w-md items-center gap-2 rounded-full p-1.5 pl-3.5`}
        >
          <Link2 className="h-4 w-4 shrink-0 text-white/60" aria-hidden="true" />
          <input
            type="url"
            value={videoDraft}
            onChange={(e) => setVideoDraft(e.target.value)}
            placeholder={t('Dán link YouTube để đổi nền học...')}
            aria-label={t('Link YouTube nền học')}
            className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-white/50 focus:outline-none"
          />
          <button
            type="submit"
            className="shrink-0 cursor-pointer rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-zinc-950 hover:bg-white/90"
          >
            {t('Đổi nền')}
          </button>
        </form>
      )}
    </div>
  );
}
