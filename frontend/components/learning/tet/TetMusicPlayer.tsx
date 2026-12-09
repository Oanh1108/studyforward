"use client";

import React from 'react';
import { Music, Pause, Play, SkipForward, Volume1, Volume2, VolumeX } from 'lucide-react';

interface Props {
  title: string;
  playing: boolean;
  enabled: boolean;
  volume: number;
  onVolume: (volume: number) => void;
  onToggle: () => void;
  onNext: () => void;
}

/** Now playing, play/pause, next song and volume. Shown in the admin's music manager. */
export function TetMusicPlayer({ title, playing, enabled, volume, onVolume, onToggle, onNext }: Props) {
  const VolumeIcon = volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;
  const isPlaying = enabled && playing;

  return (
    <div
      role="group"
      aria-label="Điều khiển nhạc nền"
      className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/50 p-3"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
            {isPlaying ? 'Đang phát' : enabled ? 'Đang tải…' : 'Đã tắt nhạc'}
          </p>
          <p className="truncate text-sm font-bold text-[var(--text-primary)]" title={title}>
            {title}
          </p>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggle}
          aria-label={enabled ? 'Tạm dừng nhạc' : 'Bật nhạc'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-white hover:bg-[var(--brand-hover)] cursor-pointer"
        >
          {enabled ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!enabled}
          aria-label="Bài tiếp theo"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
        >
          <SkipForward className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onVolume(volume === 0 ? 35 : 0)}
          aria-label={volume === 0 ? 'Bật tiếng' : 'Tắt tiếng'}
          className="shrink-0 rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <VolumeIcon className="h-5 w-5" />
        </button>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={volume}
          onChange={(e) => onVolume(Number(e.target.value))}
          aria-label="Âm lượng nhạc nền"
          aria-valuetext={`${volume}%`}
          className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--brand)]"
        />
        <span className="w-8 shrink-0 text-right text-[11px] font-bold tabular-nums text-[var(--text-muted)]">{volume}</span>
      </div>
    </div>
  );
}
