"use client";

import React, { useEffect, useRef } from 'react';

export interface YouTubePlayerInstance {
  setPlaybackRate: (rate: number) => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  getCurrentTime: () => number;
  getVideoData?: () => { title?: string };
  destroy?: () => void;
}

interface YouTubeNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (event: { target: YouTubePlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YouTubePlayerInstance;
}

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YouTubeNamespace> | null = null;

/** Loads YouTube's player script once, however many times a player is opened. */
function loadApi(): Promise<YouTubeNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.onerror = () => {
      apiPromise = null;
      tag.remove();
      reject(new Error('YouTube API failed to load'));
    };
    document.head.appendChild(tag);
  });
  return apiPromise;
}

interface YouTubePlayerProps {
  videoId: string;
  onReady: (player: YouTubePlayerInstance | null) => void;
  /** A YouTube error number, or 0 when the player itself could not be loaded. */
  onError: (code: number) => void;
}

export function YouTubePlayer({ videoId, onReady, onError }: YouTubePlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onReady, onError });
  useEffect(() => {
    callbacks.current = { onReady, onError };
  });

  useEffect(() => {
    let player: YouTubePlayerInstance | null = null;
    let gone = false;
    const host = hostRef.current;
    loadApi().then(
      (YT) => {
        if (gone || !host) return;
        // YouTube replaces the element it is given, so give it one React does not manage.
        const slot = document.createElement('div');
        host.replaceChildren(slot);
        player = new YT.Player(slot, {
          videoId,
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1, cc_load_policy: 0, iv_load_policy: 3 },
          events: {
            onReady: (event) => !gone && callbacks.current.onReady(event.target),
            onError: (event) => !gone && callbacks.current.onError(event.data),
          },
        });
      },
      () => !gone && callbacks.current.onError(0),
    );
    return () => {
      gone = true;
      callbacks.current.onReady(null);
      player?.destroy?.();
      host?.replaceChildren();
    };
  }, [videoId]);

  return <div ref={hostRef} className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full" />;
}
