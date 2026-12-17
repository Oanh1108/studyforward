"use client";

import React, { useEffect, useRef, useState } from 'react';

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}

interface StudioVideoBackdropProps {
  videoId: string;
  running: boolean;
  muted: boolean;
  volume: number;
  onPlaybackStart?: (currentSeconds: number) => void;
  onError: () => void;
}

type PlayerHandle = NonNullable<Window['YT']>['Player'] extends new (...args: never[]) => infer R ? R : never;

export function StudioVideoBackdrop({
  videoId,
  running,
  muted,
  volume,
  onPlaybackStart,
  onError,
}: StudioVideoBackdropProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<PlayerHandle | null>(null);
  const [ready, setReady] = useState(false);

  const stateRef = useRef({ running, muted, volume, onPlaybackStart, onError });
  stateRef.current = { running, muted, volume, onPlaybackStart, onError };

  // Khởi tạo YouTube IFrame Player API
  useEffect(() => {
    let alive = true;
    setReady(false);

    void loadYouTubeIframeApi().then(() => {
      if (!alive || !hostRef.current || !window.YT?.Player) return;
      playerRef.current?.destroy?.();
      playerRef.current = new window.YT.Player(hostRef.current, {
        videoId,
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          autoplay: 1,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
          playsinline: 1,
          loop: 1,
          playlist: videoId,
          mute: stateRef.current.muted ? 1 : 0,
        },
        events: {
          onReady: (e) => {
            if (!alive) return;
            const p = e.target;
            p.setVolume?.(Math.round(stateRef.current.volume * 100));
            if (stateRef.current.muted) p.mute?.();
            else p.unMute?.();
            if (stateRef.current.running) p.playVideo?.();
            else p.pauseVideo?.();
            setReady(true);
          },
          onStateChange: (e) => {
            if (!alive) return;
            // YT.PlayerState.PLAYING === 1: video thực sự bắt đầu chạy hình
            const state = (e as unknown as { data?: number }).data;
            if (state === 1) {
              const sec = e.target.getCurrentTime?.() ?? 0;
              stateRef.current.onPlaybackStart?.(sec);
            }
          },
          onError: () => {
            if (alive) stateRef.current.onError();
          },
        },
      });
    });

    return () => {
      alive = false;
      playerRef.current?.destroy?.();
      playerRef.current = null;
    };
  }, [videoId]);

  // Đồng bộ Play / Pause với đồng hồ
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !ready) return;
    if (running) p.playVideo?.();
    else p.pauseVideo?.();
  }, [ready, running]);

  // Đồng bộ Mute / Volume với nút Âm thanh trên HUD
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !ready) return;
    p.setVolume?.(Math.round(volume * 100));
    if (muted) p.mute?.();
    else p.unMute?.();
  }, [muted, ready, volume]);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-700 ${
        ready ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        ref={hostRef}
        className="h-full w-full scale-[1.22] [&_iframe]:h-full [&_iframe]:w-full [&_iframe]:border-0"
      />
    </div>
  );
}
