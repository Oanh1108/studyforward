"use client";

import React, { useEffect, useRef, useState } from 'react';
import { BookOpenText, CheckSquare, Flame, SlidersHorizontal, Sparkles, Volume2 } from 'lucide-react';
import { useT } from '@/lib/i18n/useT';
import { CameraButton } from '../../../presence/CameraButton';
import { SoundMixerPopover } from './SoundMixerPopover';
import type { SoundChannel, SoundChannelId, SpaceDef } from './types';

interface TopHudProps {
  space: SpaceDef;
  todayMinutes: number;
  goalMinutes: number;
  streak: number;
  taskCount: number;
  showTasks: boolean;
  onToggleTasks: () => void;
  onOpenJournal: () => void;
  channels: SoundChannel[];
  activeSounds: number;
  onToggleSound: (id: SoundChannelId) => void;
  onVolumeSound: (id: SoundChannelId, volume: number) => void;
  videoMuted: boolean;
  videoVolume: number;
  onToggleVideoMute: () => void;
  onVideoVolume: (volume: number) => void;
  zenMode: boolean;
  onToggleZen: () => void;
}

const glass = 'bg-[rgba(18,18,22,0.52)] backdrop-blur-lg border border-white/15 text-white';

export function TopHud({
  space,
  todayMinutes,
  goalMinutes,
  streak,
  taskCount,
  showTasks,
  onToggleTasks,
  onOpenJournal,
  channels,
  activeSounds,
  onToggleSound,
  onVolumeSound,
  videoMuted,
  videoVolume,
  onToggleVideoMute,
  onVideoVolume,
  zenMode,
  onToggleZen,
}: TopHudProps) {
  const t = useT();
  const [soundOpen, setSoundOpen] = useState(false);
  const mixerWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!soundOpen) return;
    const onDown = (e: MouseEvent) => {
      if (mixerWrapRef.current && !mixerWrapRef.current.contains(e.target as Node)) {
        setSoundOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [soundOpen]);

  const pct = Math.min(100, Math.round((todayMinutes / Math.max(1, goalMinutes)) * 100));

  return (
    <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
      {/* Bên trái: Tên không gian */}
      <div className={`${glass} flex items-center gap-2.5 rounded-full px-4 py-2`}>
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" aria-hidden="true" />
        <h1 className="text-sm font-black tracking-tight sm:text-base">{t(space.name)}</h1>
      </div>

      {/* Bên phải: Mục tiêu ngày, chuỗi học, âm thanh, việc cần làm, nhật ký, Zen */}
      <div className="flex flex-wrap items-center gap-2">
        {!zenMode && (
          <>
            <div className={`${glass} hidden items-center gap-3 rounded-full px-3.5 py-1.5 text-xs font-semibold sm:flex`}>
              <div className="flex items-center gap-2">
                <span className="tabular-nums font-bold">{t('{today}/{goal} phút', { today: todayMinutes, goal: goalMinutes })}</span>
                <div className="h-1.5 w-14 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <span className="h-3 w-px bg-white/20" aria-hidden="true" />
              <span className="inline-flex items-center gap-1 tabular-nums text-amber-300">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" /> {t('{streak} ngày liên tiếp', { streak })}
              </span>
            </div>

            {/* Sound Mixer Popover */}
            <div ref={mixerWrapRef} className="relative">
              <button
                type="button"
                onClick={() => setSoundOpen((o) => !o)}
                aria-expanded={soundOpen}
                aria-label={t('Âm thanh nền')}
                className={`${glass} flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors hover:bg-white/20 ${
                  soundOpen || activeSounds > 0 ? 'ring-1 ring-white/40' : ''
                }`}
              >
                {activeSounds > 0 ? <Volume2 className="h-4 w-4 text-emerald-300" aria-hidden="true" /> : <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
                <span className="hidden md:inline">{t('Âm thanh')}</span>
                {activeSounds > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-black text-zinc-950">
                    {activeSounds}
                  </span>
                )}
              </button>
              {soundOpen && (
                <SoundMixerPopover
                  channels={channels}
                  onToggle={onToggleSound}
                  onVolume={onVolumeSound}
                  videoMuted={videoMuted}
                  videoVolume={videoVolume}
                  onToggleVideoMute={onToggleVideoMute}
                  onVideoVolume={onVideoVolume}
                />
              )}
            </div>

            {/* Thẻ việc cần làm */}
            <button
              type="button"
              onClick={onToggleTasks}
              aria-pressed={showTasks}
              className={`${glass} flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors hover:bg-white/20 ${
                showTasks ? 'ring-1 ring-white/40 bg-white/20' : ''
              }`}
            >
              <CheckSquare className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">{t('Việc cần làm')}</span>
              {taskCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white">
                  {taskCount}
                </span>
              )}
            </button>

            {/* Nhật ký */}
            <button
              type="button"
              onClick={onOpenJournal}
              className={`${glass} flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors hover:bg-white/20`}
            >
              <BookOpenText className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t('Nhật ký')}</span>
            </button>

            {/* Camera học chung */}
            <CameraButton
              className={`${glass} flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors hover:bg-white/20`}
            />
          </>
        )}

        {/* Nút Zen Mode */}
        <button
          type="button"
          onClick={onToggleZen}
          aria-pressed={zenMode}
          title={zenMode ? t('Thoát chế độ Zen') : t('Chế độ Zen (ẩn bớt điều khiển)')}
          className={`${glass} flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors hover:bg-white/20 ${
            zenMode ? 'ring-1 ring-white/50 bg-white/20' : ''
          }`}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Zen</span>
        </button>
      </div>
    </header>
  );
}
