"use client";

import React from 'react';
import { BookOpen, CloudRain, Coffee, Music, Video, Volume2, VolumeX } from 'lucide-react';
import type { SoundChannel, SoundChannelId } from './types';

const ICONS: Record<SoundChannelId, React.ComponentType<{ className?: string }>> = {
  rain: CloudRain,
  lofi: Music,
  pages: BookOpen,
  cafe: Coffee,
};

interface SoundMixerPopoverProps {
  channels: SoundChannel[];
  onToggle: (id: SoundChannelId) => void;
  onVolume: (id: SoundChannelId, volume: number) => void;
  videoMuted: boolean;
  videoVolume: number;
  onToggleVideoMute: () => void;
  onVideoVolume: (volume: number) => void;
}

export function SoundMixerPopover({
  channels,
  onToggle,
  onVolume,
  videoMuted,
  videoVolume,
  onToggleVideoMute,
  onVideoVolume,
}: SoundMixerPopoverProps) {
  return (
    <div
      role="dialog"
      aria-label="Âm thanh nền"
      className="absolute right-0 top-12 z-30 w-72 rounded-2xl border border-white/15 bg-[rgba(18,18,22,0.82)] p-4 text-white shadow-2xl backdrop-blur-xl"
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-extrabold uppercase tracking-wider text-white/70">Âm thanh nền</span>
        <span className="text-[11px] text-white/50">Nhấn để bật / tắt</span>
      </div>

      {/* Âm thanh video YouTube nền */}
      <div className="mb-3 space-y-1.5 border-b border-white/10 pb-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleVideoMute}
            aria-pressed={!videoMuted}
            className={`flex flex-1 cursor-pointer items-center gap-2 rounded-full px-2.5 py-1.5 text-left text-xs font-semibold transition-colors ${
              !videoMuted ? 'bg-rose-500/30 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Âm thanh video</span>
          </button>
          <span className="w-8 text-right text-[11px] tabular-nums text-white/60">
            {!videoMuted ? `${Math.round(videoVolume * 100)}%` : <VolumeX className="ml-auto h-3.5 w-3.5 text-white/40" />}
          </span>
        </div>
        <div className="flex items-center gap-2 px-1">
          <Volume2 className="h-3 w-3 shrink-0 text-white/40" aria-hidden="true" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={videoVolume}
            aria-label="Âm lượng video nền"
            onChange={(e) => onVideoVolume(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer accent-rose-400"
          />
        </div>
      </div>

      <div className="space-y-3">
        {channels.map((ch) => {
          const Icon = ICONS[ch.id];
          return (
            <div key={ch.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onToggle(ch.id)}
                  aria-pressed={ch.enabled}
                  className={`flex flex-1 cursor-pointer items-center gap-2 rounded-full px-2.5 py-1.5 text-left text-xs font-semibold transition-colors ${
                    ch.enabled ? 'bg-white/20 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{ch.label}</span>
                </button>
                <span className="w-8 text-right text-[11px] tabular-nums text-white/60">
                  {ch.enabled ? `${Math.round(ch.volume * 100)}%` : <VolumeX className="ml-auto h-3.5 w-3.5 text-white/40" />}
                </span>
              </div>
              <div className="flex items-center gap-2 px-1">
                <Volume2 className="h-3 w-3 shrink-0 text-white/40" aria-hidden="true" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={ch.volume}
                  aria-label={`Âm lượng ${ch.label}`}
                  onChange={(e) => onVolume(ch.id, Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-rose-400"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
