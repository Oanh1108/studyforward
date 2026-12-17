"use client";

import React, { useEffect, useRef } from 'react';

export interface YouTubePlayerInstance {
  setPlaybackRate: (rate: number) => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  getCurrentTime: () => number;
  getDuration?: () => number;
  /** 1 while playing. */
  getPlayerState?: () => number;
  setVolume?: (volume: number) => void;
  mute?: () => void;
  unMute?: () => void;
  getVideoData?: () => { title?: string };
  destroy?: () => void;
  unloadModule?: (name: string) => void;
}

interface YouTubeNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (event: { target: YouTubePlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
        onStateChange?: (event: { target: YouTubePlayerInstance }) => void;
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

/** The text is what the learner has to work out, so the player's own captions stay off, whatever their YouTube setting. */
function hideCaptions(player: YouTubePlayerInstance) {
  player.unloadModule?.('captions');
  player.unloadModule?.('cc');
}

let apiPromise: Promise<YouTubeNamespace> | null = null;

/** Loads YouTube's player script once, however many times a player is opened. */
function loadApi(): Promise<YouTubeNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (window.YT?.Player) resolve(window.YT);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.onerror = () => {
        apiPromise = null;
        tag.remove();
        reject(new Error('YouTube API failed to load'));
      };
      document.head.appendChild(tag);
    }
  });
  return apiPromise;
}

interface YouTubePlayerProps {
  videoId: string;
  onReady: (player: YouTubePlayerInstance | null) => void;
  /** A YouTube error number, or 0 when the player itself could not be loaded. */
  onError: (code: number) => void;
  onEnded?: () => void;
  /** The video was started or paused, whether by the page or by a click inside the player. */
  onPlayingChange?: (playing: boolean) => void;
  /** Stop playing this many seconds into the video (the player then reports it has ended). */
  endSeconds?: number;
  /** Where to start from; read when the player is made, so a later change does not reload it. */
  startSeconds?: number;
  /** Leave the viewer's caption setting alone (lessons hide them: the words are the exercise). */
  captions?: boolean;
  /** Another address for the player, such as the one that sets no cookies. */
  host?: string;
}

export function YouTubePlayer({ videoId, onReady, onError, onEnded, onPlayingChange, endSeconds, startSeconds, captions, host: playerHost }: YouTubePlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const startRef = useRef(startSeconds);
  useEffect(() => {
    startRef.current = startSeconds;
  });
  const callbacks = useRef({ onReady, onError, onEnded, onPlayingChange });
  useEffect(() => {
    callbacks.current = { onReady, onError, onEnded, onPlayingChange };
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
          ...(playerHost ? { host: playerHost } : {}),
          playerVars: {
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            ...(captions ? {} : { cc_load_policy: 0 }),
            ...(startRef.current ? { start: Math.floor(startRef.current) } : {}),
            iv_load_policy: 3,
            origin: window.location.origin,
            ...(endSeconds ? { start: 0, end: Math.round(endSeconds) } : {}),
          },
          events: {
            onReady: (event) => {
              if (gone) return;
              if (!captions) hideCaptions(event.target);
              callbacks.current.onReady(event.target);
            },
            // captions load when playback starts, so they are removed again then
            onStateChange: (event) => {
              if (gone) return;
              if (!captions) hideCaptions(event.target);
              const state = event.target.getPlayerState?.();
              if (state === 0) callbacks.current.onEnded?.();
              // 1 playing, 2 paused; buffering and the rest say nothing about what the person wants
              else if (state === 1 || state === 2) callbacks.current.onPlayingChange?.(state === 1);
            },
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
  }, [videoId, endSeconds, captions, playerHost]);

  return <div ref={hostRef} className="h-full w-full [&>iframe]:block [&>iframe]:h-full [&>iframe]:w-full [&>iframe]:border-0" />;
}
